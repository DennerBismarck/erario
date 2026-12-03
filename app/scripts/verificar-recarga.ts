// Verificação manual: planilha e conferências sobrevivem à recarga do TCE. Uso: fase=antes | depois
import * as XLSX from 'xlsx';
import { prisma } from '../src/lib/db';
import { gravar, desfazer } from '../src/lib/importacao';
import { listarAlertas } from '../src/lib/alertas';
import { MUNICIPIO } from '../src/lib/municipio';

async function main() {
  const fase = process.argv[2];
  if (fase === 'antes') {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['data', 'numero', 'valor', 'justificativa'], ['10/10/2026', 'RECARGA-1', '1.000,00', 'Teste de recarga']]), 'x');
    const r = await gravar(XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer, 'recarga.xlsx', MUNICIPIO.prefeitura, 'teste de recarga');
    const { alertas } = await listarAlertas({ todos: true });
    await prisma.alertaConferencia.upsert({ where: { chave: alertas[1].chave }, update: { status: 'verificado' }, create: { chave: alertas[1].chave, status: 'verificado', nota: 'teste de recarga' } });
    console.log('lote', r.loteId, 'alerta marcado', alertas[1].chave);
  } else {
    const lote = await prisma.loteImportacao.findFirst({ where: { observacao: 'teste de recarga' }, include: { _count: { select: { empenhos: true } } } });
    const conf = await prisma.alertaConferencia.findFirst({ where: { nota: 'teste de recarga' } });
    const { alertas } = await listarAlertas({ todos: true });
    const casa = alertas.find((a) => a.chave === conf?.chave);
    console.log('linhas da planilha após recarga:', lote?._count.empenhos, '| conferência ainda casa com alerta:', !!casa, casa?.status);
    if (lote) await desfazer(lote.id);
    if (conf) await prisma.alertaConferencia.delete({ where: { chave: conf.chave } });
  }
  await prisma.$disconnect();
}
main();
