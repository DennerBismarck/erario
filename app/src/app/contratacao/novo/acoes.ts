'use server';
import { randomBytes } from 'node:crypto';
import { redirect } from 'next/navigation';
import AHP from '@/lib/motores/ahp';
import { exigirPerfil } from '@/lib/auth';
import { prisma } from '@/lib/db';

export type NovoEstudoDados = {
  tipo: 'solucao' | 'priorizacao'; orcamento: number; custoIdx: number;
  titulo: string; objetivo: string;
  criterios: { nome: string; descricao: string; tipo: 'par' | 'dado'; menorEhMelhor: boolean; unidade: string }[];
  alternativas: { nome: string; nota: string }[];
  valores: Record<number, number[]>;
  avaliacao: Record<number, Record<string, number>>;
  participantes: { nome: string; papel: string }[];
};

/** Valida tudo no servidor (inclusive CR ≤ 0,10 de cada avaliação) e cria o estudo com os links de votação. */
export async function criarEstudo(d: NovoEstudoDados): Promise<{ ok: false; erro: string } | void> {
  try { await exigirPerfil(['gestor']); } catch (e) { return { ok: false, erro: (e as Error).message }; }
  const t = (s: string, max = 200) => String(s ?? '').trim().slice(0, max);
  const titulo = t(d.titulo), objetivo = t(d.objetivo, 300);
  if (!titulo || !objetivo) return { ok: false, erro: 'Preencha título e objetivo.' };
  const crits = d.criterios.map((c) => ({ ...c, nome: t(c.nome, 60), descricao: t(c.descricao, 200), unidade: t(c.unidade, 20) }));
  const alts = d.alternativas.map((a) => ({ nome: t(a.nome, 60), nota: t(a.nota, 200) }));
  const parts = d.participantes.map((p) => ({ nome: t(p.nome, 80), papel: t(p.papel, 80) }));
  if (crits.length < 2 || crits.length > 7) return { ok: false, erro: 'Use de 2 a 7 critérios.' };
  const prior = d.tipo === 'priorizacao';
  if (alts.length < 2 || alts.length > (prior ? 30 : 6)) return { ok: false, erro: prior ? 'Use de 2 a 30 demandas.' : 'Use de 2 a 6 alternativas.' };
  if (prior && (!Number.isFinite(d.orcamento) || d.orcamento <= 0)) return { ok: false, erro: 'Informe o orçamento disponível.' };
  if (prior && (crits.some((c) => c.tipo !== 'dado') || !crits[d.custoIdx] || !crits[d.custoIdx].menorEhMelhor)) return { ok: false, erro: 'Na priorização, todos os critérios são numéricos e o critério de custo deve ser "menor é melhor".' };
  if (!parts.length || parts.some((p) => !p.nome || !p.papel)) return { ok: false, erro: 'Informe nome e papel de cada participante.' };
  if (crits.some((c) => !c.nome) || alts.some((a) => !a.nome)) return { ok: false, erro: 'Dê nome a todos os critérios e alternativas.' };
  if (new Set(crits.map((c) => c.nome)).size < crits.length || new Set(alts.map((a) => a.nome)).size < alts.length) return { ok: false, erro: 'Critérios e alternativas não podem ter nomes repetidos.' };
  const alternativas: Record<string, unknown>[] = alts.map((a) => ({ nome: a.nome, nota: a.nota }));
  const criterios: Record<string, unknown>[] = [];
  const avaliacao: Record<number, Record<string, number>> = {};
  for (let k = 0; k < crits.length; k++) {
    const c = crits[k];
    if (c.tipo === 'dado') {
      const vs = d.valores[k] ?? [];
      if (vs.length !== alts.length || vs.some((v) => !Number.isFinite(v) || v <= 0)) return { ok: false, erro: `Informe valores positivos de "${c.nome}" para todas as alternativas.` };
      vs.forEach((v, a) => (alternativas[a][`c${k}`] = v));
      criterios.push({ nome: c.nome, descricao: c.descricao, tipo: 'dado', campo: `c${k}`, menorEhMelhor: c.menorEhMelhor, unidade: c.unidade || 'valor' });
    } else {
      const j = d.avaliacao[k] ?? {};
      for (const [x, y] of AHP.pares(alts.length) as [number, number][]) {
        const v = j[`${x}-${y}`];
        if (!(AHP.VALORES_SAATY as number[]).some((s) => Math.abs(s - v) < 1e-9)) return { ok: false, erro: `Avaliação de "${c.nome}" fora da escala de Saaty.` };
      }
      if (alts.length > 2 && AHP.analisarMatriz(AHP.montarMatriz(alts.length, j)).cr > 0.1) return { ok: false, erro: `A avaliação de "${c.nome}" está incoerente (CR acima de 0,10).` };
      avaliacao[k] = j;
      criterios.push({ nome: c.nome, descricao: c.descricao, tipo: 'par' });
    }
  }
  const e = await prisma.estudo.create({ data: {
    titulo, objetivo, contexto: 'Estudo criado no Erário.', ficticio: false, tipo: prior ? 'priorizacao' : 'solucao', orcamento: prior ? d.orcamento : null, campoCusto: prior ? `c${d.custoIdx}` : null, criterios: criterios as object[], alternativas: alternativas as object[], avaliacao,
    participantes: { create: parts.map((p) => ({ ...p, token: randomBytes(12).toString('base64url') })) },
  } });
  redirect(`/contratacao/${e.id}?aba=estudo`);
}

export async function excluirEstudo(form: FormData) {
  await exigirPerfil(['gestor']);
  const id = Number(form.get('id'));
  const e = await prisma.estudo.findUnique({ where: { id } });
  if (e && !e.ficticio && form.get('confirmar') === 'sim') await prisma.estudo.delete({ where: { id } });
  redirect('/contratacao');
}
