/* Cria os estudos de exemplo (fictícios e rotulados): transporte escolar e o exemplo da aula. */
import { randomBytes } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import ES from '../src/lib/motores/estudos';

const prisma = new PrismaClient();
const token = () => randomBytes(12).toString('base64url');

async function main() {
  await prisma.estudo.deleteMany({ where: { ficticio: true } });
  const t = ES.CENARIOS.transporte;
  await prisma.estudo.create({ data: {
    titulo: t.titulo, objetivo: t.objetivo, ficticio: true,
    contexto: 'Exemplo fictício para demonstrar o método: custos, prazos e participantes são inventados.',
    criterios: t.criterios, alternativas: t.alternativas, avaliacao: t.avaliacaoAlternativas,
    participantes: { create: t.decisores.map((d: { papel: string; julgamentos: object }) => ({ nome: d.papel, papel: d.papel, token: token(), julgamentos: d.julgamentos, respondidoEm: new Date() })) },
  } });
  const a = ES.CENARIOS.aula;
  await prisma.estudo.create({ data: {
    titulo: a.titulo, objetivo: a.objetivo, ficticio: true,
    contexto: 'Exemplo resolvido nos slides da Semana 09 (Prof. Flavius Gorgônio), usado para validar o cálculo.',
    criterios: a.criterios, alternativas: a.alternativas, avaliacao: a.avaliacaoAlternativas,
    participantes: { create: a.decisores.map((d: { nome: string; papel: string; julgamentos: object }) => ({ nome: d.nome, papel: d.papel, token: token(), julgamentos: d.julgamentos, respondidoEm: new Date() })) },
  } });
  const dem = (nome: string, c0: number, c1: number, c2: number, c3: number) => ({ nome, nota: '', c0, c1, c2, c3 });
  await prisma.estudo.create({ data: {
    titulo: 'Plano de contratações de 2027', objetivo: 'Priorizar as demandas do plano de contratações anual dentro do orçamento', ficticio: true, tipo: 'priorizacao', orcamento: 2500000, campoCusto: 'c0',
    contexto: 'Exemplo fictício de priorização: demandas, custos e participantes são inventados.',
    criterios: [
      { nome: 'Custo', descricao: 'Valor estimado da contratação', tipo: 'dado', campo: 'c0', menorEhMelhor: true, unidade: 'R$' },
      { nome: 'Urgência', descricao: 'Necessidade imediata, de 1 a 5', tipo: 'dado', campo: 'c1', menorEhMelhor: false, unidade: 'nota de 1 a 5' },
      { nome: 'Pessoas atendidas', descricao: 'População beneficiada', tipo: 'dado', campo: 'c2', menorEhMelhor: false, unidade: 'pessoas' },
      { nome: 'Risco se adiar', descricao: 'Dano se a demanda esperar um ano, de 1 a 5', tipo: 'dado', campo: 'c3', menorEhMelhor: false, unidade: 'nota de 1 a 5' },
    ],
    alternativas: [dem('Reforma de 3 escolas rurais', 900000, 4, 1200, 4), dem('Ambulância para o distrito', 380000, 5, 6000, 5), dem('Iluminação LED na avenida principal', 650000, 2, 15000, 2), dem('Sistema de gestão da saúde', 240000, 3, 30000, 3), dem('Pavimentação de 2 km de vias', 1400000, 3, 4000, 3), dem('Reforma do mercado público', 520000, 2, 8000, 2), dem('Equipamentos para o CRAS', 120000, 4, 2500, 3), dem('Drenagem em área de alagamento', 760000, 5, 3000, 5)],
    avaliacao: {},
    participantes: { create: [
      { nome: 'Secretário de Finanças', papel: 'Secretário de Finanças', token: token(), respondidoEm: new Date(), julgamentos: { '0-1': 3, '0-2': 3, '0-3': 2, '1-2': 1, '1-3': 1 / 2, '2-3': 1 / 2 } },
      { nome: 'Secretária de Saúde', papel: 'Secretária de Saúde', token: token(), respondidoEm: new Date(), julgamentos: { '0-1': 1 / 3, '0-2': 1 / 2, '0-3': 1 / 4, '1-2': 2, '1-3': 1, '2-3': 1 / 2 } },
    ] },
  } });
  console.log('estudos de exemplo criados:', await prisma.estudo.count());
}
main().finally(() => prisma.$disconnect());
