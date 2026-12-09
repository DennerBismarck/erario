import test from 'node:test';
import assert from 'node:assert/strict';
import { selecionarPeriodo } from '../src/lib/periodo-painel';

const cobertura = { inicio: '2024-02', fim: '2026-11' };

test('o período padrão é o ano mais recente até o último mês disponível', () => {
  const { selecionado, comparacao } = selecionarPeriodo(cobertura);
  assert.deepEqual([selecionado.id, selecionado.de, selecionado.ate], ['2026', '2026-01', '2026-11']);
  assert.deepEqual(comparacao, { de: '2025-01', ate: '2025-11' });
});

test('a comparação respeita os meses cobertos de um trimestre parcial', () => {
  const { selecionado, comparacao } = selecionarPeriodo(cobertura, '2026-T4');
  assert.deepEqual([selecionado.de, selecionado.ate], ['2026-10', '2026-11']);
  assert.deepEqual(comparacao, { de: '2025-10', ate: '2025-11' });
});

test('oferece somente meses cobertos e mantém o padrão para uma seleção inválida', () => {
  const { selecionado, anos } = selecionarPeriodo(cobertura, '2026-12');
  assert.equal(selecionado.id, '2026');
  assert.equal(anos.flatMap(({ recortes }) => recortes).some(({ id }) => id === '2024-01'), false);
  assert.equal(selecionarPeriodo(cobertura, '2024-02').selecionado.de, '2024-02');
});
