import test from 'node:test';
import assert from 'node:assert/strict';
import { meses } from '../src/lib/formato';
import { evolucaoDoPeriodo, selecionarPeriodo } from '../src/lib/periodo-painel';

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

test('mostra três meses previstos e compara os meses correspondentes na virada do ano', () => {
  const valores = new Map(meses(cobertura.inicio, cobertura.fim).map((mes, i) => [mes, 1000 + 10 * i]));
  const atual = selecionarPeriodo(cobertura, '2026-T4').selecionado;
  const serie = evolucaoDoPeriodo(cobertura, atual, valores);

  assert.deepEqual(serie.mesesExibidos, ['2026-10', '2026-11', '2026-12', '2027-01', '2027-02']);
  assert.deepEqual(serie.realizados, [valores.get('2026-10'), valores.get('2026-11'), null, null, null]);
  assert.deepEqual(serie.anteriores, ['2025-10', '2025-11', '2025-12', '2026-01', '2026-02'].map((mes) => valores.get(mes)));
  assert.ok(serie.previsao);
  assert.deepEqual(serie.previsao.ancora, { indice: 1, valor: valores.get('2026-11') });
  assert.deepEqual(serie.previsao.valores.slice(0, 2), [null, null]);
  assert.equal(serie.previsao.valores.length, serie.mesesExibidos.length);
  assert.ok(serie.previsao.valores.slice(2).every(Number.isFinite));
});

test('mantém os recortes antigos e as séries curtas sem projeção', () => {
  const antiga = evolucaoDoPeriodo(cobertura, { de: '2025-11', ate: '2025-11' }, new Map([['2025-11', 100]]));
  assert.deepEqual(antiga.mesesExibidos, ['2025-11']);
  assert.deepEqual(antiga.anteriores, [null]);
  assert.equal(antiga.previsao, null);

  const recente = evolucaoDoPeriodo({ inicio: '2026-01', fim: '2026-11' }, { de: '2026-11', ate: '2026-11' }, new Map([['2026-11', 200]]));
  assert.equal(recente.previsao, null);
});
