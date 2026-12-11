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
import { JANELA_PADRAO, mesesDaJanela } from './janela';
import { limitesDe, type Limites } from './limites';

export type Item = { id: number; numero: string; data: string; valor: number; justificativa: string; credor: string; unidade: string; categoria: string };
export type Alerta = {
  /** mes: mês do empenho apontado ou do mês avaliado ("AAAA-MM"); a janela de avaliação filtra por ele */
  chave: string; tipo: 'duplicidade' | 'atipico' | 'mes'; mes: string; titulo: string; unidade: string; categoria: string; credor?: string;
  impacto: number; metodo: string; itens: Item[]; status: 'aberto' | 'verificado'; nota?: string | null;
  extra?: { mediana?: number; z?: number; n?: number; dias?: number; mes?: string; real?: number; previsto?: number; limite?: number; se?: number; serie?: number[]; meses?: string[] };
};

// empenho anual, global ou estimativo: grande por natureza, não é anomalia
// consumo empenhado por estimativa ou global (Lei 4.320/1964, art. 60, §§ 2º e 3º): valor varia por natureza
const ESTIMATIVA = new Set(['Energia elétrica', 'Água e esgoto', 'Combustíveis', 'Serviços postais e comunicação']);
const ANUAL = /ESTIMATIV|GLOBAL|EXERC[ÍI]CIO( DE)? 20\d\d|DURANTE O (ANO|EXERC)|ANUAL|12 \(DOZE\) MESES|DOZE MESES/i;
// mantém os dígitos: "parcela 07" e "parcela 08" não são a mesma despesa
const norm = (s: string) => s.toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();

function alternativasDaChave(chave: string) {
  if (!chave.startsWith('dup:')) return [chave];
  const [primeiro, segundo] = chave.slice(4).split('|');
  return segundo ? [chave, `dup:${segundo}|${primeiro}`].sort() : [chave];
}

type Calculo = { quando: number; alertas: Omit<Alerta, 'status' | 'nota'>[]; limites: Limites; lista: string[]; inicioModeloMes: string | null };
let cache: Calculo | null = null;

/** Descarta o cálculo guardado: a base mudou depois de uma carga. */
export function limparCacheAlertas() {
  cache = null;
}

/**
 * Calcula os alertas de todo o histórico. Os modelos usam todos os meses carregados; quem
 * escolhe o que aparece é a janela de avaliação, em listarAlertas.
 */
async function calcular(): Promise<Calculo> {
  if (cache && Date.now() - cache.quando < 10 * 60 * 1000) return cache;
  const linhas = await prisma.empenho.findMany({
    where: { grupo: 'fornecedores' },
    select: { id: true, numero: true, data: true, valor: true, justificativa: true, categoria: true, credorId: true, unidadeId: true, jurisdicionadoId: true, fonte: true, credor: { select: { nome: true, documento: true, tipo: true } }, unidade: { select: { nome: true, codigo: true } } },
    orderBy: [{ data: 'asc' }, { jurisdicionadoId: 'asc' }, { numero: 'asc' }],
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
      alertas.push({ chave: `dup:${l[i - 1].j}:${l[i - 1].numero}:${l[i - 1].data}|${l[i].j}:${l[i].numero}:${l[i].data}`, tipo: 'duplicidade', mes: l[i].data.slice(0, 7), titulo: entreFontes ? 'Lançamento repetido entre fontes' : 'Possível duplicidade', unidade: l[i].unidade, categoria: l[i].categoria, credor: l[i].credor, impacto: l[i].valor, metodo: entreFontes ? 'Dois registros de fontes diferentes têm o mesmo credor, valor e justificativa. Confira se representam o mesmo empenho' : 'Regra de auditoria: mesmo credor, valor e justificativa, no mesmo mês, em até 7 dias', itens: [item(l[i - 1]), item(l[i])], extra: { dias } });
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
      alertas.push({ chave: `atp:${x.j}:${x.numero}:${x.data}`, tipo: 'atipico', mes: x.data.slice(0, 7), titulo: 'Empenho atípico para o credor', unidade: x.unidade, categoria: x.categoria, credor: x.credor, impacto: x.valor - r.mediana, metodo: 'Mineração de dados: escore z modificado sobre o histórico do credor na mesma unidade e categoria', itens: [item(x)], extra: { mediana: r.mediana, z: r.z, n: l.length } });
    }
  }

  // 3. Mês acima do esperado por unidade × categoria (séries temporais + regressão).
  // Cada mês é previsto só com os meses anteriores a ele; foraDoPadrao devolve null enquanto
  // não há 12 meses para os índices sazonais e 6 para a reta (o 19º mês da série em diante).
  const porCelula = new Map<string, typeof it>();
  for (const x of it) { const k = `${x.unidadeId}|${x.categoria}`; (porCelula.get(k) ?? porCelula.set(k, []).get(k)!).push(x); }
  for (const l of porCelula.values()) {
    if (l[0].categoria === 'Outros') continue;
    const serie: number[] = ANALISE.serieMensal(l, lista);
    for (const m of lista) {
      const im = lista.indexOf(m);
      const r = ANALISE.foraDoPadrao(serie, im);
      if (!r || !r.acima || r.excesso < lim.mes || r.excesso < 0.2 * r.previsto) continue;
      const doMes = l.filter((x) => !x.pf && x.data.startsWith(m)).sort((a, b) => b.valor - a.valor).slice(0, 8);
      alertas.push({ chave: `mes:${l[0].unidadeId}:${l[0].categoria}:${m}`, tipo: 'mes', mes: m, titulo: 'Mês acima do esperado', unidade: l[0].unidade, categoria: l[0].categoria, impacto: r.excesso, metodo: 'Séries temporais: tendência com fatores sazonais e limite Ŷ + 2·Se', itens: doMes.map(item), extra: { mes: m, real: r.real, previsto: r.previsto, limite: r.limiteSuperior, se: r.reg.se * r.fator, serie, meses: lista } });
    }
  }
  alertas.sort((a, b) => b.impacto - a.impacto);
  cache = { quando: Date.now(), alertas, limites: lim, lista, inicioModeloMes: lista[18] ?? null };
  return cache;
}

