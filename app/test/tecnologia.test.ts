/* A aba Sobre e o relatório citam arquivos e funções do código: todos precisam existir. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { METODOS, ORGANIZACAO, TECNOLOGIAS } from '../src/lib/tecnologia';

const raiz = path.join(process.cwd(), '..');

test('cada método cita arquivos que existem e tem todas as partes preenchidas', () => {
  for (const m of METODOS) {
    const arquivos = m.arquivo.match(/app\/[\w./[\]-]+\.(?:tsx|ts|js)/g) ?? [];
    // "pagamentos.ts e comparativo.ts" ficam na mesma pasta do primeiro arquivo citado
    const soltos = (m.arquivo.match(/(?:^|[ ,])([\w-]+\.(?:tsx|ts|js))\b/g) ?? []).map((s) => s.replace(/^[ ,]/, ''));
    assert.ok(arquivos.length, `${m.chave}: nenhum arquivo citado`);
    for (const a of arquivos) assert.ok(existsSync(path.join(raiz, a)), `${m.chave}: ${a} não existe`);
    for (const s of soltos) assert.ok(existsSync(path.join(raiz, path.dirname(arquivos[0] ?? ''), s)), `${m.chave}: ${s} não existe`);
    // "arquivo.js (funcaoA, funcaoB)": cada função citada precisa existir no arquivo
    for (const [, arq, nomes] of m.arquivo.matchAll(/(app\/[\w./[\]-]+\.(?:tsx|ts|js)) \(([^)]+)\)/g)) {
      const codigo = readFileSync(path.join(raiz, arq), 'utf-8');
      for (const f of nomes.split(',').map((x) => x.trim())) assert.match(codigo, new RegExp(`function ${f}\\b`), `${m.chave}: ${f} não está em ${arq}`);
    }
    for (const campo of [m.nome, m.disciplina, m.onde, m.biblioteca, m.porque]) assert.ok(campo.trim(), `${m.chave}: campo vazio`);
    for (const l of [m.algoritmo, m.vantagens, m.desvantagens]) assert.ok(l.length, `${m.chave}: lista vazia`);
  }
  assert.equal(new Set(METODOS.map((m) => m.chave)).size, METODOS.length, 'chaves repetidas');
});

test('as pastas da organização do código existem', () => {
  for (const o of ORGANIZACAO) assert.ok(existsSync(path.join(raiz, o.pasta)), `${o.pasta} não existe`);
  assert.equal(new Set(TECNOLOGIAS.map((t) => t.camada)).size, TECNOLOGIAS.length, 'camadas repetidas');
});
