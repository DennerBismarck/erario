'use server';

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { revalidatePath } from 'next/cache';
import { limparCacheAlertas } from '@/lib/alertas';
import { exigirPerfil } from '@/lib/auth';
import { fonteDaBase, reservarCarga } from '@/lib/carga';
import { prisma } from '@/lib/db';

export async function atualizarDadosOficiais() {
  await exigirPerfil(['gestor']);
  const fonte = await fonteDaBase(prisma);
  const carga = await reservarCarga(prisma);
  if (!carga) return { mensagem: 'Já existe uma carga em andamento.' };

  try {
    const argumentos = fonte?.fonte === 'tce'
      ? ['scripts/importar-tce.ts', '--atualizar']
      : ['scripts/importar-caico.ts'];
    await promisify(execFile)(process.execPath, ['--import', 'tsx', ...argumentos], {
      cwd: process.cwd(),
      env: { ...process.env, ERARIO_CARGA_ID: String(carga.id) },
      timeout: 20 * 60_000,
    });
  } catch {
    await prisma.carga.updateMany({
      where: { id: carga.id, status: 'executando' },
      data: { status: 'erro', fim: new Date(), resumo: 'O processo de carga foi interrompido.' },
    });
  }
  // a carga roda em outro processo: este ainda guarda os alertas e as telas da base antiga
  limparCacheAlertas();
  revalidatePath('/', 'layout');
  const resultado = await prisma.carga.findUnique({ where: { id: carga.id }, select: { status: true } });
  return { mensagem: resultado?.status === 'concluida' ? 'A carga foi concluída.' : 'A carga não pôde ser concluída. Confira o status abaixo.' };
}
