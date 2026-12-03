/*
 * Pontos de atenção sobre dados reais do TCE-RN. Regras ajustadas ao que é empenho
 * (compromisso de gasto, não pagamento): só despesas com fornecedores, sem folha,
 * dívida e repasses; empenhos anuais ou estimativos não contam como atípicos.
 * Todo alerta é um ponto para conferência, nunca uma conclusão.
 */
import ANALISE from '@/lib/motores/analise';
import { periodo } from './consultas';
import { prisma } from './db';
import { meses } from './formato';
import { limitesDe, type Limites } from './limites';

export type Item = { id: number; numero: string; data: string; valor: number; justificativa: string; credor: string; unidade: string; categoria: string };
export type Alerta = {
  chave: string; tipo: 'duplicidade' | 'atipico' | 'mes'; titulo: string; unidade: string; categoria: string; credor?: string;
  impacto: number; metodo: string; itens: Item[]; status: 'aberto' | 'verificado'; nota?: string | null;
  extra?: { mediana?: number; z?: number; n?: number; dias?: number; mes?: string; real?: number; previsto?: number; limite?: number; se?: number; serie?: number[]; meses?: string[] };
};

// empenho anual, global ou estimativo: grande por natureza, não é anomalia
// consumo empenhado por estimativa ou global (Lei 4.320/1964, art. 60, §§ 2º e 3º): valor varia por natureza
const ESTIMATIVA = new Set(['Energia elétrica', 'Água e esgoto', 'Combustíveis', 'Serviços postais e comunicação']);
const ANUAL = /ESTIMATIV|GLOBAL|EXERC[ÍI]CIO( DE)? 20\d\d|DURANTE O (ANO|EXERC)|ANUAL|12 \(DOZE\) MESES|DOZE MESES/i;
// mantém os dígitos: "parcela 07" e "parcela 08" não são a mesma despesa
const norm = (s: string) => s.toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();

let cache: { quando: number; alertas: Omit<Alerta, 'status' | 'nota'>[]; mesesAvaliados: string[]; limites: Limites } | null = null;

