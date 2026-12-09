/*
 * Carga dos dados abertos do TCE-RN (SIAI) para o banco do Erário.
 *
 *   npx tsx scripts/importar-tce.ts            # baixa (se não houver cache) e carrega
 *   npx tsx scripts/importar-tce.ts --enriquecer  # também busca razão social de CNPJs sem nome
 *
 * Cada unidade × ano é baixado uma vez e guardado em dados/brutos/ (fora do versionamento).
 * CPF nunca é guardado em claro: só mascarado e como hash.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { PrismaClient, Prisma } from '@prisma/client';
import { classificar } from '../src/lib/classificacao';
import { FONTE_PORTAL } from '../src/lib/fontes';
import { MUNICIPIO } from '../src/lib/municipio';

const API = 'https://apidadosabertos.tce.rn.gov.br/api';
const JURISDICIONADOS = MUNICIPIO.jurisdicionados; // Prefeitura, Fundo de Saúde, Fundo de Assistência Social (src/lib/municipio.ts)
const ANO_ATUAL = new Date().getFullYear();
const ANOS = Array.from({ length: ANO_ATUAL - 2024 + 1 }, (_, i) => 2024 + i);
const DIR = path.join(process.cwd(), 'dados', 'brutos');
const prisma = new PrismaClient();
const enriquecer = process.argv.includes('--enriquecer');
const atualizar = process.argv.includes('--atualizar'); // baixa de novo o ano corrente, ignorando o cache

mkdirSync(DIR, { recursive: true });

async function baixar<T>(nome: string, url: string): Promise<T> {
  const arq = path.join(DIR, nome);
  const doAnoAtual = nome.includes(`_${ANO_ATUAL}`) || nome.startsWith('contr_');
  if (existsSync(arq) && !(atualizar && doAnoAtual)) return JSON.parse(readFileSync(arq, 'utf-8')) as T;
  console.log(`  baixando ${url}`);
  const r = await fetch(url, { headers: { 'User-Agent': 'Erario/0.1 (projeto academico UFRN)' } });
  if (!r.ok) throw new Error(`${r.status} em ${url}`);
  const txt = await r.text();
  // a API responde 200 com o texto "Ocorreu um error" quando falha: isso não pode ir para o cache
  if (!/^\s*[\[{]/.test(txt)) throw new Error(`API do TCE-RN indisponível (${txt.slice(0, 60)}) em ${url}`);
  writeFileSync(arq, txt);
  await new Promise((ok) => setTimeout(ok, 400)); // gentileza com a API
  return JSON.parse(txt) as T;
}

const dinheiro = (v: unknown): number => {
  if (typeof v === 'number') return v;
  const s = String(v ?? '').replace('R$', '').trim();
  if (!s) return 0;
  return Number(s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s);
};
const dataBR = (s: string | null): Date | null => {
  if (!s) return null;
  const m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  return m ? new Date(`${m[3]}-${m[2]}-${m[1]}T00:00:00Z`) : new Date(s);
};

/** Chave e documento exibível de um credor, sem guardar CPF em claro. */
function credorDe(doc: string | null): { chave: string; tipo: string; documento: string } {
  const bruto = (doc ?? '').trim();
  // o TCE-RN já publica o CPF mascarado (ex.: xxx123456xx); guardamos só o hash e a máscara
  if (/x/i.test(bruto) && bruto.replace(/[^0-9x]/gi, '').length === 11) {
    const m = bruto.replace(/[^0-9x]/gi, '').toLowerCase();
    const h = createHash('sha256').update(`erario:${m}`).digest('hex').slice(0, 20);
    return { chave: `pf:${h}`, tipo: 'PF', documento: `***.${m.slice(3, 6)}.${m.slice(6, 9)}-**` };
  }
  const d = bruto.replace(/\D/g, '');
  if (d.length === 14) return { chave: d, tipo: 'PJ', documento: `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}` };
  if (d.length === 11) {
    const h = createHash('sha256').update(`erario:${d}`).digest('hex').slice(0, 20);
    return { chave: `pf:${h}`, tipo: 'PF', documento: `***.${d.slice(3, 6)}.${d.slice(6, 9)}-**` };
  }
  return { chave: 'sem-documento', tipo: 'ND', documento: 'Sem documento' };
}

