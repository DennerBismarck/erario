'use server';

import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { revalidatePath } from 'next/cache';
import { limparCacheAlertas } from '@/lib/alertas';
import { exigirPerfil } from '@/lib/auth';
import { fonteDaBase, reservarCarga } from '@/lib/carga';
import { executarCargaPortal } from '@/lib/carga-portal';
import { prisma } from '@/lib/db';

export async function atualizarDadosOficiais() {
  await exigirPerfil(['gestor']);
  const fonte = await fonteDaBase(prisma);
  // a carga do TCE-RN guarda arquivos em disco, o que a Vercel não permite
  if (fonte?.fonte === 'tce' && process.env.VERCEL) return { mensagem: 'Esta base só pode ser atualizada no computador da equipe.' };
  const carga = await reservarCarga(prisma);
  if (!carga) return { mensagem: 'Já existe uma carga em andamento.' };

  try {
    if (fonte?.fonte === 'tce') {
      await promisify(execFile)(process.execPath, ['--import', 'tsx', 'scripts/importar-tce.ts', '--atualizar'], {
        cwd: process.cwd(),
        env: { ...process.env, ERARIO_CARGA_ID: String(carga.id) },
        timeout: 20 * 60_000,
      });
    } else {
      await executarCargaPortal(carga.id);
    }
  } catch {
    await prisma.carga.updateMany({
      where: { id: carga.id, status: 'executando' },
      data: { status: 'erro', fim: new Date(), resumo: 'O processo de carga foi interrompido.' },
    });
  }
  // este processo ainda guarda os alertas e as telas da base antiga
  limparCacheAlertas();
  revalidatePath('/', 'layout');
  const resultado = await prisma.carga.findUnique({ where: { id: carga.id }, select: { status: true } });
  return { mensagem: resultado?.status === 'concluida' ? 'A carga foi concluída.' : 'A carga não pôde ser concluída. Confira o status abaixo.' };
}
