/*
 * Limites de materialidade proporcionais ao porte do município: cada um é uma fração do valor empenhado com
 * fornecedores e serviços nos últimos 12 meses. Assim a mesma regra serve para uma cidade de 2 mil ou de 60 mil
 * habitantes. As frações foram calibradas em Caicó/RN (R$ 120 milhões por ano com fornecedores), onde equivaliam
 * aos limites fixos usados antes (R$ 5 mil, R$ 20 mil e R$ 100 mil).
 */
export const FRACAO = {
  /** valor mínimo de cada empenho para apontar possível duplicidade (0,005%) */
  duplicidade: 0.00005,
  /** valor mínimo de um empenho atípico e da série nas Tendências (0,1%) */
  atipico: 0.001,
  /** excesso mínimo, em R$, para um mês acima do esperado (0,02%) */
  mes: 0.0002,
};

export type Limites = { base: number; duplicidade: number; atipico: number; mes: number };

/** Base = soma empenhada com fornecedores nos 12 meses mais recentes. */
export function limitesDe(base: number): Limites {
  return { base, duplicidade: base * FRACAO.duplicidade, atipico: base * FRACAO.atipico, mes: base * FRACAO.mes };
}
