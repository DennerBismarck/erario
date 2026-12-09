'use server';
import { revalidatePath } from 'next/cache';
import { limparCacheAlertas } from '@/lib/alertas';
import { exigirPerfil } from '@/lib/auth';
import { FONTE_PORTAL } from '@/lib/fontes';
import { desfazer, gravar, previa } from '@/lib/importacao';

async function lerForm(form: FormData) {
  await exigirPerfil(['gestor']);
  const arq = form.get('arquivo');
  if (!(arq instanceof File) || arq.size === 0) throw new Error('Escolha um arquivo .xlsx, .xls ou .csv.');
  if (!/\.(xlsx|xls|csv|txt)$/i.test(arq.name)) throw new Error('Formato não aceito. Use .xlsx, .xls ou .csv.');
  const j = Number(form.get('orgao'));
  if (!j) throw new Error('Escolha o órgão.');
  return { buf: Buffer.from(await arq.arrayBuffer()), nome: arq.name, j };
}

export type RespostaPrevia = { ok: true; arquivo: string; colunas: Record<string, string>; validas: number; total: number; jaExistem: number; erros: { linha: number; msg: string }[]; amostra: { linha: number; data: string; numero: string; valor: number; credor: string; justificativa: string }[] } | { ok: false; erro: string };

export async function conferirArquivo(form: FormData): Promise<RespostaPrevia> {
  try {
    const { buf, nome, j } = await lerForm(form);
    const p = await previa(buf, nome, j);
    return {
      ok: true, arquivo: p.arquivo, colunas: p.colunas as Record<string, string>, validas: p.validas.length, total: p.total, jaExistem: p.jaExistem, erros: p.erros.slice(0, 30),
      amostra: p.validas.slice(0, 5).map((v) => ({ linha: v.linha, data: v.data, numero: v.numero, valor: v.valor, credor: v.credor.tipo === 'PJ' ? v.nomeCredor ?? v.credor.documento : v.credor.documento, justificativa: v.credor.tipo === 'PJ' ? v.justificativa.slice(0, 100) : 'Omitida: credor pessoa física' })),
    };
  } catch (e) {
    return { ok: false, erro: (e as Error).message };
  }
}

export async function importarArquivo(form: FormData): Promise<{ ok: boolean; msg: string }> {
  try {
    const { buf, nome, j } = await lerForm(form);
    const obs = String(form.get('observacao') ?? '').slice(0, 300) || null;
    const r = await gravar(buf, nome, j, obs);
    limparCacheAlertas();
    revalidatePath('/', 'layout');
    return { ok: true, msg: r.inseridas ? `${r.inseridas} empenhos importados no lote ${r.loteId}.${r.jaExistiam ? ` ${r.jaExistiam} já existiam e foram ignorados.` : ''}` : `Nenhuma linha nova: ${r.jaExistiam} já existiam.` };
  } catch (e) {
    return { ok: false, msg: (e as Error).message };
  }
}

/** Dispara a atualização do ano corrente em segundo plano (mesmo script do agendamento diário). */
export async function atualizarDados() {
  await exigirPerfil(['gestor']);
  const { prisma } = await import('@/lib/db');
  if (await prisma.carga.findFirst({ where: { status: 'executando', inicio: { gt: new Date(Date.now() - 30 * 60e3) } } })) return;
  const { spawn } = await import('node:child_process');
  const usaPortal = await prisma.empenho.findFirst({ where: { fonte: FONTE_PORTAL }, select: { id: true } });
  const comando = usaPortal ? 'dados:caico' : 'dados:atualizar';
  spawn('npm', ['run', comando], { cwd: process.cwd(), detached: true, stdio: 'ignore' }).unref();
  revalidatePath('/importar');
}

export async function desfazerLote(form: FormData) {
  await exigirPerfil(['gestor']);
  await desfazer(Number(form.get('lote')));
  limparCacheAlertas();
  revalidatePath('/', 'layout');
}
