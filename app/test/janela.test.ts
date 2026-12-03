// Janela dos alertas: opções válidas, padrão e recorte dos meses.
import test from 'node:test';
import assert from 'node:assert/strict';
import { JANELA_PADRAO, janelaDe, mesesDaJanela, rotJanela } from '../src/lib/janela';

test('janelaDe aceita só as opções oferecidas', () => {
  assert.equal(janelaDe('4'), 4);
  assert.equal(janelaDe(6), 6);
  assert.equal(janelaDe('5'), JANELA_PADRAO);
  assert.equal(janelaDe('36'), JANELA_PADRAO);
  assert.equal(janelaDe(undefined), JANELA_PADRAO);
  assert.equal(janelaDe(['3', '4']), JANELA_PADRAO);
});

test('mesesDaJanela pega os últimos meses e respeita o início da série', () => {
  assert.deepEqual(mesesDaJanela('2024-01', '2026-09', 3), ['2026-07', '2026-08', '2026-09']);
  assert.deepEqual(mesesDaJanela('2024-01', '2026-02', 4), ['2025-11', '2025-12', '2026-01', '2026-02']);
  assert.deepEqual(mesesDaJanela('2026-08', '2026-09', 6), ['2026-08', '2026-09']);
});

test('rotJanela', () => {
  assert.equal(rotJanela(1), 'no último mês');
  assert.equal(rotJanela(3), 'nos últimos 3 meses');
});
