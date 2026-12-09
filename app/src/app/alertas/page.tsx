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
    <section className="painel">
      <div className="entre"><h3>{a.titulo}</h3><strong className="num">{brlc(a.impacto)}</strong></div>
      <p className="muted">{rotMesLongo(a.mes)} · {a.categoria} · {a.unidade}</p>
      <p>{a.metodo}.</p>
      {a.tipo === 'atipico' && extra?.mediana !== undefined && <p>Mediana do credor nessa categoria e unidade de {brl(extra.mediana)}, com {extra.n} empenhos analisados.</p>}
      {a.tipo === 'mes' && extra?.real !== undefined && <p>Empenhado de {brl(extra.real)}, ante {brl(extra.previsto!)} previstos e limite de {brl(extra.limite!)}.</p>}
      {a.itens.length > 0 && <div className="rolagem"><table>
        <caption>Empenhos relacionados</caption>
        <thead><tr><th>Data</th><th>Empenho</th><th>Descrição</th><th className="n">Valor</th></tr></thead>
        <tbody>{a.itens.map((e) => <tr key={e.id}><td>{dataBR(e.data)}</td><td className="mono">{e.numero}</td><td>{e.justificativa.slice(0, 140)}</td><td className="n">{brl(e.valor)}</td></tr>)}</tbody>
      </table></div>}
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
  const urlAlerta = (chave: string) => {
    const parametros = new URLSearchParams(intervalo ?? { m: String(janela) });
    parametros.set('a', chave);
    return `/alertas?${parametros}`;
  };

  return (
    <>
      <Cabecalho titulo="Alertas" descricao="Confira possíveis duplicidades, empenhos atípicos e gastos mensais acima do esperado." />
      <div className="lin" aria-label="Período de avaliação">
        {intervalo ? <>
          <p>Alertas de {rotPeriodo(intervalo.de, intervalo.ate)}.</p>
          <Link className="bt" href="/alertas">Ver janelas recentes</Link>
        </> : JANELAS.map((n) => <Link key={n} className="bt" aria-current={n === janela ? 'true' : undefined} href={`/alertas?m=${n}`}>{n === 1 ? 'Último mês' : `${n} meses`}</Link>)}
      </div>
      {sel ? (
        <div className="grade">
          <div className="alertas">{alertas.map((a) => (
            <Link key={a.chave} href={urlAlerta(a.chave)} className="alerta-item" aria-current={a.chave === sel.chave ? 'true' : undefined}>
              <span className="faixa" aria-hidden="true" />
              <span><strong>{a.titulo}</strong><br /><span className="peq muted">{a.categoria} · {rotMesLongo(a.mes)}</span></span>
              <span className="num">{brlc(a.impacto)}{a.status === 'verificado' && <><br /><span className="badge ok">Conferido</span></>}</span>
            </Link>
          ))}</div>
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
