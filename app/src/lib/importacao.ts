/*
 * Importação de empenhos por planilha (XLSX, XLS ou CSV): dados que a Prefeitura tem e o portal não.
 * Regras: prévia com erros por linha, gravação tudo-ou-nada, desfazer por lote, arquivo nunca guardado.
 * CPF é mascarado e vira hash antes de gravar; linha sem CNPJ válido segue a regra de pessoa física.
 */
import { createHash } from 'node:crypto';
import * as XLSX from 'xlsx';
import { Prisma } from '@prisma/client';
import { classificar, CATEGORIAS } from './classificacao';
import { prisma } from './db';

export const LIMITE_BYTES = 5 * 1024 * 1024;
export const LIMITE_LINHAS = 20000;

const CAMPOS = {
  data: ['data', 'data empenho', 'data do empenho', 'dt empenho', 'dt'],
  valor: ['valor', 'valor empenhado', 'valor do empenho', 'montante', 'vl'],
  numero: ['numero', 'numero empenho', 'numero do empenho', 'empenho', 'n empenho', 'no empenho', 'nº empenho'],
  documento: ['cnpj', 'cpf', 'cpf cnpj', 'cnpj cpf', 'documento', 'documento credor', 'documento do credor'],
  credor: ['credor', 'fornecedor', 'nome', 'razao social', 'nome do credor', 'nome credor'],
  unidade: ['unidade', 'secretaria', 'unidade orcamentaria', 'orgao', 'setor'],
  justificativa: ['justificativa', 'descricao', 'historico', 'objeto', 'finalidade'],
  categoria: ['categoria'],
  subfuncao: ['subfuncao', 'codigo subfuncao', 'cod subfuncao'],
  processo: ['processo', 'numero processo', 'numero do processo'],
} as const;
type Campo = keyof typeof CAMPOS;

const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');
const chaveCab = (s: unknown) => semAcento(String(s ?? '')).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** Lê a primeira aba (ou o CSV) e devolve as linhas brutas, sem fórmulas. */
export function lerArquivo(buf: Buffer, nome: string): unknown[][] {
  if (buf.length > LIMITE_BYTES) throw new Error('Arquivo maior que 5 MB.');
  let wb: XLSX.WorkBook;
  if (/\.(csv|txt)$/i.test(nome)) {
    let texto: string;
    try { texto = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch { texto = new TextDecoder('windows-1252').decode(buf); }
    texto = texto.replace(/^﻿/, '');
    const primeira = texto.split(/\r?\n/, 1)[0] ?? '';
    const FS = (primeira.match(/;/g)?.length ?? 0) >= (primeira.match(/,/g)?.length ?? 0) ? ';' : ',';
    wb = XLSX.read(texto, { type: 'string', FS, raw: true });
  } else {
    wb = XLSX.read(buf, { type: 'buffer', cellFormula: false, cellDates: false, cellHTML: false });
  }
  const ws = wb.Sheets[wb.SheetNames[0]];
  if (!ws) throw new Error('A planilha está vazia.');
  return XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, raw: true, defval: '', blankrows: false });
}

function mapear(cab: unknown[]): Partial<Record<Campo, number>> {
  const m: Partial<Record<Campo, number>> = {};
  cab.forEach((c, i) => {
    const k = chaveCab(c);
    for (const [campo, sin] of Object.entries(CAMPOS) as [Campo, readonly string[]][]) if (m[campo] === undefined && sin.includes(k)) m[campo] = i;
  });
  // "cpf" e "cnpj" juntos: uma coluna "cpf cnpj" já cobre; se vierem duas, a primeira vence
  return m;
}

export function parseValor(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  let s = String(v ?? '').trim();
  if (!s) return null;
  const negativo = /^\(.*\)$/.test(s) || s.startsWith('-');
  s = s.replace(/[R$\s()-]/g, '');
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  const n = Number(s);
  return Number.isFinite(n) ? (negativo ? -n : n) : null;
}

