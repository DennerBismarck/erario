import { Cabecalho } from '@/components/Cabecalho';
import { ComoInterpretar } from '@/components/ComoInterpretar';
import { GraficoLinhas, Legenda, type Serie } from '@/components/Graficos';
import { GraficoPizza } from '@/components/GraficoPizza';
import { listarAlertas } from '@/lib/alertas';
import { cubo, periodo, total } from '@/lib/consultas';
import { prisma } from '@/lib/db';
import { brl, brlc, rotMes, rotMesLongo, rotPeriodo, sinal } from '@/lib/formato';
import { LOCAL } from '@/lib/municipio';
import { evolucaoDoPeriodo, selecionarPeriodo } from '@/lib/periodo-painel';

type Variacao = { categoria: string; atual: number; anterior: number; diferenca: number; href: string };
type SP = Promise<{ periodo?: string | string[] }>;

function ListaVariacoes({ titulo, itens }: { titulo: string; itens: Variacao[] }) {
  return (
    <div className="painel-lista-grupo">
      <h4>{titulo}</h4>
      {itens.length ? <ul className="painel-lista">
        {itens.map(({ categoria, atual, anterior, diferenca, href }) => (
          <li key={categoria}>
            <a className="painel-item" href={href}>
              <strong>{categoria}</strong>
              <span className="num">{diferenca > 0 ? '+' : '−'}{brlc(Math.abs(diferenca))}</span>
              <small>{brlc(anterior)} → {brlc(atual)}</small>
            </a>
          </li>
        ))}
      </ul> : <p className="vazio">Nenhuma categoria nesta lista.</p>}
    </div>
  );
}

