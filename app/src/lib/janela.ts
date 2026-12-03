/*
 * Janela de avaliação dos alertas: só os meses mais recentes viram ponto de atenção.
 * A janela limita a lista, não os modelos: as comparações (histórico do credor, índices
 * sazonais, reta de tendência) usam todos os meses carregados.
 */
import { meses } from './formato';

export const JANELAS = [1, 2, 3, 4, 6] as const;
export const JANELA_PADRAO = 3;

/** Número de meses da janela a partir de um parâmetro da URL; fora das opções, vale o padrão. */
export function janelaDe(v: unknown): number {
  const n = Number(v);
  return (JANELAS as readonly number[]).includes(n) ? n : JANELA_PADRAO;
}

/** Meses "AAAA-MM" dos n meses que terminam em `ate`, sem passar do início da série. */
export function mesesDaJanela(inicio: string, ate: string, n: number): string[] {
  return meses(inicio, ate).slice(-n);
}

/** "no último mês", "nos últimos 3 meses" */
export const rotJanela = (n: number) => (n === 1 ? 'no último mês' : `nos últimos ${n} meses`);