/** Data como AAAA-MM-DD; aceita serial do Excel (sem fuso), dd/mm/aaaa e aaaa-mm-dd. */
export function parseData(v: unknown): string | null {
  if (typeof v === 'number' && v > 20000 && v < 80000) {
    const d = new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 864e5);
    return d.toISOString().slice(0, 10);
  }
  const s = String(v ?? '').trim();
  let m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/);
  if (m) return valida(`${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`);
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return valida(`${m[1]}-${m[2]}-${m[3]}`);
  return null;
}
const valida = (iso: string) => { const d = new Date(`${iso}T00:00:00Z`); return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso ? iso : null; };

const dvCnpj = (c: string) => {
  if (!/^\d{14}$/.test(c) || /^(\d)\1+$/.test(c)) return false;
  const calc = (n: number) => { const p = n === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]; const s = p.reduce((a, w, i) => a + w * Number(c[i]), 0) % 11; return s < 2 ? 0 : 11 - s; };
  return calc(12) === Number(c[12]) && calc(13) === Number(c[13]);
};
const dvCpf = (c: string) => {
  if (!/^\d{11}$/.test(c) || /^(\d)\1+$/.test(c)) return false;
  const calc = (n: number) => { let s = 0; for (let i = 0; i < n; i++) s += Number(c[i]) * (n + 1 - i); const r = (s * 10) % 11; return r === 10 ? 0 : r; };
  return calc(9) === Number(c[9]) && calc(10) === Number(c[10]);
};

/** Credor sem CPF em claro: CNPJ válido vira chave; CPF vira máscara + hash; resto é "sem documento". */
export function credorDaPlanilha(doc: unknown): { chave: string; tipo: 'PJ' | 'PF' | 'ND'; documento: string } {
  let d = typeof doc === 'number' ? String(Math.round(doc)) : String(doc ?? '').replace(/\D/g, '');
  if (d.length >= 12 && d.length <= 14 && dvCnpj(d.padStart(14, '0'))) d = d.padStart(14, '0');
  else if (d.length >= 9 && d.length <= 11 && dvCpf(d.padStart(11, '0'))) d = d.padStart(11, '0');
  if (d.length === 14 && dvCnpj(d)) return { chave: d, tipo: 'PJ', documento: `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}` };
  if (d.length === 11 && dvCpf(d)) {
    const mascara = `xxx${d.slice(3, 9)}xx`; // mesma máscara que o TCE-RN publica: o mesmo CPF cai no mesmo credor
    const h = createHash('sha256').update(`erario:${mascara}`).digest('hex').slice(0, 20);
    return { chave: `pf:${h}`, tipo: 'PF', documento: `***.${d.slice(3, 6)}.${d.slice(6, 9)}-**` };
  }
  return { chave: 'sem-documento', tipo: 'ND', documento: 'Sem documento' };
}

export type LinhaOk = { linha: number; data: string; valor: number; numero: string; credor: ReturnType<typeof credorDaPlanilha>; nomeCredor: string | null; unidade: string; justificativa: string; categoria: string | null; subfuncao: string | null; processo: string | null };
export type Previa = { arquivo: string; colunas: Partial<Record<Campo, string>>; validas: LinhaOk[]; erros: { linha: number; msg: string }[]; jaExistem: number; total: number };

