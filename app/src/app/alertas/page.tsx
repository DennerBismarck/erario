import Link from 'next/link';
import { revalidatePath } from 'next/cache';
import { GraficoColunas, Legenda } from '@/components/Graficos';
import { buscarAlerta, listarAlertas, type Alerta } from '@/lib/alertas';
import { JANELA_PADRAO, JANELAS, janelaDe, rotJanela } from '@/lib/janela';
import { exigirPerfil, sessao } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { brl, brlc, dataBR, num, rotMes, sinal } from '@/lib/formato';
import { ComoLer, Serve } from '@/components/ComoLer';

type SP = Promise<Record<string, string | string[] | undefined>>;

const CONFERIR: Record<Alerta['tipo'], string> = {
  duplicidade: 'Conferir se são dois fornecimentos distintos, com notas fiscais e liquidações próprias.',
  atipico: 'Conferir o objeto e a quantidade deste empenho em relação ao contrato do credor.',
  mes: 'Conferir os empenhos do mês e o motivo do aumento (novo contrato, aditivo, reforço).',
};

async function conferir(form: FormData) {
  'use server';
  await exigirPerfil(['gestor', 'controle']);
  const chave = String(form.get('chave'));
  const status = String(form.get('status')) === 'verificado' ? 'verificado' : 'aberto';
  const nota = String(form.get('nota') ?? '').slice(0, 500) || null;
  await prisma.alertaConferencia.upsert({ where: { chave }, update: { status, nota }, create: { chave, status, nota } });
  revalidatePath('/alertas');
}

function Detalhe({ a, podeConferir, foraDaJanela }: { a: Alerta; podeConferir: boolean; foraDaJanela: boolean }) {
  const x = a.extra ?? {};
  return (
    <>
      <div className="entre"><h3 id="h-alerta">{a.titulo}</h3><span className="num">{brlc(a.impacto)}</span></div>
      {foraDaJanela && <p className="peq muted">Ponto de {rotMes(a.mes)}, fora da janela escolhida.</p>}
      <p>{a.categoria}, {a.unidade}{a.credor ? `, credor ${a.credor}` : ''}</p>
      <p className="indicio">Ponto de atenção para conferência. {CONFERIR[a.tipo]}</p>
      {a.tipo === 'atipico' && (
        <div className="kpis">
          <div className="kpi"><span className="rot">Empenho {a.itens[0].numero}</span><span className="v">{brlc(a.itens[0].valor)}</span><span className="d muted">{dataBR(a.itens[0].data)}</span></div>
          <div className="kpi"><span className="rot">Valor típico do credor</span><span className="v">{brlc(x.mediana ?? 0)}</span><span className="d muted">{num(a.itens[0].valor / (x.mediana || 1), 1)} vezes, em {x.n} empenhos</span></div>
        </div>
      )}
      {a.tipo === 'mes' && x.serie && x.meses && (
        <>
          <div className="kpis">
            <div className="kpi"><span className="rot">Empenhado em {rotMes(x.mes!)}</span><span className="v">{brlc(x.real!)}</span><span className="d sobe">{sinal(x.real! / x.previsto! - 1)} sobre o previsto</span></div>
            <div className="kpi"><span className="rot">Previsto pelo modelo</span><span className="v">{brlc(x.previsto!)}</span><span className="d muted">limite superior {brlc(x.limite!)}</span></div>
          </div>
          <div>
            <Legenda itens={[{ nome: rotMes(x.mes!), cor: 'var(--bad)' }, { nome: 'Outros meses', cor: 'var(--s1)' }, { nome: 'Previsto', traco: true, solido: true }, { nome: 'Limite superior', traco: true }]} />
            <GraficoColunas valores={x.serie} rotulos={x.meses.map(rotMes)} destaque={x.meses.indexOf(x.mes!)} marcas={[{ i: x.meses.indexOf(x.mes!), valor: x.previsto! }, { i: x.meses.indexOf(x.mes!), valor: x.limite!, tracejado: true }]} />
          </div>
        </>
      )}
      <div className="rolagem"><table>
        <thead><tr><th>Data</th><th>Empenho</th><th>Justificativa</th><th className="n">Valor</th></tr></thead>
        <tbody>{a.itens.map((e) => <tr key={e.id}><td className="n">{dataBR(e.data)}</td><td className="mono">{e.numero}</td><td className="peq">{e.justificativa.slice(0, 160)}</td><td className="n">{brl(e.valor)}</td></tr>)}</tbody>
      </table></div>
      {a.tipo === 'duplicidade' && <p className="peq muted">Mesmo credor, mesmo valor e mesma justificativa, com {Math.round(x.dias ?? 0)} dias de diferença.</p>}
      <p className="peq muted">Método: {a.metodo}</p>
      {podeConferir && <form action={conferir} className="lin">
        <input type="hidden" name="chave" value={a.chave} />
        <input type="hidden" name="status" value={a.status === 'verificado' ? 'aberto' : 'verificado'} />
        <label htmlFor="nota" className="lin peq muted" style={{ flex: '1 1 260px' }}>Nota<input id="nota" name="nota" defaultValue={a.nota ?? ''} placeholder="ex.: dois lotes distintos, conferido no contrato" style={{ flex: 1, minWidth: 0, background: 'var(--surface-2)', border: '1px solid var(--line)', borderRadius: 8, padding: '6px 10px' }} /></label>
        <button className={`bt ${a.status === 'verificado' ? '' : 'pri'}`} type="submit">{a.status === 'verificado' ? 'Reabrir' : 'Marcar como verificado'}</button>
      </form>}
    </>
  );
}

