'use server';
import AHP from '@/lib/motores/ahp';
import { prisma } from '@/lib/db';
import { revalidatePath } from 'next/cache';

/** Grava os julgamentos de um participante; só aceita valores da escala de Saaty e CR ≤ 0,10. */
export async function salvarVoto(token: string, julgamentos: Record<string, number>) {
  const p = await prisma.participante.findUnique({ where: { token }, include: { estudo: true } });
  if (!p) return { ok: false, erro: 'Link de votação inválido.' };
  const n = (p.estudo.criterios as unknown[]).length;
  const validos: number[] = AHP.VALORES_SAATY;
  for (const [i, j] of AHP.pares(n) as [number, number][]) {
    const v = julgamentos[`${i}-${j}`];
    if (!validos.some((x) => Math.abs(x - v) < 1e-9)) return { ok: false, erro: 'Há uma resposta fora da escala de Saaty.' };
  }
  const a = AHP.analisarMatriz(AHP.montarMatriz(n, julgamentos));
  if (a.cr > 0.1) return { ok: false, erro: `As respostas se contradizem (CR ${a.cr.toFixed(3).replace('.', ',')}). Revise a comparação indicada.` };
  await prisma.participante.update({ where: { token }, data: { julgamentos, respondidoEm: new Date() } });
  revalidatePath(`/contratacao/${p.estudoId}`);
  return { ok: true };
}
