import { revalidatePath } from 'next/cache';
import { exigirPerfil } from '@/lib/auth';
import { CATEGORIAS } from '@/lib/classificacao';
import { prisma } from '@/lib/db';
import { brl, dataBR, pct } from '@/lib/formato';
import { ComoLer, Serve } from '@/components/ComoLer';

type Amostra = { j: number; numero: string; data: Date; valor: number; justificativa: string; categoria: string };
const chave = (a: { j: number; numero: string; data: Date }) => `${a.j}:${a.numero}:${a.data.toISOString().slice(0, 10)}`;

/** Intervalo de Wilson (95%) para uma proporção. */
function wilson(acertos: number, n: number) {
  if (!n) return [0, 0];
  const z = 1.96, p = acertos / n, d = 1 + (z * z) / n;
  const c = (p + (z * z) / (2 * n)) / d, m = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d;
  return [Math.max(0, c - m), Math.min(1, c + m)];
}

async function salvar(form: FormData) {
  'use server';
  await exigirPerfil(['gestor', 'controle']);
  const k = String(form.get('chave')), sis = String(form.get('sistema')), cor = String(form.get('correta'));
  await prisma.classificacaoConferida.upsert({ where: { chave: k }, update: { categoriaCorreta: cor, categoriaSistema: sis }, create: { chave: k, categoriaSistema: sis, categoriaCorreta: cor } });
  revalidatePath('/classificacao');
}

export default async function Classificacao() {
  // amostra fixa e reprodutível: 120 empenhos de fornecedores (pessoa jurídica) de 2025 e 2026
  const amostra = await prisma.$queryRaw<Amostra[]>`
    SELECT e."jurisdicionadoId" AS j, e.numero, e.data, e.valor::float AS valor, e.justificativa, e.categoria
    FROM "Empenho" e JOIN "Credor" c ON c.id = e."credorId"
    WHERE e.grupo = 'fornecedores' AND c.tipo = 'PJ' AND e.ano >= 2025 AND e.fonte IN ('tce', 'portal')
    ORDER BY md5(e.numero || e.data::text) LIMIT 120`;
  const conf = await prisma.classificacaoConferida.findMany();
  const mapa = new Map(conf.map((c) => [c.chave, c]));
  const feitas = amostra.filter((a) => mapa.has(chave(a)));
  const acertos = feitas.filter((a) => mapa.get(chave(a))!.categoriaCorreta === mapa.get(chave(a))!.categoriaSistema).length;
  const [lo, hi] = wilson(acertos, feitas.length);
  const erros = new Map<string, number>();
  feitas.forEach((a) => { const c = mapa.get(chave(a))!; if (c.categoriaCorreta !== c.categoriaSistema) { const k = `${c.categoriaSistema} → ${c.categoriaCorreta}`; erros.set(k, (erros.get(k) ?? 0) + 1); } });
  const pendentes = amostra.filter((a) => !mapa.has(chave(a))).slice(0, 8);
  const cats = [...CATEGORIAS.map(([c]) => c), 'Outros'];
  return (
    <>
      <div className="cab"><h2>Conferência da classificação</h2><p className="muted">Amostra fixa de {amostra.length} empenhos de fornecedores de 2025 e 2026, para medir o acerto das categorias por palavras-chave</p><Serve p="classificacao" /></div>
      <div className="kpis">
        <div className="kpi"><span className="rot">Conferidos</span><span className="v">{feitas.length} de {amostra.length}</span></div>
        <div className="kpi"><span className="rot">Taxa de acerto</span><span className="v">{feitas.length ? pct(acertos / feitas.length, 0) : '—'}</span><span className="d muted">{feitas.length ? `intervalo de 95%: ${pct(lo, 0)} a ${pct(hi, 0)}` : 'confira a amostra abaixo'}</span></div>
        <div className="kpi"><span className="rot">Erros mais comuns</span><span className="d">{[...erros].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => `${k} (${n})`).join('; ') || 'nenhum até agora'}</span></div>
      </div>
      <section className="painel" aria-labelledby="h-pend">
        <h3 id="h-pend">A conferir</h3>
        {pendentes.length === 0 ? <p className="vazio">Amostra inteira conferida.</p> : pendentes.map((a) => (
          <form key={chave(a)} action={salvar} className="filtros" style={{ borderBottom: '1px solid var(--line)', paddingBottom: 12 }}>
            <input type="hidden" name="chave" value={chave(a)} /><input type="hidden" name="sistema" value={a.categoria} />
            <p className="peq" style={{ gridColumn: 'span 2' }}>{dataBR(a.data)} · {brl(a.valor)}<br />{a.justificativa.slice(0, 220)}</p>
            <label htmlFor={`c-${chave(a)}`}>Categoria correta<select id={`c-${chave(a)}`} name="correta" defaultValue={a.categoria}>{cats.map((c) => <option key={c} value={c}>{c}</option>)}</select></label>
            <div className="botoes"><button className="bt pri" type="submit">Confirmar</button></div>
          </form>
        ))}
      </section>
      <p className="fonte">O sistema sugere a própria categoria; confirme se estiver certa ou escolha a correta. O intervalo de Wilson mostra a incerteza da taxa medida numa amostra.</p>
      <ComoLer p="classificacao" />
    </>
  );
}
