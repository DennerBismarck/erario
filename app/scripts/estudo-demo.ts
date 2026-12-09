import { randomBytes } from 'node:crypto';
import { Prisma, PrismaClient } from '@prisma/client';
import type { Avaliacao, Criterio } from '../src/lib/estudos';

const prisma = new PrismaClient();
const contexto = 'Demonstração acadêmica do Erário: local para atendimento itinerante';
const criterios: Criterio[] = [
  { nome: 'Custo operacional', tipo: 'par' },
  { nome: 'Acessibilidade', tipo: 'par' },
];
const alternativas = [{ nome: 'Centro comunitário' }, { nome: 'Escola municipal' }];
const avaliacoes = [
  { nome: 'Equipe de planejamento (simulada)', custo: 3, centroPorCusto: 5, centroPorAcesso: 1 / 5 },
  { nome: 'Equipe de atendimento (simulada)', custo: 1 / 2, centroPorCusto: 3, centroPorAcesso: 1 / 7 },
];

async function salvar() {
  return prisma.$transaction(async (tx) => {
    const existente = await tx.estudo.findFirst({ where: { contexto }, select: { id: true } });
    if (existente) return existente;

    return tx.estudo.create({
      data: {
        titulo: 'Demonstração AHP — Local para atendimento itinerante',
        objetivo: 'Comparar um centro comunitário e uma escola municipal para receber um serviço de atendimento itinerante. Cenário e avaliações fictícios para apresentação acadêmica.',
        contexto,
        criterios,
        alternativas,
        avaliacao: {},
        participantes: {
          create: avaliacoes.map(({ nome, custo, centroPorCusto, centroPorAcesso }) => {
            const julgamentos: Avaliacao = {
              criterios: { '0-1': custo },
              alternativas: { 0: { '0-1': centroPorCusto }, 1: { '0-1': centroPorAcesso } },
            };
            return { nome, papel: '', token: randomBytes(18).toString('base64url'), julgamentos, respondidoEm: new Date() };
          }),
        },
      },
      select: { id: true },
    });
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}

salvar()
  .then(({ id }) => console.log(`Estudo de demonstração disponível em /apoio-a-decisao/${id}`))
  .catch(() => {
    console.error('Não foi possível salvar o estudo. Confira a conexão e as migrações do banco e tente novamente.');
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
