import Link from 'next/link';
import { GraficoColunas } from '@/components/Graficos';
import { NOME_GRUPO } from '@/lib/classificacao';
import { cubo, DIMENSOES, empenhos, filtroDe, opcoes, periodo, PROXIMA, rotuloFiltro, serieMensal, total, type Dim, type Filtro } from '@/lib/consultas';
import { brl, brlc, dataBR, meses, rotMes } from '@/lib/formato';
import { ComoLer, Serve } from '@/components/ComoLer';

type SP = Promise<Record<string, string | string[] | undefined>>;

const DIMS_GRUPO: Dim[] = ['grupo', 'jurisdicionado', 'unidade', 'funcao', 'subfuncao', 'categoria', 'credor', 'mes', 'fonte'];
const ROT_FILTRO: Record<string, string> = { j: 'Órgão', uo: 'Unidade', sf: 'Subfunção', cat: 'Categoria', cr: 'Credor', g: 'Grupo', fo: 'Fonte' };

function url(f: Filtro, dim: string, extra: Partial<Record<keyof Filtro | 'dim', string | number | undefined>> = {}) {
  const p = new URLSearchParams();
  const tudo = { ...f, dim, ...extra } as Record<string, unknown>;
  for (const [k, v] of Object.entries(tudo)) if (v !== undefined && v !== '' && v !== null) p.set(k, String(v));
  return `/despesas?${p.toString()}`;
}

