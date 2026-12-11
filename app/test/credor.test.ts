import test from 'node:test';
import assert from 'node:assert/strict';
import { identificarCredor, nomeSemCpf } from '../src/lib/credor';

test('CPF do portal é mascarado e a chave usa o mesmo padrão do TCE-RN', () => {
  const credor = identificarCredor('529.982.247-25');
  assert.equal(credor.tipo, 'PF');
  assert.equal(credor.documento, '***.982.247-**');
  assert.match(credor.chave, /^pf:[a-f0-9]{20}$/);
  assert.ok(!JSON.stringify(credor).includes('52998224725'));
});

test('documento inválido usa o credor sem documento', () => {
  assert.equal(identificarCredor('12345').tipo, 'ND');
});

test('razão social de MEI perde o CPF do titular', () => {
  assert.equal(nomeSemCpf('FULANO DE TAL 52998224725'), 'FULANO DE TAL');
  assert.equal(nomeSemCpf('FULANO DE TAL - 529.982.247-25'), 'FULANO DE TAL');
  assert.equal(nomeSemCpf('52998224725 FULANO DE TAL'), 'FULANO DE TAL');
});

test('números que não são CPF continuam na razão social', () => {
  assert.equal(nomeSemCpf('COMERCIAL 2000 LTDA'), 'COMERCIAL 2000 LTDA');
  assert.equal(nomeSemCpf('EMPRESA 12345678901'), 'EMPRESA 12345678901');
});