/** Nome da unidade orçamentária deduzido das justificativas ("Secretaria Municipal de ..."). */
function inferirNome(justificativas: string[]): string | null {
  const cont = new Map<string, number>();
  for (const j of justificativas) {
    const m = j.match(/Secretaria\s+Municipal\s+(?:de|da|do|das|dos)\s+([A-Za-zÀ-ú ,]+?)(?:\s+-|\s*[.,;(]|\s+no\s|\s+para\s|\s+referente|\s+do\s+munic|$)/i);
    if (!m) continue;
    const nome = m[1].trim().replace(/\s+/g, ' ').toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase()).replace(/\b(E|De|Da|Do|Das|Dos)\b/g, (c) => c.toLowerCase());
    if (nome.length < 4 || nome.length > 60) continue;
    cont.set(nome, (cont.get(nome) ?? 0) + 1);
  }
  const top = [...cont].sort((a, b) => b[1] - a[1])[0];
  return top ? `Secretaria de ${top[0]}` : null;
}

type EmpenhoTCE = { dataEmpenho: string; numeroEmpenho: string; numeroProcessoDespesa: string | null; valorEmpenhado: number; documentoCredor: string | null; classificacaoInstitucional: string; classificacaoProgramatica: string | null; classificacaoFuncional: string; justificativa: string | null };
type BalancoTCE = { descricaoGrupoDespesa: string; descricaoElementoDespesa: string; valorDotacaoAtualizada: number; valorEmpenhoAtePeriodo: number; valorLiquidacaoAtePeriodo: number; valorPagoAtePeriodo: number };
type DispensaTCE = { numeroProcesso: string; nTermoDispensa: string; anoTermoDispensa: string; dataExpedicaoTermo: string | null; tipoObjeto: string | null; objeto: string | null; valorTotalContratado: string; cpfcnpjCredor: string | null; linkTermoDispensa: string | null };
type ContratoTCE = { cpfcnpjContratado: string | null; nomeContratado: string | null };

async function main() {
  const carga = await prisma.carga.create({ data: { status: 'executando' } });
  try {
    const portal = await prisma.empenho.findFirst({
      where: { fonte: FONTE_PORTAL, jurisdicionadoId: { in: JURISDICIONADOS }, ano: { in: ANOS } },
      select: { id: true },
    });
    if (portal) throw new Error('Este banco já contém empenhos do portal municipal nesses exercícios. Use um banco separado para a carga do TCE-RN.');
    await carregar();
    const n = await prisma.empenho.count({ where: { fonte: 'tce' } });
    const fim = await prisma.empenho.aggregate({ where: { fonte: 'tce' }, _max: { mes: true } });
    await prisma.carga.update({ where: { id: carga.id }, data: { status: 'concluida', fim: new Date(), resumo: `${n} empenhos do TCE-RN, até ${fim._max.mes}` } });
  } catch (e) {
    await prisma.carga.update({ where: { id: carga.id }, data: { status: 'erro', fim: new Date(), resumo: String((e as Error).message).slice(0, 300) } });
    throw e;
  }
}

