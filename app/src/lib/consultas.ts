/* Consultas ao cubo de despesas (fato: empenho). Todo filtro entra parametrizado. */
import { Prisma } from '@prisma/client';
import { prisma } from './db';
import { FONTES_OFICIAIS, rotuloFonte } from './fontes';

export type Filtro = { j?: number; uo?: number; sf?: string; cat?: string; cr?: number; g?: string; de?: string; ate?: string; fo?: string };
export type Dim = 'jurisdicionado' | 'unidade' | 'funcao' | 'subfuncao' | 'categoria' | 'credor' | 'grupo' | 'mes' | 'fonte';

export const DIMENSOES: Record<Dim, { nome: string; chave: string; rotulo: string; filtro?: keyof Filtro }> = {
  jurisdicionado: { nome: 'Órgão', chave: `e."jurisdicionadoId"::text`, rotulo: `j.nome`, filtro: 'j' },
  unidade: { nome: 'Unidade orçamentária', chave: `u.id::text`, rotulo: `u.nome || ' (' || u.codigo || ')'`, filtro: 'uo' },
  funcao: { nome: 'Função', chave: `s.funcao`, rotulo: `s."funcaoNome"` },
  subfuncao: { nome: 'Subfunção', chave: `s.codigo`, rotulo: `s.nome || ' (' || s.codigo || ')'`, filtro: 'sf' },
  categoria: { nome: 'Categoria', chave: `e.categoria`, rotulo: `e.categoria`, filtro: 'cat' },
  credor: { nome: 'Credor', chave: `c.id::text`, rotulo: `CASE WHEN c.tipo = 'PJ' THEN coalesce(c.nome, c.documento) ELSE c.documento END`, filtro: 'cr' },
  grupo: { nome: 'Grupo', chave: `e.grupo`, rotulo: `e.grupo`, filtro: 'g' },
  mes: { nome: 'Mês', chave: `e.mes`, rotulo: `e.mes` },
  fonte: { nome: 'Fonte', chave: `e.fonte`, rotulo: `e.fonte`, filtro: 'fo' },
};

/** Próxima dimensão no detalhamento (drill-down). */
export const PROXIMA: Partial<Record<Dim, Dim>> = { jurisdicionado: 'unidade', grupo: 'categoria', unidade: 'categoria', categoria: 'credor', subfuncao: 'credor', funcao: 'subfuncao', credor: 'mes' };

const JOINS = Prisma.sql`FROM "Empenho" e
  JOIN "Jurisdicionado" j ON j.id = e."jurisdicionadoId"
  JOIN "UnidadeOrcamentaria" u ON u.id = e."unidadeId"
  JOIN "Subfuncao" s ON s.codigo = e."subfuncaoCodigo"
  JOIN "Credor" c ON c.id = e."credorId"`;

function onde(f: Filtro) {
  const c: Prisma.Sql[] = [Prisma.sql`TRUE`];
  if (f.j) c.push(Prisma.sql`e."jurisdicionadoId" = ${f.j}`);
  if (f.uo) c.push(Prisma.sql`e."unidadeId" = ${f.uo}`);
  if (f.sf) c.push(Prisma.sql`e."subfuncaoCodigo" = ${f.sf}`);
  if (f.cat) c.push(Prisma.sql`e.categoria = ${f.cat}`);
  if (f.cr) c.push(Prisma.sql`e."credorId" = ${f.cr}`);
  if (f.g) c.push(Prisma.sql`e.grupo = ${f.g}`);
  if (f.de) c.push(Prisma.sql`e.mes >= ${f.de}`);
  if (f.ate) c.push(Prisma.sql`e.mes <= ${f.ate}`);
  if (f.fo) c.push(Prisma.sql`e.fonte = ${f.fo}`);
  return Prisma.join(c, ' AND ');
}

/** Lê o filtro dos parâmetros da URL. */
export function filtroDe(sp: Record<string, string | string[] | undefined>): Filtro {
  const s = (k: string) => (typeof sp[k] === 'string' && sp[k] ? (sp[k] as string) : undefined);
  const n = (k: string) => {
    const valor = Number(s(k));
    return Number.isSafeInteger(valor) && valor > 0 && valor <= 2147483647 ? valor : undefined;
  };
  const mes = (k: string) => {
    const valor = s(k);
    return valor && /^(19|20|21)\d{2}-(0[1-9]|1[0-2])$/.test(valor) ? valor : undefined;
  };
  return { j: n('j'), uo: n('uo'), sf: s('sf'), cat: s('cat'), cr: n('cr'), g: s('g'), de: mes('de'), ate: mes('ate'), fo: s('fo') };
}

export type Linha = { chave: string; rotulo: string; valor: number; qtd: number };

