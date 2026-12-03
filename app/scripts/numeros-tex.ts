/*
 * Números citados na proposta e no relatório de funcionalidades, calculados pelas mesmas funções das telas.
 * Grava relatorio/gerado/numeros.tex (macros LaTeX) e mostra um resumo no terminal.
 *     npx tsx --env-file=.env scripts/numeros-tex.ts
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { listarAlertas } from '../src/lib/alertas';
import { cubo, periodo, serieMensal, total } from '../src/lib/consultas';
import { prisma } from '../src/lib/db';
import { carregarEstudo } from '../src/lib/estudos';
import { meses, rotMesLongo } from '../src/lib/formato';
import { MUNICIPIO } from '../src/lib/municipio';
import { backtest, projetar } from '../src/lib/previsao';
import { series } from '../src/lib/tendencias';
import { tex } from './tex';

const DIR = path.join(process.cwd(), '..', 'relatorio', 'gerado');
mkdirSync(DIR, { recursive: true });

// formatos em português, prontos para o texto
const mi = (v: number) => (Math.abs(v) >= 1e6 ? `R\\$ ${(v / 1e6).toFixed(2).replace('.', ',')} milhões` : `R\\$ ${Math.round(v / 1e3).toLocaleString('pt-BR')} mil`);
const rs0 = (v: number) => `R\\$ ${Math.round(v).toLocaleString('pt-BR')}`;
const int = (v: number) => Math.round(v).toLocaleString('pt-BR');
const pc = (x: number, d = 1) => `${(x * 100).toFixed(d).replace('.', ',')}\\%`;
const sn = (x: number, d = 1) => `${x >= 0 ? '+' : '$-$'}${Math.abs(x * 100).toFixed(d).replace('.', ',')}\\%`;
const mediana = (v: number[]) => { const o = [...v].sort((a, b) => a - b); const m = o.length >> 1; return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2; };

const macros = new Map<string, string>();
const def = (nome: string, valor: string | number) => macros.set(nome, String(valor));
// valores padrão para o texto compilar mesmo sem algum dado (aparecem como ``?'' no PDF)
for (const n of ['CompAno', 'CompN', 'CompRegiao', 'CompCobertura', 'CompPorHab', 'CompMediana', 'CompVar', 'CompPosicao', 'CompMaior', 'CompMenor', 'PlanoOrc', 'PlanoN', 'PlanoCabem', 'PlanoUsado', 'PlanoPrimeira', 'PlanoCR', 'TranspVencedora', 'TranspPontos', 'TranspCR', 'TranspN', 'AulaVencedora', 'AulaPontos', 'AulaCR', 'AumentoCat', 'AumentoValor', 'AumentoVar', 'AumentoRdois', 'QuedaCat', 'QuedaValor', 'QuedaVar']) def(n, '\\textbf{?}');

async function main() {
  const per = await periodo();
  const ano = Number(per.fim.slice(0, 4)), mm = per.fim.slice(5);
  def('MunNome', MUNICIPIO.nome);
  def('JurPref', MUNICIPIO.jurisdicionados[0]); def('JurSaude', MUNICIPIO.jurisdicionados[1]); def('JurAssist', MUNICIPIO.jurisdicionados[2]);
  def('MunLocal', `${MUNICIPIO.nome}/${MUNICIPIO.uf}`);
  def('PerInicio', rotMesLongo(per.inicio));
  def('PerFim', rotMesLongo(per.fim));
  def('MesFim', rotMesLongo(per.fim).split(' de ')[0]);
  def('AnoAtual', ano);
  def('AnoAnt', ano - 1);

  // cobertura
  const [nTce, nPlan, cred, nUo, nDisp, mun] = await Promise.all([
    prisma.empenho.count({ where: { fonte: 'tce' } }), prisma.empenho.count({ where: { fonte: 'planilha' } }),
    prisma.credor.groupBy({ by: ['tipo'], _count: true, where: { empenhos: { some: {} } } }), prisma.unidadeOrcamentaria.count(), prisma.dispensa.count(),
    prisma.municipio.findUnique({ where: { codigoIbge: MUNICIPIO.codigoIbge } }),
  ]);
  def('NEmpenhos', int(nTce));
  def('EmpAnoAnt', int(await prisma.empenho.count({ where: { fonte: 'tce', ano: ano - 1 } })));
  def('NCredores', int(cred.reduce((s, c) => s + c._count, 0)));
  def('NEmpenhosPlanilha', int(nPlan));
  def('NCredoresPJ', int(cred.find((c) => c.tipo === 'PJ')?._count ?? 0));
  def('NCredoresPF', int(cred.find((c) => c.tipo === 'PF')?._count ?? 0));
  def('NUnidades', int(nUo));
  def('NDispensas', int(nDisp));
  def('MunPop', mun ? int(mun.populacao) : '?');
  def('MunPopAno', mun?.anoPop ?? '?');
  const tudo = await total({ de: per.inicio, ate: per.fim });
  def('TotPeriodo', mi(tudo.valor));

  // painel
  const fA = { de: `${ano}-01`, ate: per.fim }, fP = { de: `${ano - 1}-01`, ate: `${ano - 1}-${mm}` };
  const [tA, tP, forA, forP, grupos] = await Promise.all([total(fA), total(fP), total({ ...fA, g: 'fornecedores' }), total({ ...fP, g: 'fornecedores' }), cubo(fA, 'grupo')]);
  def('TotAtual', mi(tA.valor)); def('TotAnt', mi(tP.valor)); def('VarTot', sn(tA.valor / tP.valor - 1));
  def('FornAtual', mi(forA.valor)); def('FornAnt', mi(forP.valor)); def('VarForn', sn(forA.valor / forP.valor - 1));
  const gp = (k: string) => (grupos.find((g) => g.chave === k)?.valor ?? 0) / tA.valor;
  def('PctPessoal', pc(gp('pessoal'), 0)); def('PctForn', pc(gp('fornecedores'), 0)); def('PctDivida', pc(gp('divida_outros'), 0));
  const cats = await cubo({ ...fA, g: 'fornecedores' }, 'categoria');
  def('PctOutros', pc((cats.find((c) => c.chave === 'Outros')?.valor ?? 0) / forA.valor));
  def('CatTopUm', tex(cats.filter((c) => c.chave !== 'Outros')[0]?.rotulo ?? ''));
  def('CatTopUmValor', mi(cats.filter((c) => c.chave !== 'Outros')[0]?.valor ?? 0));
  def('CatTopDois', tex(cats.filter((c) => c.chave !== 'Outros')[1]?.rotulo ?? ''));
  def('CatTopDoisValor', mi(cats.filter((c) => c.chave !== 'Outros')[1]?.valor ?? 0));
  def('CatTopTres', tex(cats.filter((c) => c.chave !== 'Outros')[2]?.rotulo ?? ''));
  def('CatTopTresValor', mi(cats.filter((c) => c.chave !== 'Outros')[2]?.valor ?? 0));

  // projeção e teste retroativo (mesmo cálculo do Painel)
  const sF = await serieMensal({ g: 'fornecedores', ate: per.fim }, meses(per.inicio, per.fim));
  const falta = 12 - Number(mm);
  const proj = projetar(sF, Math.max(falta, 0));
  const soma = (v: number[]) => v.reduce((s, x) => s + x, 0);
  const erros = [21, 18, 30].filter((c) => c + 3 <= sF.length).map((c) => { const b = backtest(sF, c, 3); return b.totalPrevisto / b.totalReal - 1; });
  def('ProjForn', mi(forA.valor + soma(proj.prev))); def('ProjFornInf', mi(forA.valor + soma(proj.inf))); def('ProjFornSup', mi(forA.valor + soma(proj.sup)));
  def('BacktestMin', sn(Math.min(...erros), 0)); def('BacktestMax', sn(Math.max(...erros), 0));

  // tendências
  const t = await series('categoria');
  const abs = [...t.series].sort((x, y) => y.atual - y.anterior - (x.atual - x.anterior));
  def('NSeriesTend', t.series.length); def('LimTend', rs0(t.minimo));
  if (abs[0]) { def('AumentoCat', tex(abs[0].rotulo)); def('AumentoValor', mi(abs[0].atual - abs[0].anterior)); def('AumentoVar', sn(abs[0].variacao, 0)); def('AumentoRdois', abs[0].r2.toFixed(2).replace('.', ',')); }
  const queda = [...t.series].sort((x, y) => x.atual - x.anterior - (y.atual - y.anterior))[0];
  if (queda) { def('QuedaCat', tex(queda.rotulo)); def('QuedaValor', mi(queda.anterior - queda.atual)); def('QuedaVar', sn(queda.variacao, 0)); }

  // alertas
  const { alertas, mesesAvaliados, limites, inicioModeloMes } = await listarAlertas();
  def('NAlertasTodos', (await listarAlertas({ todos: true })).alertas.length);
  def('AlertasModeloInicio', inicioModeloMes ? rotMesLongo(inicioModeloMes) : tex('o 19º mês da série'));
  def('NAlertas', alertas.length);
  def('NAlertasDup', alertas.filter((a) => a.tipo === 'duplicidade').length);
  def('NAlertasAtp', alertas.filter((a) => a.tipo === 'atipico').length);
  def('NAlertasMes', alertas.filter((a) => a.tipo === 'mes').length);
  def('AlertasMeses', mesesAvaliados.map((m) => rotMesLongo(m).split(' de ')[0]).join(', ').replace(/, ([^,]*)$/, ' e $1') + ` de ${mesesAvaliados.at(-1)!.slice(0, 4)}`);
  def('LimBase', mi(limites.base)); def('LimDup', rs0(limites.duplicidade)); def('LimAtp', rs0(limites.atipico)); def('LimMes', rs0(limites.mes));
  def('AlertaImpactoTotal', mi(alertas.reduce((s, a) => s + a.impacto, 0)));

  // balanço e execução financeira
  const bal = await prisma.dotacao.aggregate({ where: { jurisdicionadoId: MUNICIPIO.prefeitura, ano: ano - 1 }, _sum: { dotacaoAtualizada: true, empenhadoAte: true, liquidadoAte: true, pagoAte: true } });
  const a14 = await total({ j: MUNICIPIO.prefeitura, de: `${ano - 1}-01`, ate: `${ano - 1}-12` });
  def('BalDotacao', mi(Number(bal._sum.dotacaoAtualizada ?? 0))); def('BalEmpenhado', mi(Number(bal._sum.empenhadoAte ?? 0))); def('BalPago', mi(Number(bal._sum.pagoAte ?? 0)));
  def('BalAnexoQuatorze', mi(a14.valor));
  const fin = await prisma.empenho.aggregate({ where: { pagamentoEm: { not: null } }, _sum: { valor: true, valorLiquidado: true, valorPago: true }, _count: true });
  def('FinN', fin._count); def('FinEmp', mi(Number(fin._sum.valor ?? 0))); def('FinLiq', mi(Number(fin._sum.valorLiquidado ?? 0))); def('FinPago', mi(Number(fin._sum.valorPago ?? 0)));
  def('FinPct', fin._count ? pc(Number(fin._sum.valorPago) / Number(fin._sum.valor), 0) : '0\\%');

  // dispensas
  const disp = await prisma.dispensa.groupBy({ by: ['ano'], _count: true, _sum: { valor: true }, orderBy: { ano: 'asc' } });
  def('DispResumo', disp.map((d) => `${d.ano}: ${d._count} termos, ${mi(Number(d._sum.valor))}`).join('; '));

  // comparativo
  const anosC = await prisma.comparativoMunicipal.findMany({ distinct: ['ano'], select: { ano: true }, orderBy: { ano: 'desc' } });
  if (anosC.length && (await prisma.municipio.count({ where: { codigoIbge: MUNICIPIO.codigoIbge } }))) {
    const anoC = anosC[0].ano;
    const [regiao, ag] = await Promise.all([prisma.municipio.findMany({ orderBy: { nome: 'asc' } }), prisma.comparativoMunicipal.findMany({ where: { ano: anoC, grupo: 'fornecedores' } })]);
    const comDados = new Set(ag.map((x) => x.codigoIbge));
    const munis = regiao.filter((m) => comDados.has(m.codigoIbge));
    const semDados = regiao.filter((m) => !comDados.has(m.codigoIbge));
    def('CompRegiao', regiao.length);
    // frase pronta: vazia quando todos os municípios da região têm dados
    def('CompCobertura', semDados.length ? tex(` A API do TCE-RN não devolveu, na carga usada aqui, os empenhos de ${semDados.length} municípios da região (${semDados.map((m) => m.nome).join(', ')}); a comparação usa os ${munis.length} restantes.`) : '');
    const porHab = munis.map((m) => ({ m, v: ag.filter((x) => x.codigoIbge === m.codigoIbge).reduce((s, x) => s + Number(x.valor), 0) / m.populacao })).sort((a, b) => b.v - a.v);
    const proprio = porHab.find((x) => x.m.codigoIbge === MUNICIPIO.codigoIbge)!;
    const med = mediana(porHab.map((x) => x.v));
    def('CompAno', anoC); def('CompN', munis.length); def('CompPorHab', rs0(proprio.v)); def('CompMediana', rs0(med)); def('CompVar', sn(proprio.v / med - 1, 0));
    def('CompPosicao', `${porHab.indexOf(proprio) + 1}º de ${porHab.length}`);
    def('CompMaior', `${tex(porHab[0].m.nome)} (${rs0(porHab[0].v)})`); def('CompMenor', `${tex(porHab.at(-1)!.m.nome)} (${rs0(porHab.at(-1)!.v)})`);
  }

  // estudos de exemplo
  const estudos = await prisma.estudo.findMany({ orderBy: { id: 'asc' } });
  for (const e of estudos) {
    const d = await carregarEstudo(e.id);
    if (!d?.r) continue;
    const venc = d.alternativas[d.r.sintese.ranking[0].indice].nome;
    if (e.tipo === 'priorizacao' && e.campoCusto) {
      let usado = 0; let n = 0;
      for (const x of d.r.sintese.ranking as { indice: number }[]) { const c = Number(d.alternativas[x.indice][e.campoCusto]) || 0; if (usado + c <= (e.orcamento ?? 0)) { usado += c; n++; } }
      def('PlanoOrc', mi(e.orcamento ?? 0)); def('PlanoN', d.alternativas.length); def('PlanoCabem', n); def('PlanoUsado', mi(usado)); def('PlanoPrimeira', tex(venc)); def('PlanoCR', d.r.grupo.cr.toFixed(3).replace('.', ','));
    } else if (e.titulo.startsWith('Transporte')) {
      def('TranspVencedora', tex(venc)); def('TranspPontos', pc(d.r.sintese.ranking[0].valor)); def('TranspCR', d.r.grupo.cr.toFixed(3).replace('.', ',')); def('TranspN', d.responderam.length);
    } else if (e.titulo.startsWith('Exemplo da aula')) {
      def('AulaVencedora', tex(venc)); def('AulaPontos', pc(d.r.sintese.ranking[0].valor, 2)); def('AulaCR', d.r.grupo.cr.toFixed(3).replace('.', ','));
    }
  }

  // classificação
  const conf = await prisma.classificacaoConferida.findMany();
  def('ClassConferidos', conf.length); def('ClassAcertos', conf.filter((c) => c.categoriaCorreta === c.categoriaSistema).length);

  const arq = ['% Gerado por app/scripts/numeros-tex.ts a partir do banco. Não edite à mão.', `% ${new Date().toISOString()}`, ...[...macros].map(([n, v]) => `\\newcommand{\\${n}}{${v}\\xspace}`), ''].join('\n');
  writeFileSync(path.join(DIR, 'numeros.tex'), arq);
  console.log([...macros].map(([n, v]) => `${n.padEnd(20)} ${v}`).join('\n'));
  await prisma.$disconnect();
}
main().catch((e) => { console.error(e); process.exit(1); });
