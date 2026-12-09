import test from 'node:test';
import assert from 'node:assert/strict';
import { identificarCredor } from '../src/lib/credor';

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