export default async function Painel({ searchParams }: { searchParams: SP }) {
  const [cobertura, { periodo: solicitado }, ultimaCarga] = await Promise.all([
    periodo(),
    searchParams,
    prisma.carga.findFirst({
      where: { status: 'concluida', fim: { not: null } },
      orderBy: { fim: 'desc' },
      select: { fim: true },
    }),
  ]);
  const { anos, selecionado, comparacao } = selecionarPeriodo(cobertura, solicitado);
  const atual = { de: selecionado.de, ate: selecionado.ate };
  const ano = atual.ate.slice(0, 4);
  const anterior = comparacao.ate.slice(0, 4);
  const comparavel = comparacao.de >= cobertura.inicio;
  const ultimoPeriodo = atual.ate === cobertura.fim;
  const inicioSerie = ultimoPeriodo || !comparavel ? cobertura.inicio : comparacao.de;
  const [hoje, antes, categorias, categoriasAnteriores, historico, { alertas }, fontes] = await Promise.all([
    total(atual),
    comparavel ? total(comparacao) : { qtd: 0, valor: 0 },
    cubo(atual, 'categoria'),
    comparavel ? cubo(comparacao, 'categoria') : [],
    cubo({ de: inicioSerie, ate: atual.ate }, 'mes'),
    listarAlertas({ intervalo: atual }),
    cubo(atual, 'fonte'),
  ]);
  const evolucao = evolucaoDoPeriodo(cobertura, atual, new Map(historico.map(({ chave, valor }) => [chave, valor])));
  const series: Serie[] = [{ nome: 'Empenhado', valores: evolucao.realizados, cor: 'var(--s1)' }];
  if (evolucao.anteriores.some((valor) => valor !== null)) {
    series.push({ nome: 'Ano anterior', valores: evolucao.anteriores, cor: 'var(--s2)' });
  }
  if (evolucao.previsao) {
    series.push({ nome: 'Previsão', cor: 'var(--accent)', tracejado: true, ...evolucao.previsao });
  }

  const urlDespesas = (categoria?: string) => {
    const parametros = new URLSearchParams({ ...atual, dim: categoria ? 'credor' : 'categoria' });
    if (categoria) parametros.set('cat', categoria);
    return `/despesas?${parametros}`;
  };
  const urlAlertas = (chave?: string) => {
    const parametros = new URLSearchParams(atual);
    if (chave) parametros.set('a', chave);
    return `/alertas?${parametros}${chave ? '#detalhe-alerta' : ''}`;
  };

  const porCategoriaAtual = new Map(categorias.map(({ chave, valor }) => [chave, valor]));
  const porCategoriaAnterior = new Map(categoriasAnteriores.map(({ chave, valor }) => [chave, valor]));
  const variacoes = antes.qtd ? Array.from(new Set([...porCategoriaAtual.keys(), ...porCategoriaAnterior.keys()]), (categoria) => {
    const atual = porCategoriaAtual.get(categoria) ?? 0;
    const anterior = porCategoriaAnterior.get(categoria) ?? 0;
    return { categoria, atual, anterior, diferenca: Math.round((atual - anterior) * 100) / 100, href: urlDespesas(categoria) };
  }) : [];
  const aumentos = variacoes.filter(({ diferenca }) => diferenca > 0).sort((a, b) => b.diferenca - a.diferenca).slice(0, 3);
  const quedas = variacoes.filter(({ diferenca }) => diferenca < 0).sort((a, b) => a.diferenca - b.diferenca).slice(0, 3);
  const abertos = alertas.filter((a) => a.status === 'aberto');
  const recentes = [...abertos].sort((a, b) => b.mes.localeCompare(a.mes) || b.impacto - a.impacto).slice(0, 3);

  return (
    <>
      <Cabecalho destaque titulo="Painel" descricao={`Acompanhe os gastos empenhados em ${LOCAL} e compare com o mesmo período do ano anterior.`}>
        <div className="painel-periodo" aria-label="Período e atualização">
          <form className="painel-periodo-filtro" action="/">
            <div className="campo-periodo">
              <label htmlFor="periodo-painel">Período</label>
              <select id="periodo-painel" name="periodo" defaultValue={selecionado.id} key={selecionado.id} disabled={!cobertura.temDados}>
                {anos.map(({ ano, recortes }) => <optgroup label={String(ano)} key={ano}>
                  {recortes.map((recorte) => <option key={recorte.id} value={recorte.id}>{recorte.nome}</option>)}
                </optgroup>)}
              </select>
            </div>
            <button className="bt pri" type="submit" disabled={!cobertura.temDados}>Aplicar período</button>
          </form>
          <dl className="painel-periodo-meta">
            <div><dt>Última atualização</dt><dd>{ultimaCarga?.fim
              ? <time dateTime={ultimaCarga.fim.toISOString()}>{ultimaCarga.fim.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Fortaleza' })}</time>
              : 'Nenhuma carga concluída registrada'}</dd></div>
            <div><dt>Cobertura da base</dt><dd>{cobertura.temDados ? rotPeriodo(cobertura.inicio, cobertura.fim) : 'Sem dados oficiais'}</dd></div>
          </dl>
        </div>
      </Cabecalho>
      {!hoje.qtd ? <p className="painel vazio">Nenhum empenho disponível para o período.</p> : <>
        <div className="kpis">
          <div className="kpi kpi-destaque"><span className="rot">Empenhado no período</span><span className="v">{brlc(hoje.valor)}</span><span className="d muted">{rotPeriodo(atual.de, atual.ate)}</span></div>
          <div className="kpi"><span className="rot">Mesmo período de {anterior}</span><span className="v">{antes.qtd ? brlc(antes.valor) : 'Sem dados'}</span>{antes.valor > 0 && <span className="d">{sinal(hoje.valor / antes.valor - 1)} em {ano}</span>}</div>
          <div className="kpi"><span className="rot">Categoria com maior aumento</span><span className="v">{aumentos[0] ? brlc(aumentos[0].diferenca) : '—'}</span><span className="d muted">{aumentos[0]?.categoria ?? 'Sem aumento comparável'}</span></div>
          <a className="kpi" href={urlAlertas()}><span className="rot">Pontos de atenção</span><span className="v">{abertos.length}</span><span className="d muted">A conferir no período</span></a>
        </div>
        <div className="grade modulos-paineis">
          <section className="painel">
            <div className="entre modulo-barra">
              <h3>Evolução mensal</h3>
              <a className="bt" href="/tendencias">Ver tendências <span aria-hidden="true">→</span></a>
            </div>
            <Legenda itens={series.map(({ nome, cor, tracejado }) => ({ nome, cor, traco: tracejado }))} />
            <GraficoLinhas rotulo="Gasto empenhado por mês" rotulos={evolucao.mesesExibidos.map(rotMes)}
              ymin={Math.min(0, ...series.flatMap(({ valores }) => valores.map((valor) => valor ?? 0)))} series={series} />
            {evolucao.previsao && <p className="fonte">A linha tracejada estima os próximos três meses. A comparação usa o mesmo mês do ano anterior.</p>}
          </section>
          <section className="painel">
            <div className="entre modulo-barra"><h3>Maiores categorias</h3><a className="bt" href={urlDespesas()}>Ver despesas <span aria-hidden="true">→</span></a></div>
            <GraficoPizza rotulo="Distribuição das despesas por categoria" limite={7} rotuloDemais="Demais categorias"
              itens={categorias.map((c) => ({ ...c, href: urlDespesas(c.chave) }))} />
          </section>
        </div>

        <div className="grade modulos-paineis">
          <section className="painel" aria-labelledby="mudancas-painel">
            <h3 id="mudancas-painel">O que mudou?</h3>
            {antes.qtd ? <>
              <p className="muted">Variação em reais em relação a {rotPeriodo(comparacao.de, comparacao.ate)}.</p>
              <div className="painel-variacoes">
                <ListaVariacoes titulo="Maiores aumentos" itens={aumentos} />
                <ListaVariacoes titulo="Maiores quedas" itens={quedas} />
              </div>
            </> : <p className="vazio">Sem dados do mesmo período de {anterior} para comparar.</p>}
          </section>
          <section className="painel" aria-labelledby="alertas-painel">
            <div className="entre modulo-barra"><h3 id="alertas-painel">Alertas recentes</h3><a className="bt" href={urlAlertas()}>Ver alertas do período <span aria-hidden="true">→</span></a></div>
            {recentes.length ? <ul className="painel-lista">
              {recentes.map((alerta) => (
                <li key={alerta.chave}>
                  <a className="painel-item" href={urlAlertas(alerta.chave)}>
                    <span><strong>{alerta.titulo}</strong><small>{rotMesLongo(alerta.mes)} · {alerta.categoria}</small><small>{alerta.metodo}</small></span>
                    <span className="num">{brl(alerta.impacto)}<small>Impacto</small></span>
                  </a>
                </li>
              ))}
            </ul> : <p className="vazio">Nenhum alerta a conferir no período.</p>}
          </section>
        </div>
        <p className="fonte">{fontes.map((f) => f.rotulo).join(' · ')}. A cobertura depende dos registros publicados.</p>
      </>}
      <ComoInterpretar topicos={[
        { titulo: 'Total empenhado', texto: 'É o valor comprometido com as despesas do período. O pagamento é uma etapa posterior à emissão do empenho.' },
        { titulo: 'Comparação com o ano anterior', texto: 'Os dois períodos cobrem os mesmos meses. O que mudou mostra as maiores diferenças em reais, inclusive quando uma categoria só tem despesa em um dos períodos.' },
        { titulo: 'Gráficos e pontos de atenção', texto: 'A série mensal mostra quando os gastos variaram. Se o recorte inclui o último mês da base e há histórico suficiente, a linha tracejada mostra a previsão dos três meses seguintes. A pizza mostra a participação das categorias. A lista de alertas destaca até três ocorrências recentes.' },
      ]} />
    </>
  );
}
