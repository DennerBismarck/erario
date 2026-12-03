/*
 * Liquidado e pago dos maiores empenhos de fornecedores (a API do TCE-RN só responde empenho por empenho).
 *   npm run dados:pagamentos            # 150 maiores de 2025 em diante
 *   npm run dados:pagamentos -- 300     # outra quantidade
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { Prisma, PrismaClient } from '@prisma/client';

const API = 'https://apidadosabertos.tce.rn.gov.br/api/EmpenhosLiquidacoesPagamentosApi';
const DIR = path.join(process.cwd(), 'dados', 'brutos', 'pagamentos');
const prisma = new PrismaClient();
const N = Number(process.argv[2]) || 150;
mkdirSync(DIR, { recursive: true });

async function json<T>(arq: string, url: string): Promise<T> {
  const f = path.join(DIR, arq);
  if (existsSync(f)) return JSON.parse(readFileSync(f, 'utf-8')) as T;
  const r = await fetch(url, { headers: { 'User-Agent': 'Erario/0.1 (projeto academico)' } });
  const t = await r.text();
  // a API responde 200 com "Ocorreu um error" quando falha: não guarda, para não registrar "nada pago" por engano
  if (!r.ok || !/^\s*[\[{]/.test(t)) throw new Error(`API do TCE-RN indisponível (${r.status} ${t.slice(0, 40)})`);
  writeFileSync(f, t);
  await new Promise((ok) => setTimeout(ok, 300));
  return JSON.parse(t) as T;
}

async function main() {
  const alvos = await prisma.$queryRaw<{ id: number; j: number; ci: string; data: string; numero: string }[]>`
    SELECT e.id, e."jurisdicionadoId" AS j, u.codigo AS ci, to_char(e.data, 'YYYY-MM-DD') AS data, e.numero
    FROM "Empenho" e JOIN "UnidadeOrcamentaria" u ON u.id = e."unidadeId" JOIN "Credor" c ON c.id = e."credorId"
    WHERE e.grupo = 'fornecedores' AND c.tipo = 'PJ' AND e.fonte = 'tce' AND e.ano >= 2025
    ORDER BY e.valor DESC LIMIT ${N}`;
  let feitos = 0, falhas = 0;
  for (const a of alvos) {
   try {
    const liqs = await json<{ numeroLiquidacao: string; dataLiquidacao: string; valorLiquidado: number }[]>(`liq_${a.j}_${a.numero}_${a.data}.json`, `${API}/Liquidacoes/json/${a.ci}/${a.data}/${a.numero}/${a.j}`);
    let liq = 0, pago = 0;
    for (const l of Array.isArray(liqs) ? liqs : []) {
      liq += Number(l.valorLiquidado) || 0;
      const dl = String(l.dataLiquidacao).slice(0, 10);
      const pags = await json<{ valorPago: number }[]>(`pag_${a.j}_${a.numero}_${l.numeroLiquidacao}.json`, `${API}/Pagamentos/json/${a.ci}/${a.data}/${a.numero}/${dl}/${l.numeroLiquidacao}/${a.j}`);
      for (const p of Array.isArray(pags) ? pags : []) pago += Number(p.valorPago) || 0;
    }
    await prisma.empenho.update({ where: { id: a.id }, data: { valorLiquidado: new Prisma.Decimal(liq.toFixed(2)), valorPago: new Prisma.Decimal(pago.toFixed(2)), pagamentoEm: new Date() } });
    if (++feitos % 25 === 0) console.log(`${feitos} de ${alvos.length}`);
   } catch (e) { falhas++; if (falhas <= 3) console.log(`  empenho ${a.numero}: ${(e as Error).message}`); }
  }
  console.log(`concluído: ${feitos} empenhos com liquidado e pago${falhas ? `, ${falhas} sem resposta da API (rode de novo depois)` : ''}`);
  await prisma.$disconnect();
}
main();
