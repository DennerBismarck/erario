import test from 'node:test';
import assert from 'node:assert/strict';
import A from '@/lib/motores/analise';

const perto = (v: number, esperado: number, tol: number) => assert.ok(Math.abs(v - esperado) <= tol, `esperado ${esperado}, obtido ${v}`);

test('regressão reproduz o exemplo do slide (Ragsdale, cap. 9): b0, b1, R² e Se', () => {
  const X = [30, 40, 40, 50, 60, 70, 70, 70, 80, 90];
  const Y = [184.4, 279.1, 244.0, 314.2, 382.2, 450.2, 423.6, 410.2, 500.4, 505.3];
  const r = A.regressaoLinear(X, Y);
  perto(r.b0, 36.342, 0.0005);
  perto(r.b1, 5.550, 0.0005);
  perto(r.r2, 0.9691, 0.00005);
  perto(r.se, 20.421, 0.0005);
});

test('intervalo de previsão aproximado do slide: Ŷ ± 2·Se em X = 65 dá 356,250 a 437,934', () => {
  // o slide usa os coeficientes arredondados: Ŷ = 36,342 + 5,550·65
  const yh = 36.342 + 5.55 * 65;
  perto(yh - 2 * 20.421, 356.25, 0.001);
  perto(yh + 2 * 20.421, 437.934, 0.001);
});

test('valores atípicos: mediana e MAD apontam só o valor fora da curva', () => {
  const v = [5000, 6000, 5500, 6200, 5800, 5900, 6100, 40000];
  const at = A.valoresAtipicos(v);
  assert.deepEqual(at.map((r: { i: number }) => r.i), [7]);
});

test('tendência pela soma móvel de 12 meses ignora sazonalidade pura', () => {
  const saz = [0.15, 0.9, 1.15, 1.1, 1.1, 1.05, 0.35, 1.05, 1.1, 1.1, 1.1, 0.75];
  const serie = Array.from({ length: 24 }, (_, i) => 100000 * saz[(i + 10) % 12]);
  const t = A.tendencia(serie);
  perto(t.reg.b1, 0, 1e-6);
  perto(t.variacao, 0, 1e-9);
});

test('alerta mensal usa histórico sazonal e exige dezoito meses anteriores', () => {
  const serie = [...Array(18).fill(100), 200];
  assert.equal(A.foraDoPadrao(serie, 17), null);
  assert.equal(A.foraDoPadrao(serie, 18).acima, true);
});

test('histórico de valores iguais mantém a mediana do empenho atípico', () => {
  assert.equal(A.valoresAtipicos([100, 100, 100, 500])[0].mediana, 100);
});
