import { Prisma, type PrismaClient } from '@prisma/client';
import { FONTES_OFICIAIS } from './fontes';

export function fonteDaBase(prisma: PrismaClient) {
  return prisma.empenho.findFirst({
    where: { fonte: { in: FONTES_OFICIAIS } },
    orderBy: { fonte: 'asc' },
    select: { fonte: true },
  });
}

export function limiteCargaAtiva() {
  return new Date(Date.now() - 30 * 60_000);
}

export async function reservarCarga(prisma: PrismaClient) {
  try {
    return await prisma.$transaction(async (tx) => {
      const limite = limiteCargaAtiva();
      const ativa = await tx.carga.findFirst({ where: { status: 'executando', inicio: { gt: limite } }, select: { id: true } });
      if (ativa) return null;
      await tx.carga.updateMany({
        where: { status: 'executando', inicio: { lte: limite } },
        data: { status: 'erro', fim: new Date(), resumo: 'A carga anterior não registrou conclusão.' },
      });
      return tx.carga.create({ data: { status: 'executando' }, select: { id: true } });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (erro) {
    if (erro instanceof Prisma.PrismaClientKnownRequestError && erro.code === 'P2034') return null;
    throw erro;
  }
}

export async function cargaDoProcesso(prisma: PrismaClient) {
  const reservado = process.env.ERARIO_CARGA_ID;
  const carga = reservado
    ? await prisma.carga.findFirst({ where: { id: Number(reservado), status: 'executando' }, select: { id: true } })
    : await reservarCarga(prisma);
  if (!carga) throw new Error(reservado ? 'A reserva da carga expirou.' : 'Já existe uma carga de dados em andamento.');
  return carga;
}