/** Roll-up do cubo por uma dimensão, dentro da fatia do filtro. */
export async function cubo(f: Filtro, dim: Dim): Promise<Linha[]> {
  const d = DIMENSOES[dim];
  const ordem = dim === 'mes' ? Prisma.sql`ORDER BY 1` : Prisma.sql`ORDER BY 3 DESC`;
  const r = await prisma.$queryRaw<{ chave: string; rotulo: string; valor: Prisma.Decimal; qtd: bigint }[]>`
    SELECT ${Prisma.raw(d.chave)} AS chave, ${Prisma.raw(d.rotulo)} AS rotulo, sum(e.valor) AS valor, count(*) AS qtd
    ${JOINS} WHERE ${onde(f)} GROUP BY 1, 2 ${ordem}`;
  return r.map((x) => ({ chave: x.chave, rotulo: dim === 'fonte' ? rotuloFonte(x.chave) : x.rotulo, valor: Number(x.valor), qtd: Number(x.qtd) }));
}

export async function total(f: Filtro, db: Prisma.TransactionClient = prisma) {
  const [r] = await db.$queryRaw<{ valor: Prisma.Decimal | null; qtd: bigint }[]>`SELECT sum(e.valor) AS valor, count(*) AS qtd ${JOINS} WHERE ${onde(f)}`;
  return { valor: Number(r.valor ?? 0), qtd: Number(r.qtd) };
}

/** Série mensal da fatia, com zero nos meses sem empenho. */
export async function serieMensal(f: Filtro, listaMeses: string[]) {
  const r = await cubo(f, 'mes');
  const m = new Map(r.map((x) => [x.chave, x.valor]));
  return listaMeses.map((k) => m.get(k) ?? 0);
}

export async function empenhos(f: Filtro, limite = 30, deslocamento = 0, db: Prisma.TransactionClient = prisma) {
  return db.$queryRaw<{ id: number; numero: string; data: Date; valor: Prisma.Decimal; justificativa: string; unidade: string; categoria: string; credor: string; tipo: string; subfuncao: string; fonte: string; valorPago: Prisma.Decimal | null; valorLiquidado: Prisma.Decimal | null }[]>`
    SELECT e.id, e.numero, e.data, e.valor, e.justificativa, u.nome || ' (' || u.codigo || ')' AS unidade, e.categoria,
      CASE WHEN c.tipo = 'PJ' THEN coalesce(c.nome, c.documento) ELSE c.documento END AS credor, c.tipo, s.nome AS subfuncao, e.fonte, e."valorPago", e."valorLiquidado"
    ${JOINS} WHERE ${onde(f)} ORDER BY e.data DESC, e.valor DESC, e.id DESC LIMIT ${limite} OFFSET ${deslocamento}`;
}

/** Período coberto pelos dados carregados. */
export async function periodo() {
  // fim = último mês em que TODOS os órgãos têm dados (evita mês incompleto parecer queda)
  const r = await prisma.empenho.groupBy({ by: ['jurisdicionadoId'], where: { fonte: { in: FONTES_OFICIAIS } }, _min: { mes: true }, _max: { mes: true } });
  const ini = r.map((x) => x._min.mes!).sort()[0] ?? '2024-01';
  const fim = r.map((x) => x._max.mes!).sort()[0] ?? '2026-09';
  return { inicio: ini, fim, temDados: r.length > 0 };
}

/** Opções dos filtros (só o que existe nos dados). */
export async function opcoes() {
  const [jur, uos, sfs, cats, creds] = await Promise.all([
    prisma.jurisdicionado.findMany({ orderBy: { id: 'asc' } }),
    prisma.unidadeOrcamentaria.findMany({ orderBy: [{ nome: 'asc' }, { codigo: 'asc' }] }),
    prisma.$queryRaw<{ codigo: string; nome: string }[]>`SELECT DISTINCT s.codigo, s.nome FROM "Subfuncao" s JOIN "Empenho" e ON e."subfuncaoCodigo" = s.codigo ORDER BY s.nome`,
    prisma.$queryRaw<{ categoria: string }[]>`SELECT DISTINCT categoria FROM "Empenho" ORDER BY 1`,
    prisma.$queryRaw<{ id: number; rotulo: string }[]>`SELECT c.id, CASE WHEN c.tipo = 'PJ' THEN coalesce(c.nome, c.documento) ELSE c.documento END AS rotulo FROM "Credor" c JOIN "Empenho" e ON e."credorId" = c.id GROUP BY c.id ORDER BY sum(e.valor) DESC LIMIT 150`,
  ]);
  return { jur, uos, sfs, cats: cats.map((c) => c.categoria), creds };
}

/** Rótulo legível de um valor de filtro (para os chips). */
export async function rotuloFiltro(k: keyof Filtro, v: string | number): Promise<string> {
  if (k === 'j') return (await prisma.jurisdicionado.findUnique({ where: { id: Number(v) } }))?.nome ?? String(v);
  if (k === 'uo') { const u = await prisma.unidadeOrcamentaria.findUnique({ where: { id: Number(v) } }); return u ? `${u.nome} (${u.codigo})` : String(v); }
  if (k === 'sf') return (await prisma.subfuncao.findUnique({ where: { codigo: String(v) } }))?.nome ?? String(v);
  if (k === 'cr') { const c = await prisma.credor.findUnique({ where: { id: Number(v) } }); return c?.nome ?? c?.documento ?? String(v); }
  return String(v);
}
