/*
 * Comparativo regional: empenhado por habitante no município analisado e nos demais municípios da mesma
 * Região Geográfica Imediata do IBGE (divisão regional de 2017), com dados do TCE-RN e população do IBGE.
 * Só os totais por município × grupo × categoria são gravados.   npm run dados:comparativo [-- 2025]
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { Prisma, PrismaClient } from '@prisma/client';
import { classificar } from '../src/lib/classificacao';
import { MUNICIPIO } from '../src/lib/municipio';

const ANO = Number(process.argv[2]) || 2025;
const DIR = path.join(process.cwd(), 'dados', 'brutos');
const prisma = new PrismaClient();
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().trim();
mkdirSync(DIR, { recursive: true });

async function baixar<T>(arq: string, url: string): Promise<T> {
  const f = path.join(DIR, arq);
  if (existsSync(f)) return JSON.parse(readFileSync(f, 'utf-8')) as T;
  const r = await fetch(url, { headers: { 'User-Agent': 'Erario/0.1 (projeto academico)' } });
  if (!r.ok) throw new Error(`${r.status} em ${url}`);
  const t = await r.text();
  if (!/^\s*[\[{]/.test(t)) throw new Error(`API indisponível (${t.slice(0, 60)}) em ${url}`); // não guarda erro no cache
  writeFileSync(f, t);
  await new Promise((ok) => setTimeout(ok, 400));
  return JSON.parse(t) as T;
}

async function main() {
  type Mun = { id: number; nome: string; 'regiao-imediata': { id: number; nome: string } };
  const ibge = await baixar<Mun[]>('ibge_municipios_rn.json', 'https://servicodados.ibge.gov.br/api/v1/localidades/estados/24/municipios');
  const proprio = ibge.find((i) => i.id === MUNICIPIO.codigoIbge);
  if (!proprio) throw new Error(`IBGE: código ${MUNICIPIO.codigoIbge} não encontrado`);
  // região de comparação: todos os municípios da mesma Região Geográfica Imediata (critério objetivo do IBGE)
  const alvo = ibge.filter((i) => i['regiao-imediata'].id === proprio['regiao-imediata'].id);
  console.log(`Região Imediata de ${proprio['regiao-imediata'].nome}: ${alvo.length} municípios`);
  await prisma.comparativoMunicipal.deleteMany({ where: { codigoIbge: { notIn: alvo.map((a) => a.id) } } });
  await prisma.municipio.deleteMany({ where: { codigoIbge: { notIn: alvo.map((a) => a.id) } } });
  const pop = await baixar<{ resultados: { series: { localidade: { id: string }; serie: Record<string, string> }[] }[] }[]>(`ibge_pop_${alvo.map((a) => a.id).join('-')}.json`, `https://servicodados.ibge.gov.br/api/v3/agregados/6579/periodos/-1/variaveis/9324?localidades=N6[${alvo.map((a) => a.id).join(',')}]`);
  const jur = await baixar<{ identificadorUnidade: number; nomeOrgao: string }[]>('jurisdicionados.json', 'https://apidadosabertos.tce.rn.gov.br/api/InformacoesBasicasApi/JurisdicionadosTCE/json');
  for (const m of alvo) {
    const serie = pop[0].resultados[0].series.find((s) => Number(s.localidade.id) === m.id)!.serie;
    const anoPop = Math.max(...Object.keys(serie).map(Number));
    const n = norm(m.nome);
    const orgaos = m.id === MUNICIPIO.codigoIbge ? jur.filter((j) => MUNICIPIO.jurisdicionados.includes(j.identificadorUnidade)) : jur.filter((j) => { const o = norm(j.nomeOrgao); return new RegExp(`\\b(DE|DO|DA) ${n}$`).test(o) && (/^PREFEITURA MUNICIPAL/.test(o) || (/^FUNDO/.test(o) && /(SAUDE|ASSISTENCIA SOCIAL)/.test(o))); });
    const soma = new Map<string, number>();
    let qtd = 0;
    // todos os municípios da região ficam cadastrados; os totais só entram se os empenhos de todos os órgãos vierem
    await prisma.municipio.upsert({ where: { codigoIbge: m.id }, update: { nome: m.nome, populacao: Number(serie[anoPop]), anoPop }, create: { codigoIbge: m.id, nome: m.nome, populacao: Number(serie[anoPop]), anoPop } });
    try {
      if (!orgaos.length) throw new Error('órgãos não encontrados na lista do TCE-RN');
      for (const o of orgaos) {
        const emp = await baixar<{ valorEmpenhado: number; justificativa: string | null }[]>(`emp_${o.identificadorUnidade}_${ANO}.json`, `https://apidadosabertos.tce.rn.gov.br/api/EmpenhosLiquidacoesPagamentosApi/Empenhos/json/${ANO}/${o.identificadorUnidade}`);
        for (const e of Array.isArray(emp) ? emp : []) {
          const c = classificar(e.justificativa ?? '');
          const k = `${c.grupo}|${c.categoria}`;
          soma.set(k, (soma.get(k) ?? 0) + e.valorEmpenhado);
          qtd++;
        }
      }
    } catch (e) {
      console.log(`${m.nome.padEnd(22)} sem dados de ${ANO}: ${(e as Error).message.slice(0, 80)}`);
      continue;
    }
    await prisma.comparativoMunicipal.deleteMany({ where: { codigoIbge: m.id, ano: ANO } });
    await prisma.comparativoMunicipal.createMany({ data: [...soma].map(([k, v]) => { const [grupo, categoria] = k.split('|'); return { codigoIbge: m.id, ano: ANO, grupo, categoria, valor: new Prisma.Decimal(v.toFixed(2)) }; }) });
    const forn = [...soma].filter(([k]) => k.startsWith('fornecedores')).reduce((s, [, v]) => s + v, 0);
    console.log(`${m.nome.padEnd(22)} pop ${serie[anoPop]} (${anoPop}) | ${orgaos.length} órgãos: ${orgaos.map((o) => o.nomeOrgao.split(' ').slice(0, 3).join(' ')).join(', ')} | ${qtd} empenhos | fornecedores R$ ${(forn / 1e6).toFixed(1)} mi = R$ ${(forn / Number(serie[anoPop])).toFixed(0)}/hab`);
  }
  await prisma.$disconnect();
}
main().catch((e) => { console.error(e); process.exit(1); });
