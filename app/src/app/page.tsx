import Link from 'next/link';
import { GraficoLinhas } from '@/components/Graficos';
import { listarAlertas } from '@/lib/alertas';
import { JANELA_PADRAO, rotJanela } from '@/lib/janela';
import { NOME_GRUPO } from '@/lib/classificacao';
import { cubo, periodo, total } from '@/lib/consultas';
import { prisma } from '@/lib/db';
import { brl, brlc, MES, MES_LONGO, pct, sinal } from '@/lib/formato';
import { FONTE_PORTAL, LINK_PORTAL_CAICO, PORTAL_CAICO } from '@/lib/fontes';
import { series } from '@/lib/tendencias';
import { meses } from '@/lib/formato';
import { backtest, projetar } from '@/lib/previsao';
import { serieMensal } from '@/lib/consultas';
import { LOCAL, MUNICIPIO } from '@/lib/municipio';
import { ComoLer, Serve } from '@/components/ComoLer';

export default async function Painel() {
  const per = await periodo();
  const ano = Number(per.fim.slice(0, 4));
  const mm = per.fim.slice(5);
  const fAtual = { de: `${ano}-01`, ate: per.fim };
  const fAnt = { de: `${ano - 1}-01`, ate: `${ano - 1}-${mm}` };
  const [tA, tP, fA, fP, grupos, mesA, mesP, { alertas }, tend, bal, temPortal] = await Promise.all([
    total(fAtual), total(fAnt), total({ ...fAtual, g: 'fornecedores' }), total({ ...fAnt, g: 'fornecedores' }),
    cubo(fAtual, 'grupo'), cubo({ de: `${ano}-01`, ate: `${ano}-12`, g: 'fornecedores' }, 'mes'), cubo({ de: `${ano - 1}-01`, ate: `${ano - 1}-12`, g: 'fornecedores' }, 'mes'),
    listarAlertas(), series('categoria'),
    prisma.dotacao.groupBy({ by: ['grupo'], where: { jurisdicionadoId: MUNICIPIO.prefeitura, ano: ano - 1 }, _sum: { dotacaoAtualizada: true, empenhadoAte: true, liquidadoAte: true, pagoAte: true } }),
    prisma.empenho.findFirst({ where: { fonte: FONTE_PORTAL }, select: { id: true } }),
  ]);
  const abertos = alertas.filter((a) => a.status === 'aberto');
  // maior aumento em reais (o maior percentual costuma vir de base pequena)
  const maior = [...tend.series].sort((a, b) => b.atual - b.anterior - (a.atual - a.anterior))[0];
  const porMes = (rows: { chave: string; valor: number }[], a: number) => {
    const m = new Map(rows.map((r) => [r.chave, r.valor]));
    return MES.map((_, i) => { const k = `${a}-${String(i + 1).padStart(2, '0')}`; return k > per.fim ? null : m.get(k) ?? 0; });
  };
  const anexo14 = await total({ j: MUNICIPIO.prefeitura, de: `${ano - 1}-01`, ate: `${ano - 1}-12` });
  const fin = await prisma.empenho.aggregate({ where: { pagamentoEm: { not: null } }, _sum: { valor: true, valorLiquidado: true, valorPago: true }, _count: true });
  // projeção até dezembro (séries temporais) e erro medido em teste retroativo
  const listaF = meses(per.inicio, per.fim);
  const sF = await serieMensal({ g: 'fornecedores', ate: per.fim }, listaF);
  const falta = 12 - Number(mm);
  const proj = falta > 0 ? projetar(sF, falta) : { prev: [], inf: [], sup: [] };
  const soma = (v: number[]) => v.reduce((s, x) => s + x, 0);
  const erros = [21, 18, 30].filter((c) => c + 3 <= sF.length).map((c) => { const b = backtest(sF, c, 3); return b.totalPrevisto / b.totalReal - 1; });
  const anoProj = fA.valor + soma(proj.prev);
  const serieProj = MES.map((_, i) => (i + 1 < Number(mm) ? null : i + 1 === Number(mm) ? porMes(mesA, ano)[i] : proj.prev[i - Number(mm)] ?? null));
  const balTot = bal.reduce((s, b) => s + Number(b._sum.empenhadoAte ?? 0), 0);
  return (
    <>
      <div className="cab"><h2>Painel de gastos</h2><p className="muted">{LOCAL}: {MUNICIPIO.orgaos}, de janeiro a {MES_LONGO[Number(mm) - 1]} de {ano}</p><Serve p="painel" /></div>
      <div className="kpis">
        <div className="kpi"><span className="rot">Empenhado em {ano}</span><span className="v">{brlc(tA.valor)}</span><span className={`d ${tA.valor > tP.valor ? 'sobe' : 'desce'}`}>{sinal(tA.valor / tP.valor - 1)} sobre o mesmo período de {ano - 1}</span></div>
        <div className="kpi"><span className="rot">Fornecedores e serviços</span><span className="v">{brlc(fA.valor)}</span><span className={`d ${fA.valor > fP.valor ? 'sobe' : 'desce'}`}>{sinal(fA.valor / fP.valor - 1)} sobre {ano - 1}</span></div>
        {maior && <Link className="kpi" href={`/tendencias?s=${encodeURIComponent(maior.chave)}`}><span className="rot">Maior aumento em 12 meses</span><span className="v">+{brlc(maior.atual - maior.anterior)}</span><span className="d muted">{maior.rotulo} ({sinal(maior.variacao, 0)})</span></Link>}
        {falta > 0 && <div className="kpi" data-dica={`Projeção = ${brl(fA.valor)} realizados + ${brl(soma(proj.prev))} previstos para ${falta} meses.\nTestes retroativos: o total do trimestre errou entre ${pct(Math.min(...erros), 0)} e ${pct(Math.max(...erros), 0)}.`}><span className="rot">Fornecedores projetados para {ano}</span><span className="v">{brlc(anoProj)}</span><span className="d muted">faixa de {brlc(fA.valor + soma(proj.inf))} a {brlc(fA.valor + soma(proj.sup))}</span></div>}
        <Link className="kpi" href="/alertas"><span className="rot">Pontos de atenção</span><span className="v">{abertos.length}</span><span className="d muted">a conferir {rotJanela(JANELA_PADRAO)}</span></Link>
      </div>
      <div className="grade">
        <section className="painel" aria-labelledby="h-mensal">
          <h3 id="h-mensal">Fornecedores e serviços por mês (R$)</h3>
          <GraficoLinhas rotulo={`Empenhado mensal ${ano - 1} e ${ano}`} series={[{ nome: String(ano - 1), valores: porMes(mesP, ano - 1), cor: 'var(--s1)' }, { nome: String(ano), valores: porMes(mesA, ano), cor: 'var(--s2)' }, ...(falta > 0 ? [{ nome: 'Projeção', valores: serieProj, cor: 'var(--s2)', tracejado: true }] : [])]} rotulos={MES} />
          {falta > 0 && <p className="fonte">Projeção por tendência com índices sazonais (séries temporais). Em testes retroativos com estes dados, o total de um trimestre errou entre {pct(Math.min(...erros), 0)} e {pct(Math.max(...erros), 0)}: use como ordem de grandeza.</p>}
        </section>
        <section className="painel" aria-labelledby="h-grupos">
          <h3 id="h-grupos">Composição em {ano}</h3>
          <div className="hbarras">{grupos.map((g) => (
            <Link key={g.chave} className="hb" href={`/despesas?g=${g.chave}&dim=categoria`} data-dica={`${NOME_GRUPO[g.chave as keyof typeof NOME_GRUPO]}\n${brl(g.valor)}`}>
              <span className="r">{NOME_GRUPO[g.chave as keyof typeof NOME_GRUPO]}</span><span className="trilho"><i style={{ width: `${((g.valor / grupos[0].valor) * 100).toFixed(1)}%` }} /></span><span className="num">{pct(g.valor / tA.valor, 0)}</span>
            </Link>
          ))}</div>
        </section>
      </div>
      <div className="grade">
        <section className="painel" aria-labelledby="h-exec">
          <h3 id="h-exec">Balanço orçamentário de {ano - 1} (Prefeitura)</h3>
          <div className="rolagem"><table>
            <thead><tr><th>Grupo de despesa</th><th className="n">Dotação</th><th className="n">Empenhado</th><th className="n">Liquidado</th><th className="n">Pago</th></tr></thead>
            <tbody>{bal.filter((b) => Number(b._sum.dotacaoAtualizada) > 0).sort((a, b) => Number(b._sum.empenhadoAte) - Number(a._sum.empenhadoAte)).map((b) => {
              const d = Number(b._sum.dotacaoAtualizada), e = Number(b._sum.empenhadoAte);
              return <tr key={b.grupo}><td>{b.grupo}</td><td className="n">{brlc(d)}</td><td className="n" data-dica={`${pct(e / d, 0)} da dotação`}>{brlc(e)}</td><td className="n">{brlc(Number(b._sum.liquidadoAte))}</td><td className="n">{brlc(Number(b._sum.pagoAte))}</td></tr>;
            })}</tbody>
          </table></div>
          {bal.length === 0 ? <p className="fonte">Balanço indisponível para {ano - 1} na base atual.</p> : temPortal ? (
            <p className="fonte">Execução por grupo de despesa acumulada até dezembro de {ano - 1}. Os valores de pagamento correspondem aos movimentos de pagamento do exercício. <a href={LINK_PORTAL_CAICO}>{PORTAL_CAICO}</a></p>
          ) : (
            <p className="fonte">No 6º bimestre, os empenhos detalhados (Anexo 14) da Prefeitura em {ano - 1} somam {brlc(anexo14.valor)}. O balanço do Anexo 01 soma {brlc(balTot)}, uma diferença de {brlc(balTot - anexo14.valor)}.</p>
          )}
          {fin._count > 0 && <p className="fonte">Execução financeira dos {fin._count} maiores empenhos de fornecedores desde {ano - 1}: {brlc(Number(fin._sum.valor))} empenhados, {brlc(Number(fin._sum.valorLiquidado))} liquidados e {brlc(Number(fin._sum.valorPago))} pagos ({pct(Number(fin._sum.valorPago) / Number(fin._sum.valor), 0)}).</p>}
        </section>
        <section className="painel" aria-labelledby="h-alp">
          <div className="entre"><h3 id="h-alp">Pontos de maior impacto</h3><Link href="/alertas" className="peq">Ver todos</Link></div>
          <div className="rolagem"><table><thead><tr><th>Ponto</th><th>Categoria</th><th className="n">Impacto</th></tr></thead>
            <tbody>{abertos.slice(0, 5).map((a) => <tr key={a.chave}><td><Link href={`/alertas?a=${encodeURIComponent(a.chave)}`}>{a.titulo}</Link></td><td>{a.categoria}</td><td className="n">{brlc(a.impacto)}</td></tr>)}</tbody></table></div>
        </section>
      </div>
      <ComoLer p="painel" />
    </>
  );
}
