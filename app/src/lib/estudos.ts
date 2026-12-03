/* Estudos de contratação: monta o cenário a partir do banco e resolve com o motor AHP (testado). */
import AHP from '@/lib/motores/ahp';
import ES from '@/lib/motores/estudos';
import { prisma } from './db';

export type Criterio = { nome: string; descricao: string; tipo: 'dado' | 'par'; campo?: string; menorEhMelhor?: boolean; unidade?: string };
export type Alternativa = { nome: string; nota?: string; [campo: string]: unknown };

export async function carregarEstudo(id: number) {
  const e = await prisma.estudo.findUnique({ where: { id }, include: { participantes: { orderBy: { id: 'asc' } } } });
  if (!e) return null;
  const responderam = e.participantes.filter((p) => p.julgamentos);
  const criterios = e.criterios as Criterio[];
  const alternativas = e.alternativas as Alternativa[];
  const cen = { titulo: e.titulo, objetivo: e.objetivo, criterios, alternativas, avaliacaoAlternativas: e.avaliacao, decisores: responderam.map((p) => ({ nome: p.nome, papel: p.papel, julgamentos: p.julgamentos })) };
  const r = responderam.length ? ES.resolverCenario(AHP, cen) : null;
  return { e, cen, r, responderam, criterios, alternativas };
}
