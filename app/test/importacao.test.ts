// Aceitação da importação por planilha (usa o banco local; desfaz o que cria).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as XLSX from 'xlsx';
import { credorDaPlanilha, desfazer, gravar, parseData, parseValor, previa } from '../src/lib/importacao';
import { prisma } from '../src/lib/db';
import { MUNICIPIO } from '../src/lib/municipio';

const J = MUNICIPIO.jurisdicionados[2]; // Fundo de Assistência Social

// CNPJ fictício com dígitos verificadores válidos e começando com zero (o Excel tira o zero à esquerda)
function cnpjValido(base12: string) {
  const dv = (s: string, p: number[]) => { const r = p.reduce((a, w, i) => a + w * Number(s[i]), 0) % 11; return r < 2 ? 0 : 11 - r; };
  const d1 = dv(base12, [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  const d2 = dv(base12 + d1, [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  return base12 + d1 + d2;
}
const CNPJ0 = cnpjValido('012345670001');

test('valores no formato brasileiro, negativos e números', () => {
  assert.equal(parseValor('1.234,56'), 1234.56);
  assert.equal(parseValor('R$ 12.000,00'), 12000);
  assert.equal(parseValor('(500,00)'), -500);
  assert.equal(parseValor(99.9), 99.9);
  assert.equal(parseValor('abc'), null);
});

test('datas: serial do Excel sem deslocamento de fuso, dd/mm/aaaa e ISO', () => {
  assert.equal(parseData(46310), '2026-10-15'); // serial de 15/10/2026
  assert.equal(parseData('15/10/2026'), '2026-10-15');
  assert.equal(parseData('2026-10-15'), '2026-10-15');
  assert.equal(parseData('31/02/2026'), null);
});

test('CNPJ que o Excel converteu em número recupera o zero à esquerda', () => {
  const c = credorDaPlanilha(Number(CNPJ0));
  assert.equal(c.tipo, 'PJ');
  assert.equal(c.chave, CNPJ0);
});

test('CPF nunca fica em claro e cai no mesmo credor da máscara do TCE-RN', () => {
  const c = credorDaPlanilha('529.982.247-25'); // CPF de exemplo com dígitos válidos
  assert.equal(c.tipo, 'PF');
  assert.ok(!JSON.stringify(c).includes('52998224725'));
  assert.equal(c.documento, '***.982.247-**');
});

test('documento inválido segue a regra de pessoa física (sem documento)', () => {
  assert.equal(credorDaPlanilha('12345').tipo, 'ND');
});

test('fluxo completo: total exato, reenvio sem duplicar e desfazer', async () => {
  const linhas = [
    ['Data', 'Número', 'Valor', 'CNPJ/CPF', 'Credor', 'Unidade', 'Justificativa'],
    [46310, 'TESTE-ERARIO-1', '1.234,56', Number(CNPJ0), 'Empresa de Teste (fictícia)', 'Secretaria de Trabalho', 'Aquisição de material de expediente'],
    ['16/10/2026', 'TESTE-ERARIO-2', 2000, '529.982.247-25', 'Pessoa de teste', 'Secretaria de Trabalho', 'Diária de teste'],
    ['17/10/2026', '', '765,44', '', '', '', 'Serviço sem número e sem documento'],
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(linhas), 'x');
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
  const soma = async () => Number((await prisma.empenho.aggregate({ where: { jurisdicionadoId: J }, _sum: { valor: true } }))._sum.valor ?? 0);

  const antes = await soma();
  const p = await previa(buf, 'teste.xlsx', J);
  assert.equal(p.erros.length, 0, JSON.stringify(p.erros));
  assert.equal(p.validas.length, 3);
  assert.equal(Math.round(p.total * 100), 400000); // 1.234,56 + 2.000 + 765,44
  const r = await gravar(buf, 'teste.xlsx', J, 'teste automático');
  try {
    assert.equal(r.inseridas, 3);
    assert.equal(Math.round((await soma()) * 100) - Math.round(antes * 100), 400000);
    const pf = await prisma.empenho.findFirst({ where: { loteId: r.loteId!, numero: 'TESTE-ERARIO-2' }, include: { credor: true } });
    assert.equal(pf!.credor.tipo, 'PF');
    assert.equal(pf!.credor.nome, null, 'nome de pessoa física não é gravado');
    const r2 = await gravar(buf, 'teste.xlsx', J, null);
    assert.equal(r2.inseridas, 0);
    assert.equal(r2.jaExistiam, 3);
  } finally {
    await desfazer(r.loteId!);
  }
  assert.equal(Math.round((await soma()) * 100), Math.round(antes * 100));
  await prisma.$disconnect();
});