export type OpcoesLista = {
  /** Intervalo exato, usado quando o Painel envia um período para Alertas. */
  intervalo?: { de: string; ate: string };
  /** meses da janela (1 a 6, padrão 3) */
  janela?: number;
  /** último mês da janela; padrão: último mês com dados de todos os órgãos */
  ate?: string;
  /** todo o histórico, sem janela (para conferências internas) */
  todos?: boolean;
};

/**
 * Alertas cujo mês cai na janela de avaliação. Datas antigas não viram alerta, mas continuam
 * no histórico que os modelos usam para comparar.
 */
export async function listarAlertas(op: OpcoesLista = {}): Promise<{ alertas: Alerta[]; mesesAvaliados: string[]; limites: Limites; historico: { inicio: string; fim: string }; inicioModeloMes: string | null }> {
  const c = await calcular();
  const inicio = c.lista[0], fim = c.lista.at(-1)!;
  const ate = op.ate && c.lista.includes(op.ate) ? op.ate : fim;
  const intervalo = op.intervalo;
  const mesesAvaliados = intervalo
    ? c.lista.filter((m) => m >= intervalo.de && m <= intervalo.ate)
    : op.todos ? c.lista : mesesDaJanela(inicio, ate, op.janela ?? JANELA_PADRAO);
  // sem `ate`, a janela fica aberta no fim: empenhos depois do último mês completo (um órgão
  // adiantado ou uma planilha importada) são recentes e também entram
  const de = mesesAvaliados[0];
  const naJanela = (m: string) => intervalo
    ? m >= intervalo.de && m <= intervalo.ate
    : op.todos || (m >= de && (!op.ate || m <= ate));
  const conf = await prisma.alertaConferencia.findMany({ orderBy: { atualizado: 'asc' } });
  const mapa = new Map(conf.map((x) => [alternativasDaChave(x.chave)[0], x]));
  return {
    mesesAvaliados,
    limites: c.limites,
    historico: { inicio, fim },
    inicioModeloMes: c.inicioModeloMes,
    alertas: c.alertas.filter((a) => naJanela(a.mes)).map((a) => {
      const conferencia = mapa.get(alternativasDaChave(a.chave)[0]);
      return { ...a, status: (conferencia?.status as Alerta['status']) ?? 'aberto', nota: conferencia?.nota };
    }),
  };
}

/** Um alerta pela chave, mesmo fora da janela (link antigo ou relatório de outro mês). */
export async function buscarAlerta(chave: string): Promise<Alerta | null> {
  const chaves = alternativasDaChave(chave);
  const a = (await calcular()).alertas.find((x) => chaves.includes(x.chave));
  if (!a) return null;
  const conf = await prisma.alertaConferencia.findFirst({ where: { chave: { in: chaves } }, orderBy: { atualizado: 'desc' } });
  return { ...a, status: (conf?.status as Alerta['status']) ?? 'aberto', nota: conf?.nota };
}
