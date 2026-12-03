/* Tendências: regressão linear sobre a soma móvel de 12 meses (motor analise.js, testado). */
import ANALISE from '@/lib/motores/analise';
import { prisma } from './db';
import { periodo } from './consultas';
import { meses } from './formato';
import { limitesDe } from './limites';

export type Por = 'categoria' | 'unidade' | 'credor';
export type SerieT = { chave: string; rotulo: string; detalhe?: string; serie: number[]; acum: number[]; atual: number; anterior: number; variacao: number; b0: number; b1: number; r2: number };

/** minimoAnterior: valor mínimo da série nos 12 meses anteriores; padrão = 0,1% do gasto anual com fornecedores. */
export async function series(por: Por, minimoAnterior?: number) {
  const { inicio, fim } = await periodo();
  const lista = meses(inicio, fim);
  const linhas = await prisma.empenho.findMany({
    where: { grupo: 'fornecedores', mes: { lte: fim } },
    select: { mes: true, valor: true, categoria: true, unidadeId: true, credorId: true, unidade: { select: { nome: true, codigo: true } }, credor: { select: { nome: true, documento: true, tipo: true } } },
  });
  const ultimos12 = new Set(lista.slice(-12));
  const minimo = minimoAnterior ?? limitesDe(linhas.filter((e) => ultimos12.has(e.mes)).reduce((s, e) => s + Number(e.valor), 0)).atipico;
  const grupos = new Map<string, { rotulo: string; detalhe?: string; itens: { data: string; valor: number }[] }>();
  for (const e of linhas) {
    if (por === 'credor' && e.credor.tipo === 'PF') continue;
    const k = por === 'categoria' ? e.categoria : por === 'unidade' ? `${e.unidadeId}|${e.categoria}` : String(e.credorId);
    const rot = por === 'credor' ? e.credor.nome ?? e.credor.documento : e.categoria;
    const det = por === 'unidade' ? `${e.unidade.nome} (${e.unidade.codigo})` : undefined;
    const g = grupos.get(k) ?? grupos.set(k, { rotulo: rot, detalhe: det, itens: [] }).get(k)!;
    g.itens.push({ data: `${e.mes}-01`, valor: Number(e.valor) });
  }
  const out: SerieT[] = [];
  for (const [chave, g] of grupos) {
    const serie: number[] = ANALISE.serieMensal(g.itens, lista);
    if (serie.length < 24) continue;
    const t = ANALISE.tendencia(serie);
    if (!t.anterior || t.anterior < minimo) continue;
    out.push({ chave, rotulo: g.rotulo, detalhe: g.detalhe, serie, acum: t.acum, atual: t.atual, anterior: t.anterior, variacao: t.variacao, b0: t.reg.b0, b1: t.reg.b1, r2: t.reg.r2 });
  }
  return { lista, minimo, series: out.sort((a, b) => b.variacao - a.variacao) };
}
