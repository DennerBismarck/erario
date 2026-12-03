// Classificação dos empenhos pela justificativa: casos reais (texto do SIAI) e a ordem das regras.
import test from 'node:test';
import assert from 'node:assert/strict';
import { classificar } from '../src/lib/classificacao';

const casos: [string, string, string][] = [
  ['FOPAG dos servidores lotados na Secretaria Municipal de Educação', 'pessoal', 'Pessoal e encargos'],
  ['Recolhimento ao INSS - patronal da Secretaria Municipal de Infraestrutura', 'pessoal', 'Pessoal e encargos'],
  ['DEVOLUÇÃO DE SALDO RESIDUAL REMANESCENTE DA CONTA CONV. Nº 920125', 'divida_outros', 'Dívida, devoluções e repasses'],
  ['AQUISIÇÃO DE COMBUSTÍVEIS DESTINADOS AO ABASTECIMENTO DOS VEÍCULOS DA SECRETARIA', 'fornecedores', 'Combustíveis'],
  ['Serviço de Transporte Escolar referente a (08) oito dias dos lotes I e II', 'fornecedores', 'Transporte escolar'],
  ['AQUISIÇÃO DE GÊNEROS ALIMENTÍCIOS PERECÍVEIS PARA O FORNECIMENTO DE MERENDA ESCOLAR', 'fornecedores', 'Merenda e alimentação'],
  ['SERVIÇO DE GERENCIAMENTO, OPERACIONALIZAÇÃO E EXECUÇÃO DE AÇÕES E SERVIÇOS DE SAÚDE NO HOSPITAL', 'fornecedores', 'Saúde: gestão hospitalar e serviços médicos'],
  ['Viagem a Natal-RN, dia 29 de outubro de 2026, para conduzir o paciente ao Hospital', 'fornecedores', 'Diárias e deslocamentos'],
  ['Bolsa formação de Médicos Especialistas, conforme Lei Municipal', 'fornecedores', 'Bolsas e incentivos'],
  ['Tarifa de consumo de energia elétrica de imóveis ligados a Secretaria Municipal', 'fornecedores', 'Energia elétrica'],
];
for (const [texto, grupo, categoria] of casos) {
  test(`classifica: ${texto.slice(0, 50)}`, () => assert.deepEqual(classificar(texto), { grupo, categoria }));
}
test('texto sem regra cai em Outros', () => assert.deepEqual(classificar('Serviço sem palavra conhecida'), { grupo: 'fornecedores', categoria: 'Outros' }));
