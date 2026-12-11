/* Exporta a fatia atual do cubo em CSV (Excel em português: ";" e vírgula decimal). */
import { empenhos, filtroDe, periodo } from '@/lib/consultas';
import { rotuloFonte } from '@/lib/fontes';

const cel = (v: string) => `"${v.replace(/"/g, '""').replace(/\r?\n/g, ' ')}"`;
const fonteCsv = (fonte: string) => fonte === 'tce' ? 'TCE-RN' : fonte === 'planilha' ? 'Planilha' : rotuloFonte(fonte);

export async function GET(req: Request) {
  const sp = Object.fromEntries(new URL(req.url).searchParams);
  const per = await periodo();
  const f = { de: per.fim.slice(0, 4) + '-01', ate: per.fim, ...Object.fromEntries(Object.entries(filtroDe(sp)).filter(([, v]) => v !== undefined)) };
  const linhas = await empenhos(f, 50000);
  const cab = ['data', 'empenho', 'fonte', 'credor', 'tipo_credor', 'unidade', 'categoria', 'subfuncao', 'justificativa', 'valor'];
  const linha = (e: (typeof linhas)[number]) => [
    e.data.toISOString().slice(0, 10).split('-').reverse().join('/'), e.numero, fonteCsv(e.fonte), e.credor, e.tipo,
    e.unidade, e.categoria, e.subfuncao, e.tipo === 'PJ' ? e.justificativa : 'Omitida: credor pessoa física', Number(e.valor).toFixed(2).replace('.', ','),
  ].map((v) => cel(String(v))).join(';');
  // enviado em partes: a Vercel recusa respostas inteiras acima de 4,5 MB
  const texto = new TextEncoder();
  let i = 0;
  const corpo = new ReadableStream<Uint8Array>({
    start(envio) {
      envio.enqueue(texto.encode('\ufeff' + cab.join(';')));
    },
    pull(envio) {
      if (i >= linhas.length) return envio.close();
      envio.enqueue(texto.encode(linhas.slice(i, i + 1000).map((e) => '\r\n' + linha(e)).join('')));
      i += 1000;
    },
  });
  return new Response(corpo, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="erario-despesas-${f.de}-a-${f.ate}.csv"` } });
}