/** Prévia: lê, valida linha a linha e conta o que já existe no banco. Não grava nada. */
export async function previa(buf: Buffer, nome: string, jurisdicionadoId: number): Promise<Previa> {
  const linhas = lerArquivo(buf, nome);
  const iCab = linhas.findIndex((l) => l.some((c) => String(c).trim()));
  if (iCab < 0) throw new Error('A planilha está vazia.');
  const cab = linhas[iCab];
  const m = mapear(cab);
  const faltam = (['data', 'valor'] as Campo[]).filter((c) => m[c] === undefined);
  if (faltam.length) throw new Error(`Faltam as colunas obrigatórias: ${faltam.join(', ')}. Use a planilha-modelo.`);
  const corpo = linhas.slice(iCab + 1);
  if (corpo.length > LIMITE_LINHAS) throw new Error(`A planilha tem mais de ${LIMITE_LINHAS.toLocaleString('pt-BR')} linhas.`);
  const col = (l: unknown[], c: Campo) => (m[c] === undefined ? '' : l[m[c]!]);
  const txt = (v: unknown) => String(v ?? '').trim();
  const validas: LinhaOk[] = [];
  const erros: { linha: number; msg: string }[] = [];
  const vistas = new Set<string>();
  corpo.forEach((l, i) => {
    const n = iCab + i + 2; // número da linha como o usuário vê no Excel
    const data = parseData(col(l, 'data'));
    const valor = parseValor(col(l, 'valor'));
    const prob: string[] = [];
    if (!data) prob.push('data inválida');
    if (valor === null || valor === 0) prob.push('valor inválido');
    if (prob.length) { erros.push({ linha: n, msg: prob.join(', ') }); return; }
    const justificativa = txt(col(l, 'justificativa')).slice(0, 2000);
    const credor = credorDaPlanilha(col(l, 'documento'));
    // sem número na planilha: número determinístico, para o mesmo arquivo não entrar duas vezes
    const numero = txt(col(l, 'numero')) || `PLAN-${createHash('sha1').update(`${data}|${valor}|${credor.chave}|${justificativa}`).digest('hex').slice(0, 10)}`;
    const k = `${numero}|${data}`;
    if (vistas.has(k)) { erros.push({ linha: n, msg: `empenho ${numero} repetido no próprio arquivo` }); return; }
    vistas.add(k);
    validas.push({ linha: n, data: data!, valor: valor!, numero, credor, nomeCredor: credor.tipo === 'PJ' ? txt(col(l, 'credor')) || null : null, unidade: txt(col(l, 'unidade')), justificativa, categoria: txt(col(l, 'categoria')) || null, subfuncao: txt(col(l, 'subfuncao')).replace(/\D/g, '').padStart(3, '0').slice(-3) || null, processo: txt(col(l, 'processo')) || null });
  });
  const existentes = validas.length
    ? await prisma.empenho.findMany({ where: { jurisdicionadoId, OR: validas.map((v) => ({ numero: v.numero, data: new Date(`${v.data}T00:00:00Z`) })) }, select: { numero: true, data: true } })
    : [];
  const ja = new Set(existentes.map((e) => `${e.numero}|${e.data.toISOString().slice(0, 10)}`));
  const novas = validas.filter((v) => !ja.has(`${v.numero}|${v.data}`));
  const colunas = Object.fromEntries(Object.entries(m).map(([c, i]) => [c, String(cab[i!])])) as Partial<Record<Campo, string>>;
  return { arquivo: nome, colunas, validas: novas, erros, jaExistem: validas.length - novas.length, total: novas.reduce((s, v) => s + v.valor, 0) };
}

