import type { Metadata } from 'next';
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

export const metadata: Metadata = { title: 'Alertas' };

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
    <section className="secao alerta-detalhe" id="detalhe-alerta" aria-labelledby="titulo-alerta" tabIndex={-1}>
      <a className="alerta-voltar" href="#lista-alertas">Voltar à lista</a>
      {a.status === 'verificado' && <p className="carimbo">Conferido</p>}
      <div className="cab">
        <div className="sub">
          <h2 id="titulo-alerta">{a.titulo}</h2>
          <p>{a.categoria}, {rotMesLongo(a.mes)}</p>
          <p className="muted">{a.unidade}</p>
        </div>
        <dl className="numeros">
          <div><dt>Impacto estimado</dt><dd>{brl(a.impacto)}</dd></div>
        </dl>
      </div>
      <div className="sub prosa">
        <h3>Por que apareceu</h3>
        {a.tipo === 'atipico' && extra?.mediana !== undefined && <p>A mediana do credor nessa categoria e unidade é {brl(extra.mediana)}, em {extra.n} empenhos analisados.</p>}
        {a.tipo === 'mes' && extra?.real !== undefined && <p>O mês teve {brl(extra.real)} empenhados. O modelo previa {brl(extra.previsto!)} e aceitava até {brl(extra.limite!)}.</p>}
        <p className={a.tipo === 'duplicidade' ? undefined : 'muted'}>{a.metodo}.</p>
      </div>
      {a.itens.length > 0 && <div className="sub">
        <h3>Empenhos relacionados</h3>
        <ul className="linhas alerta-empenhos">
          {a.itens.map((e) => (
            <li key={e.id} className="linha">
              <strong>Empenho {e.numero}</strong>
              <span className="num">{brl(e.valor)}</span>
              <small>{dataBR(e.data)}. {e.justificativa.length > 140 ? `${e.justificativa.slice(0, 140).trimEnd()}…` : e.justificativa}</small>
            </li>
          ))}
        </ul>
      </div>}
      {podeConferir && <form action={conferir.bind(null, a.chave, a.status !== 'verificado')}>
        <button className={a.status === 'verificado' ? 'bt' : 'bt pri'} type="submit">{a.status === 'verificado' ? 'Reabrir' : 'Marcar como conferido'}</button>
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
      <Cabecalho titulo="Alertas" descricao="Possíveis duplicidades, empenhos atípicos e meses com gasto acima do esperado. Cada um pede uma olhada nos documentos.">
        <dl className="numeros">
          <div><dt>A conferir</dt><dd>{alertas.length - conferidos}</dd></div>
          <div><dt>Conferidos</dt><dd>{conferidos}</dd></div>
        </dl>
      </Cabecalho>
      <nav className="janelas" aria-label="Período de avaliação">
        <strong>Período de avaliação</strong>
        {intervalo ? <>
          <span>{rotPeriodo(intervalo.de, intervalo.ate)}</span>
          <Link href="/alertas">Ver janelas recentes</Link>
        </> : JANELAS.map((n) => <Link key={n} aria-current={n === janela ? 'true' : undefined} href={`/alertas?m=${n}`}>{n === 1 ? 'Último mês' : `${n} meses`}</Link>)}
      </nav>
      {sel ? (
        <div className="alertas-grade">
          <section className="secao" id="lista-alertas" aria-labelledby="ocorrencias" tabIndex={-1}>
            <h2 id="ocorrencias">Ocorrências do período</h2>
            {alertas.length ? <ul className="linhas alertas-lista">{alertas.map((a) => (
              <li key={a.chave}>
                <Link href={urlAlerta(a.chave)} prefetch={false} className="linha" aria-current={a.chave === sel.chave ? 'true' : undefined}>
                  <strong>{a.titulo}</strong>
                  <span className="num">{brlc(a.impacto)}</span>
                  <small>{a.categoria}, {rotMesLongo(a.mes)}</small>
                  {a.status === 'verificado' && <span className="situacao ok">Conferido</span>}
                </Link>
              </li>
            ))}</ul> : <p className="vazio">Nenhuma ocorrência no período selecionado.</p>}
          </section>
          <Detalhe alerta={sel} podeConferir={s?.perfil === 'gestor' || s?.perfil === 'controle'} />
        </div>
      ) : <p className="vazio">Nenhum ponto de atenção {intervalo ? 'no período selecionado' : rotJanela(janela)}.</p>}
      <ComoInterpretar topicos={[
        { titulo: 'Por que um alerta aparece', texto: 'Possíveis duplicidades indicam lançamentos semelhantes em datas próximas. Um empenho atípico fica acima do padrão histórico do credor. Um mês acima do esperado excede o limite estimado para o recorte.' },
        { titulo: 'Valor em destaque', texto: 'O impacto ajuda a priorizar a conferência. Consulte o motivo e os empenhos relacionados para entender o cálculo em cada ocorrência.' },
        { titulo: 'Conferência', texto: 'O alerta orienta a apuração. A conclusão depende da análise dos documentos e do contexto da despesa.' },
      ]} />
    </>
  );
}