async function carregar() {
  console.log('1. Jurisdicionados e subfunções');
  const todos = await baixar<{ identificadorUnidade: number; codigoOrgao: string; nomeOrgao: string; cnpj: string | null }[]>('jurisdicionados.json', `${API}/InformacoesBasicasApi/JurisdicionadosTCE/json`);
  for (const id of JURISDICIONADOS) {
    const j = todos.find((x) => x.identificadorUnidade === id);
    if (!j) throw new Error(`Jurisdicionado ${id} não encontrado`);
    await prisma.jurisdicionado.upsert({ where: { id }, update: { nome: j.nomeOrgao, codigo: j.codigoOrgao.trim() }, create: { id, codigo: j.codigoOrgao.trim(), nome: j.nomeOrgao, cnpj: j.cnpj, municipio: MUNICIPIO.nome } });
  }
  const ref = JSON.parse(readFileSync(path.join(process.cwd(), 'prisma', 'referencia', 'subfuncoes.json'), 'utf-8'));
  for (const s of ref.subfuncoes) {
    await prisma.subfuncao.upsert({ where: { codigo: s.codigo }, update: { nome: s.nome, funcao: s.funcao, funcaoNome: s.funcaoNome }, create: { codigo: s.codigo, nome: s.nome, funcao: s.funcao, funcaoNome: s.funcaoNome } });
  }

  await prisma.subfuncao.upsert({ where: { codigo: '000' }, update: {}, create: { codigo: '000', nome: 'Não informada', funcao: '00', funcaoNome: 'Não informada' } });

  console.log('2. Empenhos (Anexo 14)');
  const credores = new Map<string, number>();
  const credorId = async (doc: string | null) => {
    const c = credorDe(doc);
    if (credores.has(c.chave)) return credores.get(c.chave)!;
    const r = await prisma.credor.upsert({ where: { chave: c.chave }, update: {}, create: c });
    credores.set(c.chave, r.id);
    return r.id;
  };
  const resumo: Record<string, number> = {};
  for (const jid of JURISDICIONADOS) {
    const brutos: EmpenhoTCE[] = [];
    for (const ano of ANOS) brutos.push(...(await baixar<EmpenhoTCE[]>(`emp_${jid}_${ano}.json`, `${API}/EmpenhosLiquidacoesPagamentosApi/Empenhos/json/${ano}/${jid}`)));
    // unidades orçamentárias com nome inferido
    const porUo = new Map<string, string[]>();
    brutos.forEach((e) => (porUo.get(e.classificacaoInstitucional) ?? porUo.set(e.classificacaoInstitucional, []).get(e.classificacaoInstitucional)!).push(e.justificativa ?? ''));
    const uoId = new Map<string, number>();
    for (const [codigo, js] of porUo) {
      const nome = inferirNome(js) ?? `Unidade ${codigo}`;
      const r = await prisma.unidadeOrcamentaria.upsert({ where: { jurisdicionadoId_codigo: { jurisdicionadoId: jid, codigo } }, update: { nome }, create: { jurisdicionadoId: jid, codigo, nome } });
      uoId.set(codigo, r.id);
    }
    await prisma.empenho.deleteMany({ where: { jurisdicionadoId: jid, fonte: 'tce' } }); // planilhas importadas são preservadas
    const linhas: Prisma.EmpenhoCreateManyInput[] = [];
    const vistos = new Set<string>();
    for (const e of brutos) {
      const k = `${e.numeroEmpenho}|${e.dataEmpenho}`;
      if (vistos.has(k)) continue;
      vistos.add(k);
      const c = classificar(e.justificativa ?? '');
      resumo[c.grupo] = (resumo[c.grupo] ?? 0) + e.valorEmpenhado;
      resumo[`cat:${c.categoria}`] = (resumo[`cat:${c.categoria}`] ?? 0) + (c.grupo === 'fornecedores' ? e.valorEmpenhado : 0);
      linhas.push({
        jurisdicionadoId: jid, numero: e.numeroEmpenho, data: new Date(`${e.dataEmpenho}T00:00:00Z`), ano: Number(e.dataEmpenho.slice(0, 4)), mes: e.dataEmpenho.slice(0, 7),
        valor: new Prisma.Decimal(e.valorEmpenhado), processo: e.numeroProcessoDespesa, justificativa: (e.justificativa ?? '').trim(), programatica: e.classificacaoProgramatica,
        grupo: c.grupo, categoria: c.categoria, unidadeId: uoId.get(e.classificacaoInstitucional)!, subfuncaoCodigo: e.classificacaoFuncional, credorId: await credorId(e.documentoCredor),
      });
    }
    for (let i = 0; i < linhas.length; i += 2000) await prisma.empenho.createMany({ data: linhas.slice(i, i + 2000) });
    console.log(`  ${jid}: ${linhas.length} empenhos, ${porUo.size} unidades orçamentárias`);
  }

  console.log('3. Balanço orçamentário (Anexo 01)');
  for (const jid of JURISDICIONADOS) {
    await prisma.dotacao.deleteMany({ where: { jurisdicionadoId: jid } });
    for (const ano of ANOS) {
      for (let bim = 6; bim >= 1; bim--) {
        let bal: BalancoTCE[] = [];
        try { bal = await baixar<BalancoTCE[]>(`bal_${jid}_${ano}_${bim}.json`, `${API}/BalancoOrcamentarioApi/Despesa/json/${ano}/${bim}/${jid}`); } catch { bal = []; }
        if (!Array.isArray(bal) || bal.length === 0) continue;
        await prisma.dotacao.createMany({ data: bal.map((b) => ({ jurisdicionadoId: jid, ano, bimestre: bim, grupo: b.descricaoGrupoDespesa, elemento: b.descricaoElementoDespesa, dotacaoAtualizada: new Prisma.Decimal(dinheiro(b.valorDotacaoAtualizada)), empenhadoAte: new Prisma.Decimal(dinheiro(b.valorEmpenhoAtePeriodo)), liquidadoAte: new Prisma.Decimal(dinheiro(b.valorLiquidacaoAtePeriodo)), pagoAte: new Prisma.Decimal(dinheiro(b.valorPagoAtePeriodo)) })) });
        console.log(`  ${jid}/${ano}: bimestre ${bim}`);
        break; // só o último bimestre disponível de cada ano
      }
    }
  }

  console.log('4. Dispensas (Anexo 38) e nomes de credores (Anexo 13)');
  const nomes = new Map<string, string>();
  for (const jid of JURISDICIONADOS) {
    await prisma.dispensa.deleteMany({ where: { jurisdicionadoId: jid } });
    for (const ano of ANOS) {
      const ds = await baixar<DispensaTCE[]>(`disp_${jid}_${ano}.json`, `${API}/ProcedimentosLicitatoriosApi/DispensaDeLicitacao/json/${jid}/${ano}-01-01/${ano}-12-31`);
      const vistos = new Set<string>();
      for (const d of Array.isArray(ds) ? ds : []) {
        const k = `${d.numeroProcesso}|${d.nTermoDispensa}|${d.anoTermoDispensa}`;
        if (vistos.has(k)) continue;
        vistos.add(k);
        await prisma.dispensa.create({ data: { jurisdicionadoId: jid, processo: d.numeroProcesso, termo: d.nTermoDispensa, ano: Number(d.anoTermoDispensa) || ano, data: dataBR(d.dataExpedicaoTermo), tipoObjeto: d.tipoObjeto ?? 'Não informado', objeto: (d.objeto ?? '').trim(), valor: new Prisma.Decimal(dinheiro(d.valorTotalContratado)), link: d.linkTermoDispensa, credorId: d.cpfcnpjCredor ? await credorId(d.cpfcnpjCredor) : null } });
      }
    }
    const cs = await baixar<ContratoTCE[]>(`contr_${jid}.json`, `${API}/ContratosApi/Contratos/json/${jid}/false`);
    for (const c of Array.isArray(cs) ? cs : []) {
      const d = (c.cpfcnpjContratado ?? '').replace(/\D/g, '');
      if (d.length === 14 && c.nomeContratado) nomes.set(d, c.nomeContratado.trim());
    }
  }
  for (const [cnpj, nome] of nomes) await prisma.credor.updateMany({ where: { chave: cnpj }, data: { nome, nomeFonte: 'Contratos (TCE-RN)' } });
  console.log(`  ${nomes.size} razões sociais vindas dos contratos`);

  if (enriquecer) {
    console.log('5. Razão social de CNPJs sem nome (consulta pública de CNPJ, com cache)');
    const sem = await prisma.credor.findMany({ where: { tipo: 'PJ', nome: null } });
    const dirC = path.join(DIR, 'cnpj');
    mkdirSync(dirC, { recursive: true });
    let ok = 0;
    for (const c of sem) {
      const arq = path.join(dirC, `${c.chave}.json`);
      let dado: { razao_social?: string; nome_fantasia?: string } | null = null;
      if (existsSync(arq)) dado = JSON.parse(readFileSync(arq, 'utf-8'));
      else {
        try {
          const r = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${c.chave}`, { headers: { 'User-Agent': 'Erario/0.1 (projeto academico)' } });
          if (r.ok) { dado = await r.json(); writeFileSync(arq, JSON.stringify(dado)); }
          else if (r.status === 404) writeFileSync(arq, '{}');
        } catch { /* sem rede: segue sem nome */ }
        await new Promise((ok2) => setTimeout(ok2, 350));
      }
      if (dado?.razao_social) { await prisma.credor.update({ where: { id: c.id }, data: { nome: dado.razao_social, nomeFonte: 'Consulta pública de CNPJ' } }); ok++; }
    }
    console.log(`  ${ok} de ${sem.length} CNPJs com razão social`);
  }

  const tot = Object.entries(resumo).filter(([k]) => !k.startsWith('cat:')).map(([k, v]) => `${k} R$ ${(v / 1e6).toFixed(1)} mi`).join(' | ');
  const forn = Object.entries(resumo).filter(([k]) => k.startsWith('cat:')).sort((a, b) => b[1] - a[1]);
  const fornTot = forn.reduce((s, [, v]) => s + v, 0);
  console.log(`\nResumo: ${tot}`);
  console.log(`Fornecedores sem categoria ("Outros"): ${(((forn.find(([k]) => k === 'cat:Outros')?.[1] ?? 0) / fornTot) * 100).toFixed(1)}% do valor`);
  forn.slice(0, 20).forEach(([k, v]) => console.log(`  ${k.slice(4).padEnd(34)} R$ ${(v / 1e6).toFixed(2)} mi`));
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
