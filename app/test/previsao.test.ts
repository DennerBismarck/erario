// Projeção: série com tendência e sazonalidade conhecidas deve ser recuperada.
import test from 'node:test';
import assert from 'node:assert/strict';
import { backtest, projetar } from '../src/lib/previsao';

const saz = [1.3, 0.8, 0.9, 1, 1, 1.1, 0.7, 1, 1, 1.05, 1.05, 1.1];
const serie = Array.from({ length: 33 }, (_, i) => (1000 + 20 * i) * saz[i % 12]);

test('recupera tendência e sazonalidade sem ruído', () => {
  const p = projetar(serie, 3);
  [33, 34, 35].forEach((t, k) => assert.ok(Math.abs(p.prev[k] - (1000 + 20 * t) * saz[t % 12]) < 25, `mês ${t}: ${p.prev[k]}`));
});

test('teste retroativo devolve erro pequeno na série limpa', () => {
  const b = backtest(serie, 21, 3);
  assert.ok(b.epam < 0.03, `EPAM ${b.epam}`);
});
