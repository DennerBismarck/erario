import AHP from '@/lib/motores/ahp';
import ES from '@/lib/motores/estudos';
import { prisma } from './db';

export type Criterio = { nome: string; tipo: 'dado' | 'par'; campo?: string; menorEhMelhor?: boolean };
export type Alternativa = { nome: string; [campo: string]: unknown };
export type Julgamentos = Record<string, number>;
export type Avaliacao = { criterios: Julgamentos; alternativas: Record<number, Julgamentos> };

type Cenario = {
  titulo: string;
  objetivo: string;
  criterios: Criterio[];
  alternativas: Alternativa[];
  avaliacaoAlternativas: Record<number, Julgamentos>;
  decisores: { nome: string; julgamentos: Julgamentos }[];
};
export type Analise = { matriz: number[][]; normalizada: number[][]; pesos: number[]; cr: number };
type AnaliseLocal = ({ tipo: 'par' } & Analise) | { tipo: 'dado'; pesos: number[]; valores: number[] };
export type Resultado = {
  individuais: Analise[];
  grupo: Analise;
  locais: AnaliseLocal[];
  prioridades: number[][];
  sintese: { ranking: { indice: number; valor: number }[] };
};

export function lerJulgamentos(form: FormData, prefixo: string, tamanho: number): Julgamentos {
  return Object.fromEntries((AHP.pares(tamanho) as [number, number][]).map(([i, j]) => {
    const par = `${i}-${j}`;
    const valor = Number(form.get(`${prefixo}-${par}`));
    if (!(AHP.VALORES_SAATY as number[]).includes(valor)) {
      throw new Error('Preencha todas as comparações usando a escala de Saaty.');
    }
    return [par, valor];
  }));
}

export function consolidarAlternativas(
  criterios: Criterio[], tamanho: number, avaliacoes: Record<number, Julgamentos>[],
) {
  const resultado: Record<number, Julgamentos> = {};
  for (const [indice, criterio] of criterios.entries()) {
    if (criterio.tipo !== 'par') continue;
    const matrizes = avaliacoes.map((a) => AHP.montarMatriz(tamanho, a[indice]));
    const matriz = matrizes.length === 1 ? matrizes[0] : AHP.agregarGrupo(matrizes) as number[][];
    resultado[indice] = Object.fromEntries((AHP.pares(tamanho) as [number, number][]).map(([i, j]) => [
      `${i}-${j}`, matriz[i][j],
    ]));
  }
  return resultado;
}

function resolver(cenario: Cenario) {
  return cenario.decisores.length ? ES.resolverCenario(AHP, cenario) as Resultado : null;
}

export function carregarExemplo() {
  const cenario = ES.CENARIOS.transporte as Cenario;
  return { ...cenario, resultado: resolver(cenario), exemplo: true };
}

export async function carregarEstudo(id: number) {
  const estudo = await prisma.estudo.findFirst({
    where: { id, tipo: 'solucao' },
    include: { participantes: { orderBy: { id: 'asc' }, select: { nome: true, julgamentos: true } } },
  });
  if (!estudo) return null;
  const criterios = estudo.criterios as Criterio[];
  const alternativas = estudo.alternativas as Alternativa[];
  const avaliacoes = estudo.participantes.flatMap(({ nome, julgamentos }) => {
    if (!julgamentos) return [];
    const voto = julgamentos as Julgamentos | Avaliacao;
    const novo = typeof voto.criterios === 'object';
    return [{
      nome,
      julgamentos: novo ? (voto as Avaliacao).criterios : voto as Julgamentos,
      alternativas: novo ? (voto as Avaliacao).alternativas : estudo.avaliacao as Record<number, Julgamentos>,
    }];
  });
  const cenario: Cenario = {
    titulo: estudo.titulo,
    objetivo: estudo.objetivo,
    criterios,
    alternativas,
    decisores: avaliacoes,
    avaliacaoAlternativas: avaliacoes.length
      ? consolidarAlternativas(criterios, alternativas.length, avaliacoes.map((a) => a.alternativas))
      : {},
  };
  return { ...cenario, resultado: resolver(cenario), exemplo: estudo.ficticio };
}