export default async function Despesas({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const per = await periodo();
  const f: Filtro = { de: per.fim.slice(0, 4) + '-01', ate: per.fim, ...Object.fromEntries(Object.entries(filtroDe(sp)).filter(([, v]) => v !== undefined)) };
  const dim = (DIMS_GRUPO.includes(sp.dim as Dim) ? sp.dim : 'grupo') as Dim;
  const lista = meses(f.de!, f.ate!);
  const [linhas, tot, serie, recentes, op] = await Promise.all([cubo(f, dim), total(f), serieMensal(f, lista), empenhos(f, 30), opcoes()]);
  const ativos = (['g', 'j', 'uo', 'sf', 'cat', 'cr', 'fo'] as const).filter((k) => f[k] !== undefined);
  const chips = await Promise.all(ativos.map(async (k) => ({ k, rot: k === 'g' ? NOME_GRUPO[f.g as keyof typeof NOME_GRUPO] : k === 'fo' ? (f.fo === 'tce' ? 'TCE-RN (SIAI)' : 'Planilha importada') : await rotuloFiltro(k, f[k]!) })));
  const max = Math.max(...linhas.map((l) => l.valor), 1);
  const prox = PROXIMA[dim];
  const filtroDaDim = DIMENSOES[dim].filtro;
  const rot = (l: { chave: string; rotulo: string }) => (dim === 'fonte' ? l.rotulo : dim === 'grupo' ? NOME_GRUPO[l.chave as keyof typeof NOME_GRUPO] : dim === 'mes' ? rotMes(l.chave) : l.rotulo);
  const mesesTodos = meses(per.inicio, per.fim);
  return (
    <>
      <div className="cab"><h2>Despesas</h2><p className="muted">Valores empenhados de {rotMes(f.de!)} a {rotMes(f.ate!)}</p><Serve p="despesas" /></div>
      <section className="painel" aria-label="Filtros">
        <form className="filtros" action="/despesas">
          <label htmlFor="f-g">Grupo<select id="f-g" name="g" defaultValue={f.g ?? ''}><option value="">Todos</option>{Object.entries(NOME_GRUPO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label htmlFor="f-uo">Unidade<select id="f-uo" name="uo" defaultValue={f.uo ?? ''}><option value="">Todas</option>{op.uos.map((u) => <option key={u.id} value={u.id}>{u.nome} ({u.codigo})</option>)}</select></label>
          <label htmlFor="f-cat">Categoria<select id="f-cat" name="cat" defaultValue={f.cat ?? ''}><option value="">Todas</option>{op.cats.map((c) => <option key={c} value={c}>{c}</option>)}</select></label>
          <label htmlFor="f-sf">Subfunção<select id="f-sf" name="sf" defaultValue={f.sf ?? ''}><option value="">Todas</option>{op.sfs.map((s) => <option key={s.codigo} value={s.codigo}>{s.nome} ({s.codigo})</option>)}</select></label>
          <label htmlFor="f-cr">Credor<select id="f-cr" name="cr" defaultValue={f.cr ?? ''}><option value="">Todos</option>{op.creds.map((c) => <option key={c.id} value={c.id}>{c.rotulo}</option>)}</select></label>
          <label htmlFor="f-fo">Fonte<select id="f-fo" name="fo" defaultValue={f.fo ?? ''}><option value="">Todas</option><option value="tce">TCE-RN (SIAI)</option><option value="planilha">Planilha importada</option></select></label>
          <label htmlFor="f-de">De<select id="f-de" name="de" defaultValue={f.de}>{mesesTodos.map((m) => <option key={m} value={m}>{rotMes(m)}</option>)}</select></label>
          <label htmlFor="f-ate">Até<select id="f-ate" name="ate" defaultValue={f.ate}>{mesesTodos.map((m) => <option key={m} value={m}>{rotMes(m)}</option>)}</select></label>
          <label htmlFor="f-dim">Agrupar por<select id="f-dim" name="dim" defaultValue={dim}>{DIMS_GRUPO.map((d) => <option key={d} value={d}>{DIMENSOES[d].nome}</option>)}</select></label>
          <div className="botoes"><button className="bt pri" type="submit">Aplicar</button><Link className="bt" href="/despesas">Limpar</Link><a className="bt" href={url(f, dim).replace('/despesas?', '/despesas/exportar?')}>Exportar CSV</a></div>
        </form>
        {chips.length > 0 && (
          <div className="lin">{chips.map(({ k, rot: r }) => (
            <span key={k} className="chip">{ROT_FILTRO[k]}: {r}<Link href={url({ ...f, [k]: undefined }, dim)} aria-label={`Remover filtro ${ROT_FILTRO[k]}`} style={{ textDecoration: 'none', padding: '0 8px' }}>×</Link></span>
          ))}</div>
        )}
      </section>
      <div className="grade">
        <section className="painel" aria-labelledby="h-grupo">
          <div className="entre"><h3 id="h-grupo">Por {DIMENSOES[dim].nome.toLowerCase()}</h3><span className="num">{brlc(tot.valor)}</span></div>
          {linhas.length === 0 ? <p className="vazio">Nenhum empenho nesta seleção.</p> : (
            <div className="hbarras">
              {linhas.slice(0, 15).map((l) => {
                const conteudo = (<><span className="r">{rot(l)}</span><span className="trilho"><i style={{ width: `${((l.valor / max) * 100).toFixed(1)}%` }} /></span><span className="num">{brlc(l.valor)}</span></>);
                const dica = `${rot(l)}\n${brl(l.valor)}\n${l.qtd} empenhos`;
                return filtroDaDim && prox
                  ? <Link key={l.chave} className="hb" href={url({ ...f, [filtroDaDim]: l.chave }, prox)} data-dica={dica} title={`Detalhar ${rot(l)}`}>{conteudo}</Link>
                  : <div key={l.chave} className="hb" data-dica={dica}>{conteudo}</div>;
              })}
            </div>
          )}
          {linhas.length > 15 && <p className="muted peq">Outros {linhas.length - 15} itens somam {brlc(linhas.slice(15).reduce((s, l) => s + l.valor, 0))}.</p>}
        </section>
        <section className="painel" aria-labelledby="h-mm">
          <h3 id="h-mm">Mês a mês (R$)</h3>
          <GraficoColunas valores={serie} rotulos={lista.map(rotMes)} />
          <p className="muted peq">{tot.qtd.toLocaleString('pt-BR')} empenhos na seleção.</p>
        </section>
      </div>
      <section className="painel" aria-labelledby="h-emp">
        <div className="entre"><h3 id="h-emp">Empenhos</h3><span className="muted peq">{recentes.length} mais recentes de {tot.qtd.toLocaleString('pt-BR')}</span></div>
        <div className="rolagem"><table>
          <thead><tr><th>Data</th><th>Empenho</th><th>Fonte</th><th>Credor</th><th>Unidade</th><th>Categoria</th><th>Justificativa</th><th className="n">Valor</th><th className="n">Pago</th></tr></thead>
          <tbody>{recentes.map((e) => (
            <tr key={e.id}><td className="n">{dataBR(e.data)}</td><td className="mono">{e.numero}</td><td>{e.fonte === 'tce' ? 'TCE-RN' : <span className="badge warn">Planilha</span>}</td><td>{e.credor}</td><td>{e.unidade}</td><td>{e.categoria}</td><td className="peq">{e.tipo === 'PF' ? <span className="muted">Omitida: credor pessoa física</span> : e.justificativa.slice(0, 140)}</td><td className="n">{brl(Number(e.valor))}</td><td className="n" data-dica={e.valorPago != null ? `Liquidado: ${brl(Number(e.valorLiquidado))}\nPago: ${brl(Number(e.valorPago))}` : 'Não consultado (só os maiores empenhos são consultados)'}>{e.valorPago != null ? brlc(Number(e.valorPago)) : ''}</td></tr>
          ))}</tbody>
        </table></div>
        <p className="fonte">Fontes: TCE-RN, Anexo 14 do SIAI (empenhos), e planilhas importadas pela Prefeitura, indicadas na coluna Fonte. Valores empenhados, não necessariamente pagos. CPF de pessoa física aparece mascarado na origem, e a justificativa desses empenhos não é exibida, porque pode conter dados pessoais.</p>
      </section>
      <ComoLer p="despesas" />
    </>
  );
}
