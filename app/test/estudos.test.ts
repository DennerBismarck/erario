import test from 'node:test';
import assert from 'node:assert/strict';
import { carregarExemplo, consolidarAlternativas, lerJulgamentos } from '../src/lib/estudos';

test('avaliações em grupo agregam as preferências das alternativas por média geométrica', () => {
  const consolidado = consolidarAlternativas([{ nome: 'Segurança', tipo: 'par' }], 2, [
    { 0: { '0-1': 9 } }, { 0: { '0-1': 1 } },
  ]);
  assert.ok(Math.abs(consolidado[0]['0-1'] - 3) < 1e-12);
});

test('comparação ausente ou fora da escala é recusada', () => {
  const form = new FormData();
  assert.throws(() => lerJulgamentos(form, 'c', 2), /escala/);
  form.set('c-0-1', '10');
  assert.throws(() => lerJulgamentos(form, 'c', 2), /escala/);
  form.set('c-0-1', '0.3333333333333333');
  assert.deepEqual(lerJulgamentos(form, 'c', 2), { '0-1': 1 / 3 });
});

test('o exemplo demonstra ranking e cálculo AHP sem depender do banco', () => {
  const exemplo = carregarExemplo();
  const resultado = exemplo.resultado!;
  assert.equal(resultado.sintese.ranking.length, exemplo.alternativas.length);
  assert.equal(resultado.grupo.normalizada.length, exemplo.criterios.length);
  assert.equal(resultado.individuais.length, exemplo.decisores.length);
});