/** Grava a prévia num lote, tudo ou nada. Linhas com erro impedem a gravação. */
export async function gravar(buf: Buffer, nome: string, jurisdicionadoId: number, observacao: string | null) {
  const p = await previa(buf, nome, jurisdicionadoId);
  if (p.erros.length) throw new Error(`Corrija as ${p.erros.length} linhas com erro antes de importar.`);
  if (!p.validas.length) return { loteId: null, inseridas: 0, jaExistiam: p.jaExistem, total: 0 };
  const categoriasValidas = new Set(CATEGORIAS.map(([c]) => c));
  const subfuncoes = new Set((await prisma.subfuncao.findMany({ select: { codigo: true } })).map((s) => s.codigo));
  return prisma.$transaction(async (tx) => {
    const lote = await tx.loteImportacao.create({ data: { jurisdicionadoId, arquivo: nome.slice(0, 200), linhas: p.validas.length, total: new Prisma.Decimal(p.total.toFixed(2)), observacao } });
    const credores = new Map<string, number>();
    const unidades = new Map<string, number>();
    const uos = await tx.unidadeOrcamentaria.findMany({ where: { jurisdicionadoId } });
    for (const v of p.validas) {
      if (!credores.has(v.credor.chave)) {
        const c = await tx.credor.upsert({ where: { chave: v.credor.chave }, update: {}, create: { ...v.credor, nome: v.nomeCredor, nomeFonte: v.nomeCredor ? 'Planilha importada' : null } });
        if (!c.nome && v.nomeCredor && c.tipo === 'PJ') await tx.credor.update({ where: { id: c.id }, data: { nome: v.nomeCredor, nomeFonte: 'Planilha importada' } });
        credores.set(v.credor.chave, c.id);
      }
      const uNome = v.unidade || 'Não informada';
      if (!unidades.has(uNome)) {
        const alvo = chaveCab(uNome);
        const achada = uos.find((u) => u.codigo === uNome || chaveCab(u.nome) === alvo);
        const u = achada ?? (await tx.unidadeOrcamentaria.upsert({ where: { jurisdicionadoId_codigo: { jurisdicionadoId, codigo: `PL-${alvo.slice(0, 40)}` } }, update: {}, create: { jurisdicionadoId, codigo: `PL-${alvo.slice(0, 40)}`, nome: uNome, nomeInferido: false } }));
        unidades.set(uNome, u.id);
      }
    }
    const linhas: Prisma.EmpenhoCreateManyInput[] = p.validas.map((v) => {
      const c = classificar(v.justificativa);
      const categoria = v.categoria && categoriasValidas.has(v.categoria) ? v.categoria : c.categoria;
      const grupo = v.categoria && categoriasValidas.has(v.categoria) ? 'fornecedores' : c.grupo;
      return {
        jurisdicionadoId, numero: v.numero, data: new Date(`${v.data}T00:00:00Z`), ano: Number(v.data.slice(0, 4)), mes: v.data.slice(0, 7), valor: new Prisma.Decimal(v.valor.toFixed(2)),
        processo: v.processo, justificativa: v.justificativa, grupo, categoria, unidadeId: unidades.get(v.unidade || 'Não informada')!,
        subfuncaoCodigo: v.subfuncao && subfuncoes.has(v.subfuncao) ? v.subfuncao : '000', credorId: credores.get(v.credor.chave)!, fonte: 'planilha', loteId: lote.id,
      };
    });
    const r = await tx.empenho.createMany({ data: linhas, skipDuplicates: true });
    if (r.count !== linhas.length) throw new Error('Outra importação gravou parte destas linhas ao mesmo tempo. Tente de novo.');
    return { loteId: lote.id, inseridas: r.count, jaExistiam: p.jaExistem, total: p.total };
  }, { timeout: 60000 });
}

export async function desfazer(loteId: number) {
  await prisma.loteImportacao.delete({ where: { id: loteId } }); // empenhos do lote saem em cascata
}

/** Planilha-modelo com as colunas aceitas e duas linhas de exemplo fictícias. */
export function modelo(formato: 'xlsx' | 'csv'): Buffer {
  const linhas = [
    ['data', 'numero', 'valor', 'cnpj_cpf', 'credor', 'unidade', 'justificativa', 'categoria', 'subfuncao', 'processo'],
    ['15/10/2026', 'PM-2026-0001', '12.345,67', '11.222.333/0001-81', 'Empresa Exemplo Ltda (fictícia)', 'Secretaria de Educação', 'Aquisição de material de expediente para as escolas', 'Material de expediente e escritório', '361', '2026.10.01.0001'],
    ['20/10/2026', 'PM-2026-0002', '4.500,00', '', 'Prestador sem documento (fictício)', 'Secretaria de Saúde', 'Manutenção de equipamento odontológico', '', '301', ''],
  ];
  const ws = XLSX.utils.aoa_to_sheet(linhas);
  if (formato === 'csv') return Buffer.from('﻿' + XLSX.utils.sheet_to_csv(ws, { FS: ';' }), 'utf-8');
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'empenhos');
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
}
