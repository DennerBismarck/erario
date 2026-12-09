import Link from 'next/link';
import { revalidatePath } from 'next/cache';
import { Cabecalho } from '@/components/Cabecalho';
import { ComoInterpretar } from '@/components/ComoInterpretar';
import { buscarAlerta, listarAlertas, type Alerta } from '@/lib/alertas';
import { JANELAS, janelaDe, rotJanela } from '@/lib/janela';
import { exigirPerfil, sessao } from '@/lib/auth';
import { filtroDe } from '@/lib/consultas';
import { prisma } from '@/lib/db';
import { brl, brlc, dataBR, rotMesLongo, rotPeriodo } from '@/lib/formato';

type SP = Promise<Record<string, string | string[] | undefined>>;

async function conferir(chave: string, marcado: boolean) {
  'use server';
  await exigirPerfil(['gestor', 'controle']);
  const alerta = await buscarAlerta(chave);
  if (!alerta) return;
  const status = marcado ? 'verificado' : 'aberto';
  await prisma.alertaConferencia.upsert({
    where: { chave },
    update: { status },
    create: { chave, status },
  });
  revalidatePath('/alertas');
  revalidatePath('/');
}

function Detalhe({ alerta: a, podeConferir }: { alerta: Alerta; podeConferir: boolean }) {
  const extra = a.extra;
  return (
    <section className="painel alerta-detalhe" id="detalhe-alerta" aria-labelledby="titulo-alerta" tabIndex={-1}>
      <a className="bt alerta-voltar" href="#lista-alertas">← Voltar à lista</a>
      <div className="alerta-resumo">
        <div className="cab">
          <span className={`badge ${a.status === 'verificado' ? 'ok' : 'alerta-aberto'}`}>{a.status === 'verificado' ? 'Conferido' : 'A conferir'}</span>
          <h3 id="titulo-alerta">{a.titulo}</h3>
          <p className="muted peq">{rotMesLongo(a.mes)} · {a.categoria} · {a.unidade}</p>
        </div>
        <dl className="modulo-indicadores">
          <div><dt>Impacto estimado</dt><dd>{brl(a.impacto)}</dd></div>
        </dl>
      </div>
      <div className="cab">
        <h4>Por que apareceu</h4>
        <p>{a.metodo}.</p>
        {a.tipo === 'atipico' && extra?.mediana !== undefined && <p>Mediana do credor nessa categoria e unidade de {brl(extra.mediana)}, com {extra.n} empenhos analisados.</p>}
        {a.tipo === 'mes' && extra?.real !== undefined && <p>Empenhado de {brl(extra.real)}, ante {brl(extra.previsto!)} previstos e limite de {brl(extra.limite!)}.</p>}
      </div>
      {a.itens.length > 0 && <div className="cab">
        <h4>Empenhos relacionados</h4>
        <ul className="alertas alerta-empenhos">
          {a.itens.map((e) => (
            <li key={e.id}>
              <div className="entre">
                <strong>Empenho {e.numero}</strong>
                <span className="num">{brl(e.valor)}</span>
              </div>
              <p className="fonte">{dataBR(e.data)}</p>
              <p>{e.justificativa.slice(0, 140)}</p>
            </li>
          ))}
        </ul>
      </div>}
      {podeConferir && <form action={conferir.bind(null, a.chave, a.status !== 'verificado')}>
        <button className="bt" type="submit">{a.status === 'verificado' ? 'Reabrir' : 'Marcar como conferido'}</button>
      </form>}
    </section>
  );
}

export default async function Alertas({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const janela = janelaDe(sp.m);
  const { de, ate } = filtroDe(sp);
  const intervalo = de && ate && de <= ate ? { de, ate } : undefined;
  const [{ alertas }, s] = await Promise.all([listarAlertas({ janela, intervalo }), sessao()]);
  const pedido = typeof sp.a === 'string' ? sp.a : undefined;
  const sel = alertas.find((a) => a.chave === pedido) ?? (pedido && !intervalo ? await buscarAlerta(pedido) : null) ?? alertas[0];
  const conferidos = alertas.filter((a) => a.status === 'verificado').length;
  const urlAlerta = (chave: string) => {
    const parametros = new URLSearchParams(intervalo ?? { m: String(janela) });
    parametros.set('a', chave);
    return `/alertas?${parametros}#detalhe-alerta`;
  };

  return (
    <>
      <Cabecalho destaque titulo="Alertas" descricao="Confira possíveis duplicidades, empenhos atípicos e gastos mensais acima do esperado.">
        <dl className="modulo-indicadores">
          <div><dt>A conferir no período</dt><dd>{alertas.length - conferidos}</dd></div>
          <div><dt>Conferidos no período</dt><dd>{conferidos}</dd></div>
        </dl>
      </Cabecalho>
      <section className="painel modulo-barra" aria-label="Período de avaliação">
        <h3>Período de avaliação</h3>
        <div className="lin">
          {intervalo ? <>
            <p>Alertas de {rotPeriodo(intervalo.de, intervalo.ate)}.</p>
            <Link className="bt" href="/alertas">Ver janelas recentes</Link>
          </> : JANELAS.map((n) => <Link key={n} className="bt" aria-current={n === janela ? 'true' : undefined} href={`/alertas?m=${n}`}>{n === 1 ? 'Último mês' : `${n} meses`}</Link>)}
        </div>
      </section>
      {sel ? (
        <div className="grade alertas-grade">
          <section className="painel" id="lista-alertas" aria-labelledby="ocorrencias" tabIndex={-1}>
            <h3 id="ocorrencias">Ocorrências do período</h3>
            {alertas.length ? <ul className="alertas">{alertas.map((a) => (
              <li key={a.chave}>
                <Link href={urlAlerta(a.chave)} prefetch={false} className="alerta-item" aria-current={a.chave === sel.chave ? 'true' : undefined}>
                  <strong>{a.titulo}</strong>
                  <span className="peq muted alerta-item-contexto">{a.categoria} · {rotMesLongo(a.mes)}</span>
                  <span className={`badge ${a.status === 'verificado' ? 'ok' : 'alerta-aberto'}`}>{a.status === 'verificado' ? 'Conferido' : 'A conferir'}</span>
                  <span className="num">{brlc(a.impacto)}</span>
                </Link>
              </li>
            ))}</ul> : <p className="muted">Nenhuma ocorrência no período selecionado.</p>}
          </section>
          <Detalhe alerta={sel} podeConferir={s?.perfil === 'gestor' || s?.perfil === 'controle'} />
        </div>
      ) : <p className="painel vazio">Nenhum ponto de atenção {intervalo ? 'no período selecionado' : rotJanela(janela)}.</p>}
      <ComoInterpretar topicos={[
        { titulo: 'Por que um alerta aparece', texto: 'Possíveis duplicidades indicam lançamentos semelhantes em datas próximas. Um empenho atípico fica acima do padrão histórico do credor. Um mês acima do esperado excede o limite estimado para o recorte.' },
        { titulo: 'Valor em destaque', texto: 'O impacto ajuda a priorizar a conferência. Consulte o motivo e os empenhos relacionados para entender o cálculo em cada ocorrência.' },
        { titulo: 'Conferência', texto: 'O alerta orienta a apuração. A conclusão depende da análise dos documentos e do contexto da despesa.' },
      ]} />
    </>
  );
}
