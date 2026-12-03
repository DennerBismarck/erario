/*
 * Projeção mensal (séries temporais), como no exemplo da WaterCraft visto em sala: índices sazonais
 * multiplicativos = razão média entre a observação e a reta de tendência; tendência reajustada sobre a
 * série dessazonalizada e faixa Ŷ ± 2·Se reajustada pelo índice do mês. Inclui o teste retroativo: prevê meses já conhecidos e mede o erro (EPAM).
 */
import ANALISE from '@/lib/motores/analise';

export type Projecao = { prev: number[]; inf: number[]; sup: number[] };

export function projetar(serie: number[], h: number): Projecao {
  const n = serie.length;
  const x = serie.map((_, i) => i);
  // 1. tendência sobre a série original
  const t1 = ANALISE.regressaoLinear(x, serie) as { prever: (t: number) => number };
  // 2. índice sazonal de cada mês = razão média observação / tendência (método do livro, todos os anos)
  const soma = Array(12).fill(0), cont = Array(12).fill(0);
  serie.forEach((v, i) => { const tv = t1.prever(i); if (tv > 0) { soma[i % 12] += v / tv; cont[i % 12]++; } });
  let idx = soma.map((s, m) => (cont[m] ? s / cont[m] : 1));
  const media = idx.reduce((a, v) => a + v, 0) / 12;
  idx = idx.map((v) => (media > 0 ? v / media : 1)); // 3. índices somam 12
  // 4. reta sobre a série dessazonalizada e projeção reajustada pelo índice do mês
  const reg = ANALISE.regressaoLinear(x, serie.map((v, i) => (idx[i % 12] > 0.05 ? v / idx[i % 12] : v))) as { prever: (t: number) => number; se: number };
  const prev: number[] = [], inf: number[] = [], sup: number[] = [];
  for (let k = 0; k < h; k++) {
    const t = n + k;
    const f = idx[t % 12];
    const p = Math.max(0, reg.prever(t) * f);
    prev.push(p);
    inf.push(Math.max(0, p - 2 * reg.se * f));
    sup.push(p + 2 * reg.se * f);
  }
  return { prev, inf, sup };
}

/** Teste retroativo: usa os meses até `corte` (exclusivo) e prevê os `h` seguintes; devolve o EPAM. */
export function backtest(serie: number[], corte: number, h: number) {
  const p = projetar(serie.slice(0, corte), h);
  const reais = serie.slice(corte, corte + h);
  const epam = reais.reduce((s, r, i) => s + (r > 0 ? Math.abs(r - p.prev[i]) / r : 0), 0) / reais.length;
  return { previsto: p.prev, reais, epam, totalPrevisto: p.prev.reduce((s, v) => s + v, 0), totalReal: reais.reduce((s, v) => s + v, 0) };
}
