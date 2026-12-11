import type { Metadata } from 'next';
import { Prisma } from '@prisma/client';
import Link from 'next/link';
import { GraficoColunas } from '@/components/Graficos';
import { GraficoPizza } from '@/components/GraficoPizza';
import { NOME_GRUPO } from '@/lib/classificacao';
import { cubo, DIMENSOES, empenhos, filtroDe, opcoes, periodo, PROXIMA, rotuloFiltro, serieMensal, total, type Dim, type Filtro } from '@/lib/consultas';
import { brl, dataBR, meses, rotMes, rotPeriodo } from '@/lib/formato';
import { FONTES_EMPENHO, FONTE_PORTAL, rotuloFonte } from '@/lib/fontes';
import { Cabecalho } from '@/components/Cabecalho';
import { ComoInterpretar } from '@/components/ComoInterpretar';
import { CargaOficial } from '@/components/CargaOficial';
import { sessao } from '@/lib/auth';
import { fonteDaBase, limiteCargaAtiva } from '@/lib/carga';
import { prisma } from '@/lib/db';

export const metadata: Metadata = { title: 'Despesas' };
/** Tempo da atualização dos dados na hospedagem, em segundos. */
export const maxDuration = 300;

type SP = Promise<Record<string, string | string[] | undefined>>;

const DIMS_GRUPO: Dim[] = ['grupo', 'jurisdicionado', 'unidade', 'funcao', 'subfuncao', 'categoria', 'credor', 'mes', 'fonte'];
const ROT_FILTRO: Record<string, string> = { j: 'Órgão', uo: 'Unidade', sf: 'Subfunção', cat: 'Categoria', cr: 'Credor', g: 'Grupo', fo: 'Fonte' };
const EMPENHOS_POR_PAGINA = 30;

function url(f: Filtro, dim: string, extra: Partial<Record<keyof Filtro | 'dim' | 'pagina', string | number | undefined>> = {}) {
  const p = new URLSearchParams();
  const tudo = { ...f, dim, ...extra } as Record<string, unknown>;
  for (const [k, v] of Object.entries(tudo)) if (v !== undefined && v !== '' && v !== null) p.set(k, String(v));
  return `/despesas?${p.toString()}`;
}

