import { modelo } from '@/lib/importacao';

export async function GET(req: Request) {
  const formato = new URL(req.url).searchParams.get('formato') === 'csv' ? 'csv' : 'xlsx';
  const corpo = modelo(formato);
  return new Response(new Uint8Array(corpo), {
    headers: {
      'Content-Type': formato === 'csv' ? 'text/csv; charset=utf-8' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="erario-modelo-empenhos.${formato}"`,
    },
  });
}