export default async function Alertas({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const janela = janelaDe(sp.m);
  const [{ alertas, mesesAvaliados, limites, historico, inicioModeloMes }, s] = await Promise.all([listarAlertas({ janela }), sessao()]);
  const abertos = alertas.filter((a) => a.status === 'aberto').length;
  const pedido = typeof sp.a === 'string' ? sp.a : undefined;
  const sel = alertas.find((a) => a.chave === pedido) ?? (pedido ? await buscarAlerta(pedido) : null) ?? alertas[0];
  const foraDaJanela = !!sel && sel.mes < mesesAvaliados[0];
  const comJanela = (q: string) => (janela === JANELA_PADRAO ? q : `m=${janela}${q ? `&${q}` : ''}`);
  return (
    <>
      <div className="cab"><h2>Pontos de atenção</h2><p className="muted">{abertos} de {alertas.length} a conferir {rotJanela(janela)} ({mesesAvaliados.length > 1 ? `${rotMes(mesesAvaliados[0])} a ${rotMes(mesesAvaliados.at(-1)!)}` : rotMes(mesesAvaliados[0])}), do maior para o menor impacto.</p><Serve p="alertas" /></div>
      <div className="lin" role="group" aria-label="Janela de avaliação">
        <span className="peq muted">Alertas dos</span>
        {JANELAS.map((n) => <a key={n} className="bt" aria-current={n === janela ? 'true' : undefined} href={`/alertas${n === JANELA_PADRAO ? '' : `?m=${n}`}`}>{n === 1 ? 'Último mês' : `${n} meses`}</a>)}
      </div>
      <p className="peq muted">A janela só escolhe quais alertas aparecem: para comparar, os modelos usam todo o histórico carregado ({rotMes(historico.inicio)} a {rotMes(historico.fim)}).{inicioModeloMes ? ` O mês acima do esperado precisa de 18 meses de série, por isso só existe a partir de ${rotMes(inicioModeloMes)}.` : ''}</p>
      <div className="grade">
        <div className="alertas" role="list">{alertas.map((x) => (
          <Link key={x.chave} href={`/alertas?${comJanela(`a=${encodeURIComponent(x.chave)}`)}`} className={`alerta-item ${x.status === 'verificado' ? 'verificado' : ''}`} role="listitem" aria-current={x.chave === sel?.chave ? 'true' : undefined} style={{ textDecoration: 'none', color: 'inherit', borderColor: x.chave === sel?.chave ? 'var(--accent)' : undefined }}>
            <span className="faixa" aria-hidden="true" />
            <span><span className="t">{x.titulo}</span><br /><span className="peq">{x.categoria}</span>{x.credor && <><br /><span className="peq muted">{x.credor}</span></>}</span>
            <span className="num">{brlc(x.impacto)}{x.status === 'verificado' && <><br /><span className="badge ok">Verificado</span></>}</span>
          </Link>
        ))}</div>
        <section className="painel" aria-labelledby="h-alerta">{sel ? <Detalhe a={sel} podeConferir={!!s && s.perfil !== 'leitura'} foraDaJanela={foraDaJanela} /> : <p className="vazio">Nenhum ponto de atenção {rotJanela(janela)}.</p>}</section>
      </div>
      <p className="fonte">Só despesas com fornecedores entram na análise: folha, dívida, repasses e pessoas físicas ficam de fora. Empenhos por estimativa ou globais (Lei 4.320/1964, art. 60) não contam como atípicos. Limites de valor, proporcionais ao gasto anual com fornecedores ({brlc(limites.base)}): duplicidade a partir de {brlc(limites.duplicidade)} por empenho, atípico a partir de {brlc(limites.atipico)} e mês acima do esperado com excesso de pelo menos {brlc(limites.mes)}. Dados de execução orçamentária não auditados.</p>
      <ComoLer p="alertas" />
    </>
  );
}