export default async function Despesas({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const [per, usuario] = await Promise.all([periodo(), sessao()]);
  const gestao = usuario?.perfil === 'gestor' ? await Promise.all([
    fonteDaBase(prisma),
    prisma.carga.findFirst({ orderBy: { id: 'desc' }, select: { status: true, resumo: true, inicio: true } }),
  ]) : null;
  const fonteOficial = gestao?.[0];
  const ultima = gestao?.[1];
  const f: Filtro = { de: per.fim.slice(0, 4) + '-01', ate: per.fim, ...Object.fromEntries(Object.entries(filtroDe(sp)).filter(([, v]) => v !== undefined)) };
  const dim = (DIMS_GRUPO.includes(sp.dim as Dim) ? sp.dim : 'grupo') as Dim;
  const lista = meses(f.de!, f.ate!);
  const paginaSolicitada = typeof sp.pagina === 'string' && /^\d+$/.test(sp.pagina) ? Number(sp.pagina) : 1;
  const [linhas, serie, op, { tot, registros, pagina, paginas, deslocamento }] = await Promise.all([
    cubo(f, dim), serieMensal(f, lista), opcoes(),
    prisma.$transaction(async (tx) => {
      const tot = await total(f, tx);
      const paginas = Math.max(1, Math.ceil(tot.qtd / EMPENHOS_POR_PAGINA));
      const pagina = Math.min(paginas, Math.max(1, paginaSolicitada));
      const deslocamento = (pagina - 1) * EMPENHOS_POR_PAGINA;
      const registros = tot.qtd ? await empenhos(f, EMPENHOS_POR_PAGINA, deslocamento, tx) : [];
      return { tot, registros, pagina, paginas, deslocamento };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead }),
  ]);
  const urlPagina = (numero: number) => `${url(f, dim, { pagina: numero > 1 ? numero : undefined })}#h-emp`;
  const contagem = (numero: number) => numero.toLocaleString('pt-BR');
  const ativos = (['g', 'j', 'uo', 'sf', 'cat', 'cr', 'fo'] as const).filter((k) => f[k] !== undefined);
  const chips = await Promise.all(ativos.map(async (k) => ({ k, rot: k === 'g' ? NOME_GRUPO[f.g as keyof typeof NOME_GRUPO] : k === 'fo' ? rotuloFonte(f.fo!) : await rotuloFiltro(k, f[k]!) })));
  const prox = PROXIMA[dim];
  const filtroDaDim = DIMENSOES[dim].filtro;
  const rot = (l: { chave: string; rotulo: string }) => (dim === 'fonte' ? l.rotulo : dim === 'grupo' ? NOME_GRUPO[l.chave as keyof typeof NOME_GRUPO] : dim === 'mes' ? rotMes(l.chave) : l.rotulo);
  const mesesTodos = meses(per.inicio, per.fim);
  const carga = gestao && <CargaOficial
    fonte={rotuloFonte(fonteOficial?.fonte ?? FONTE_PORTAL)}
    carregado={!!fonteOficial}
    ativa={ultima?.status === 'executando' && ultima.inicio > limiteCargaAtiva()}
    ultima={ultima ? {
      status: ultima.status,
      resumo: ultima.resumo,
      data: ultima.inicio.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Fortaleza' }),
    } : null}
  />;
  return (
    <>
      <Cabecalho titulo="Despesas" descricao={`Empenhos de ${rotPeriodo(f.de!, f.ate!)}, por categoria, unidade ou credor.`}>
        <dl className="numeros">
          <div><dt>Total empenhado</dt><dd>{brl(tot.valor)}</dd></div>
          <div><dt>Empenhos</dt><dd>{contagem(tot.qtd)}</dd></div>
        </dl>
      </Cabecalho>
      {!fonteOficial && carga}
      <section className="filtros-faixa" aria-labelledby="h-filtros">
        <h2 id="h-filtros">Filtrar despesas</h2>
        <form className="filtros" action="/despesas">
          <label htmlFor="f-de">De<select id="f-de" name="de" defaultValue={f.de}>{mesesTodos.map((m) => <option key={m} value={m}>{rotMes(m)}</option>)}</select></label>
          <label htmlFor="f-ate">Até<select id="f-ate" name="ate" defaultValue={f.ate}>{mesesTodos.map((m) => <option key={m} value={m}>{rotMes(m)}</option>)}</select></label>
          <label htmlFor="f-cat">Categoria<select id="f-cat" name="cat" defaultValue={f.cat ?? ''}><option value="">Todas</option>{op.cats.map((c) => <option key={c} value={c}>{c}</option>)}</select></label>
          <label htmlFor="f-uo">Unidade<select id="f-uo" name="uo" defaultValue={f.uo ?? ''}><option value="">Todas</option>{op.uos.map((u) => <option key={u.id} value={u.id}>{u.nome} ({u.codigo})</option>)}</select></label>
          <label htmlFor="f-cr">Credor<select id="f-cr" name="cr" defaultValue={f.cr ?? ''}><option value="">Todos</option>{op.creds.map((c) => <option key={c.id} value={c.id}>{c.rotulo}</option>)}</select></label>
          <label htmlFor="f-dim">Agrupar por<select id="f-dim" name="dim" defaultValue={dim}>{DIMS_GRUPO.map((d) => <option key={d} value={d}>{DIMENSOES[d].nome}</option>)}</select></label>
          <details open={!!(f.g || f.sf || f.fo || f.j)}>
            <summary>Filtros avançados</summary>
            <div className="filtros">
              <label>Órgão<select name="j" defaultValue={f.j ?? ''}><option value="">Todos</option>{op.jur.map((j) => <option key={j.id} value={j.id}>{j.nome}</option>)}</select></label>
              <label htmlFor="f-g">Grupo<select id="f-g" name="g" defaultValue={f.g ?? ''}><option value="">Todos</option>{Object.entries(NOME_GRUPO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
              <label htmlFor="f-sf">Subfunção<select id="f-sf" name="sf" defaultValue={f.sf ?? ''}><option value="">Todas</option>{op.sfs.map((s) => <option key={s.codigo} value={s.codigo}>{s.nome} ({s.codigo})</option>)}</select></label>
              <label htmlFor="f-fo">Fonte<select id="f-fo" name="fo" defaultValue={f.fo ?? ''}><option value="">Todas</option>{Object.entries(FONTES_EMPENHO).map(([chave, nome]) => <option key={chave} value={chave}>{nome}</option>)}</select></label>
            </div>
          </details>
          <div className="botoes">
            <button className="bt pri" type="submit">Aplicar</button>
            <Link href="/despesas">Limpar</Link>
            <a href={url(f, dim).replace('/despesas?', '/despesas/exportar?')}>Exportar CSV</a>
          </div>
        </form>
        {chips.length > 0 && (
          <div className="lin">{chips.map(({ k, rot: r }) => (
            <span key={k} className="filtro-ativo">{ROT_FILTRO[k]}: {r}<a href={url({ ...f, [k]: undefined }, dim)} aria-label={`Remover filtro ${ROT_FILTRO[k]}`}>×</a></span>
          ))}</div>
        )}
      </section>
      <div className="colunas iguais">
        <section className="secao" aria-labelledby="h-grupo">
          <div className="secao-topo"><h2 id="h-grupo">Por {DIMENSOES[dim].nome.toLowerCase()}</h2></div>
          <GraficoPizza rotulo={`Distribuição das despesas por ${DIMENSOES[dim].nome.toLowerCase()}`} limite={15} rotuloDemais="Demais itens"
            itens={linhas.map((l) => ({
              ...l,
              rotulo: rot(l),
              href: filtroDaDim && prox ? url({ ...f, [filtroDaDim]: l.chave }, prox) : undefined,
            }))} />
        </section>
        <section className="secao" aria-labelledby="h-mm">
          <div className="secao-topo"><h2 id="h-mm">Mês a mês</h2></div>
          <GraficoColunas valores={serie} rotulos={lista.map(rotMes)} altura={250} />
        </section>
      </div>
      <section className="secao" aria-labelledby="h-emp">
        <div className="secao-topo">
          <h2 id="h-emp">Empenhos</h2>
          {tot.qtd > 0 && <span className="muted">{contagem(deslocamento + 1)} a {contagem(deslocamento + registros.length)} de {contagem(tot.qtd)} empenhos</span>}
        </div>
        {registros.length ? <div className="rolagem empenhos" role="region" aria-label="Tabela paginada de empenhos" tabIndex={0}><table>
          <thead><tr><th>Data</th><th>Empenho</th><th>Credor</th><th>Unidade</th><th>Categoria</th><th className="n">Empenhado</th></tr></thead>
          <tbody>{registros.map((e) => (
            <tr key={e.id} data-dica={rotuloFonte(e.fonte)}><td className="data">{dataBR(e.data)}</td><td className="data">{e.numero}</td><td>{e.credor}</td><td>{e.unidade}</td><td>{e.categoria}</td><td className="n">{brl(Number(e.valor))}</td></tr>
          ))}</tbody>
        </table></div> : <p className="vazio">Nenhum empenho encontrado para os filtros selecionados.</p>}
        {paginas > 1 && <nav className="paginas" aria-label="Paginação de empenhos">
          <span className="muted">Página {contagem(pagina)} de {contagem(paginas)}</span>
          {pagina > 2 && <Link href={urlPagina(1)} prefetch={false}>Primeira</Link>}
          {pagina > 1 && <Link href={urlPagina(pagina - 1)} rel="prev" prefetch={false}>Anterior</Link>}
          {pagina < paginas && <Link href={urlPagina(pagina + 1)} rel="next" prefetch={false}>Próxima</Link>}
          {pagina < paginas - 1 && <Link href={urlPagina(paginas)} prefetch={false}>Última</Link>}
        </nav>}
        <p className="fonte">O CSV exportado traz também a fonte e a subfunção de cada empenho. Documentos de pessoas físicas aparecem mascarados.</p>
        {fonteOficial && carga}
      </section>
      <ComoInterpretar topicos={[
        { titulo: 'Total e agrupamento', texto: 'O total soma os empenhos que atendem aos filtros. Agrupar muda a forma de distribuir esse total por categoria, unidade, credor ou outra dimensão.' },
        { titulo: 'Pizza e gráfico mensal', texto: 'As fatias mostram a participação de cada item nos valores positivos da seleção. A legenda identifica os itens e os ajustes negativos. O gráfico mensal mostra quando os valores foram empenhados.' },
        { titulo: 'Empenhos e exportação', texto: 'Use a paginação para consultar os empenhos do recorte, começando pelos mais recentes. O CSV é gerado com os filtros aplicados e inclui a fonte e a subfunção de cada empenho.' },
      ]} />
    </>
  );
}
