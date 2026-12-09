// Login: senha com scrypt e sessão assinada; adulteração e expiração são recusadas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { assinar, conferirSenha, hashSenha, lerToken } from '../src/lib/auth';

// o segredo é lido na hora de assinar, então pode ser definido depois do import
process.env.ERARIO_SEGREDO = 'segredo-de-teste-com-mais-de-32-caracteres-ok';

test('senha correta confere e errada não', () => {
  const h = hashSenha('senha-forte-123');
  assert.ok(conferirSenha('senha-forte-123', h));
  assert.ok(!conferirSenha('outra', h));
  assert.notEqual(hashSenha('senha-forte-123'), h, 'cada hash usa sal próprio');
});

test('sessão assinada é lida; adulterada ou expirada é recusada', () => {
  const t = assinar({ uid: 1, nome: 'A', perfil: 'leitura', exp: Date.now() + 60000 });
  assert.equal(lerToken(t)?.perfil, 'leitura');
  const [corpo, sig] = t.split('.');
  const falso = Buffer.from(JSON.stringify({ uid: 1, nome: 'A', perfil: 'gestor', exp: Date.now() + 60000 })).toString('base64url');
  assert.equal(lerToken(`${falso}.${sig}`), null, 'trocar o perfil invalida a assinatura');
  const caractereAlterado = sig[0] === 'x' ? 'y' : 'x';
  assert.equal(lerToken(`${corpo}.${caractereAlterado}${sig.slice(1)}`), null);
  assert.equal(lerToken(assinar({ uid: 1, nome: 'A', perfil: 'gestor', exp: Date.now() - 1 })), null, 'expirada');
});