async function calcular() {
  if (cache && Date.now() - cache.quando < 10 * 60 * 1000) return cache;
  const linhas = await prisma.empenho.findMany({
    where: { grupo: 'fornecedores' },
    select: { id: true, numero: true, data: true, valor: true, justificativa: true, categoria: true, credorId: true, unidadeId: true, jurisdicionadoId: true, fonte: true, credor: { select: { nome: true, documento: true, tipo: true } }, unidade: { select: { nome: true, codigo: true } } },
    orderBy: { data: 'asc' },
  });
  const it = linhas.map((e) => ({
    id: e.id, numero: e.numero, data: e.data.toISOString().slice(0, 10), valor: Number(e.valor), justificativa: e.justificativa,
    credor: e.credor.nome ?? e.credor.documento, pf: e.credor.tipo !== 'PJ', j: e.jurisdicionadoId, fonte: e.fonte, unidade: `${e.unidade.nome} (${e.unidade.codigo})`, categoria: e.categoria, credorId: e.credorId, unidadeId: e.unidadeId,
  }));
  // limites proporcionais ao porte (src/lib/limites.ts)
  const { inicio: ini, fim } = await periodo();
  const lista = meses(ini, fim);
  const ultimos12 = new Set(lista.slice(-12));
  const lim = limitesDe(it.filter((x) => ultimos12.has(x.data.slice(0, 7))).reduce((s, x) => s + x.valor, 0));
  const item = (x: (typeof it)[number]): Item => ({ id: x.id, numero: x.numero, data: x.data, valor: x.valor, justificativa: x.justificativa, credor: x.credor, unidade: x.unidade, categoria: x.categoria });
  const alertas: Omit<Alerta, 'status' | 'nota'>[] = [];

  // 1. Possível duplicidade: mesmo credor, valor e justificativa, até 7 dias
  const grupos = new Map<string, typeof it>();
  for (const x of it) {
    if (x.pf) continue; // pessoas físicas e credores sem documento não entram nos alertas
    const k = `${x.credorId}|${Math.round(x.valor * 100)}|${norm(x.justificativa)}`;
    (grupos.get(k) ?? grupos.set(k, []).get(k)!).push(x);
  }
  for (const l of grupos.values()) {
    for (let i = 1; i < l.length; i++) {
      const dias = (Date.parse(l[i].data) - Date.parse(l[i - 1].data)) / 864e5;
      // mesmo mês: parcelas mensais de um contrato (31/07 e 01/08) não são duplicidade
      if (dias > 7 || l[i].valor < lim.duplicidade || l[i].numero === l[i - 1].numero || l[i].data.slice(0, 7) !== l[i - 1].data.slice(0, 7)) continue;
      const entreFontes = l[i].fonte !== l[i - 1].fonte;
      alertas.push({ chave: `dup:${l[i - 1].j}:${l[i - 1].numero}:${l[i - 1].data}|${l[i].j}:${l[i].numero}:${l[i].data}`, tipo: 'duplicidade', titulo: entreFontes ? 'Lançamento repetido entre fontes' : 'Possível duplicidade', unidade: l[i].unidade, categoria: l[i].categoria, credor: l[i].credor, impacto: l[i].valor, metodo: entreFontes ? 'O mesmo empenho parece ter vindo do TCE-RN e de uma planilha importada: confira antes de manter os dois' : 'Regra de auditoria: mesmo credor, valor e justificativa, no mesmo mês, em até 7 dias', itens: [item(l[i - 1]), item(l[i])], extra: { dias } });
    }
  }

  // 2. Empenho atípico para o próprio credor (mineração: escore z modificado)
  const porCredor = new Map<string, typeof it>();
  for (const x of it) {
    if (x.pf || ANUAL.test(x.justificativa) || x.data.slice(5, 7) === '01' || ESTIMATIVA.has(x.categoria)) continue;
    const k = `${x.credorId}|${x.unidadeId}|${x.categoria}`; // mesmo credor, unidade e categoria: perto de "mesmo contrato"
    (porCredor.get(k) ?? porCredor.set(k, []).get(k)!).push(x);
  }
  for (const l of porCredor.values()) {
    if (l.length < 12) continue;
    // no dado real um credor atende contratos de tamanhos diferentes: só o desvio extremo vira alerta
    for (const r of ANALISE.valoresAtipicos(l.map((x) => x.valor), 6) as { i: number; z: number; mediana: number }[]) {
      const x = l[r.i];
      if (x.valor < lim.atipico || x.valor < 5 * r.mediana) continue;
      alertas.push({ chave: `atp:${x.j}:${x.numero}:${x.data}`, tipo: 'atipico', titulo: 'Empenho atípico para o credor', unidade: x.unidade, categoria: x.categoria, credor: x.credor, impacto: x.valor - r.mediana, metodo: 'Mineração de dados: escore z modificado sobre o histórico do credor na mesma unidade e categoria', itens: [item(x)], extra: { mediana: r.mediana, z: r.z, n: l.length } });
    }
  }

  // 3. Mês acima do esperado por unidade × categoria (séries temporais + regressão)
  const avaliados = lista.slice(-3);
  const porCelula = new Map<string, typeof it>();
  for (const x of it) { const k = `${x.unidadeId}|${x.categoria}`; (porCelula.get(k) ?? porCelula.set(k, []).get(k)!).push(x); }
  for (const l of porCelula.values()) {
    if (l[0].categoria === 'Outros') continue;
    const serie: number[] = ANALISE.serieMensal(l, lista);
    for (const m of avaliados) {
      const im = lista.indexOf(m);
      const r = ANALISE.foraDoPadrao(serie, im);
      if (!r || !r.acima || r.excesso < lim.mes || r.excesso < 0.2 * r.previsto) continue;
      const doMes = l.filter((x) => x.data.startsWith(m)).sort((a, b) => b.valor - a.valor).slice(0, 8);
      alertas.push({ chave: `mes:${l[0].unidadeId}:${l[0].categoria}:${m}`, tipo: 'mes', titulo: 'Mês acima do esperado', unidade: l[0].unidade, categoria: l[0].categoria, impacto: r.excesso, metodo: 'Séries temporais: tendência com fatores sazonais e limite Ŷ + 2·Se', itens: doMes.map(item), extra: { mes: m, real: r.real, previsto: r.previsto, limite: r.limiteSuperior, se: r.reg.se * r.fator, serie, meses: lista } });
    }
  }
  alertas.sort((a, b) => b.impacto - a.impacto);
  cache = { quando: Date.now(), alertas, mesesAvaliados: avaliados, limites: lim };
  return cache;
}

/** Invalida o cálculo (após importar ou desfazer uma planilha). */
export function limparCacheAlertas() { cache = null; }

export async function listarAlertas(): Promise<{ alertas: Alerta[]; mesesAvaliados: string[]; limites: Limites }> {
  const c = await calcular();
  const conf = await prisma.alertaConferencia.findMany();
  const mapa = new Map(conf.map((x) => [x.chave, x]));
  return {
    mesesAvaliados: c.mesesAvaliados,
    limites: c.limites,
    alertas: c.alertas.map((a) => ({ ...a, status: (mapa.get(a.chave)?.status as Alerta['status']) ?? 'aberto', nota: mapa.get(a.chave)?.nota })),
  };
}

export async function contarAlertasAbertos() {
  try {
    const { alertas } = await listarAlertas();
    return alertas.filter((a) => a.status === 'aberto').length;
  } catch {
    return 0;
  }
}
