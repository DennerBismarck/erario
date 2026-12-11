import { Cabecalho } from '@/components/Cabecalho';
import { ComoInterpretar } from '@/components/ComoInterpretar';
import { GraficoLinhas, Legenda, type Serie } from '@/components/Graficos';
import { GraficoPizza } from '@/components/GraficoPizza';
import { listarAlertas } from '@/lib/alertas';
import { cubo, periodo, total } from '@/lib/consultas';
import { prisma } from '@/lib/db';
import { brlc, brlFrase, rotMes, rotMesLongo, rotPeriodo, sinal } from '@/lib/formato';
import { MUNICIPIO } from '@/lib/municipio';
import { evolucaoDoPeriodo, selecionarPeriodo } from '@/lib/periodo-painel';

type Variacao = { categoria: string; atual: number; anterior: number; diferenca: number; href: string };
type SP = Promise<{ periodo?: string | string[] }>;

function ListaVariacoes({ titulo, itens }: { titulo: string; itens: Variacao[] }) {
  return (
    <div className="sub">
      <h3>{titulo}</h3>
      {itens.length ? <ul className="linhas">
        {itens.map(({ categoria, atual, anterior, diferenca, href }) => (
          <li key={categoria}>
            <a className="linha" href={href}>
              <strong>{categoria}</strong>
              <span className="num">{diferenca > 0 ? '+' : '−'}{brlc(Math.abs(diferenca))}</span>
              <small>de {brlc(anterior)} para {brlc(atual)}</small>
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
  const series: Serie[] = [];
  if (evolucao.anteriores.some((valor) => valor !== null)) {
    series.push({ nome: 'Um ano antes', valores: evolucao.anteriores, cor: 'var(--ref)' });
  }
  series.push({ nome: 'Empenhado', valores: evolucao.realizados, cor: 'var(--s1)' });
  if (evolucao.previsao) {
    series.push({ nome: 'Previsão', cor: 'var(--s1)', tracejado: true, ...evolucao.previsao });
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
  const recentes = [...abertos].sort((a, b) => b.mes.localeCompare(a.mes) || b.impacto - a.impacto).slice(0, 5);

  const nomePeriodo = rotPeriodo(atual.de, atual.ate);
  const quando = atual.de === `${ano}-01` && atual.ate === `${ano}-12` ? `Em ${ano}`
    : atual.de === atual.ate ? `Em ${nomePeriodo}` : `De ${nomePeriodo}`;

  return (
    <>
      <Cabecalho titulo={hoje.qtd ? `${quando}, ${MUNICIPIO.nome} empenhou ${brlFrase(hoje.valor)}.` : 'Painel'}>
        <form className="periodo" action="/">
          <label htmlFor="periodo-painel">Período</label>
          <div className="periodo-campo">
            <select id="periodo-painel" name="periodo" defaultValue={selecionado.id} key={selecionado.id} disabled={!cobertura.temDados}>
              {anos.map(({ ano, recortes }) => <optgroup label={String(ano)} key={ano}>
                {recortes.map((recorte) => <option key={recorte.id} value={recorte.id}>{recorte.nome}</option>)}
              </optgroup>)}
            </select>
            <button className="bt pri" type="submit" disabled={!cobertura.temDados}>Aplicar</button>
          </div>
          <p className="fonte">
            {cobertura.temDados ? `A base cobre de ${rotPeriodo(cobertura.inicio, cobertura.fim)}` : 'A base ainda não tem dados oficiais'}
            {ultimaCarga?.fim && <>{' '}e foi atualizada em <time dateTime={ultimaCarga.fim.toISOString()}>{ultimaCarga.fim.toLocaleDateString('pt-BR', { timeZone: 'America/Fortaleza' })}</time></>}.
          </p>
        </form>
        {hoje.qtd > 0 && <dl className="numeros">
          <div><dt>No mesmo período de {anterior}</dt><dd>{antes.qtd ? brlc(antes.valor) : 'Sem dados'}</dd></div>
          {antes.valor > 0 && <div><dt>Diferença</dt><dd>{hoje.valor >= antes.valor ? '+' : '−'}{brlc(Math.abs(hoje.valor - antes.valor))} ({sinal(hoje.valor / antes.valor - 1)})</dd></div>}
          <div><dt>Alertas a conferir</dt><dd><a href={urlAlertas()}>{abertos.length}</a></dd></div>
        </dl>}
      </Cabecalho>
      {!hoje.qtd ? <p className="vazio">Nenhum empenho disponível para o período.</p> : <>
        <div className="colunas">
          <section className="secao" aria-labelledby="evolucao-painel">
            <div className="secao-topo"><h2 id="evolucao-painel">Evolução mensal</h2><a href="/tendencias">Ver tendências</a></div>
            <Legenda itens={series.map(({ nome, cor, tracejado }) => ({ nome, cor, tracejado }))} />
            <GraficoLinhas rotulo="Gasto empenhado por mês" rotulos={evolucao.mesesExibidos.map(rotMes)} altura={400}
              ymin={Math.min(0, ...series.flatMap(({ valores }) => valores.map((valor) => valor ?? 0)))} series={series} />
            {evolucao.previsao && <p className="fonte">A linha tracejada estima os próximos três meses.</p>}
          </section>
          <section className="secao" aria-labelledby="mudancas-painel">
            <div className="secao-topo"><h2 id="mudancas-painel">O que mudou?</h2></div>
            {antes.qtd ? <>
              <p className="muted">Em relação a {rotPeriodo(comparacao.de, comparacao.ate)}.</p>
              <ListaVariacoes titulo="Maiores aumentos" itens={aumentos} />
              <ListaVariacoes titulo="Maiores quedas" itens={quedas} />
            </> : <p className="vazio">Sem dados do mesmo período de {anterior} para comparar.</p>}
          </section>
        </div>

        <div className="colunas">
          <section className="secao" aria-labelledby="categorias-painel">
            <div className="secao-topo"><h2 id="categorias-painel">Maiores categorias</h2><a href={urlDespesas()}>Ver despesas</a></div>
            <GraficoPizza rotulo="Distribuição das despesas por categoria" limite={7} rotuloDemais="Demais categorias"
              itens={categorias.map((c) => ({ ...c, href: urlDespesas(c.chave) }))} />
          </section>
          <section className="secao" aria-labelledby="alertas-painel">
            <div className="secao-topo"><h2 id="alertas-painel">Alertas recentes</h2><a href={urlAlertas()}>Ver alertas do período</a></div>
            {recentes.length ? <ul className="linhas">
              {recentes.map((alerta) => (
                <li key={alerta.chave}>
                  <a className="linha" href={urlAlertas(alerta.chave)}>
                    <strong>{alerta.titulo}</strong>
                    <span className="num">{brlc(alerta.impacto)}</span>
                    <small>{alerta.categoria}, {rotMesLongo(alerta.mes)}</small>
                  </a>
                </li>
              ))}
            </ul> : <p className="vazio">Nenhum alerta a conferir no período.</p>}
          </section>
        </div>
        <p className="fonte">Fonte: {fontes.map((f) => f.rotulo).join(' e ')}. A cobertura depende dos registros publicados.</p>
      </>}
      <ComoInterpretar topicos={[
        { titulo: 'Total empenhado', texto: 'É o valor comprometido com as despesas do período. O pagamento é uma etapa posterior à emissão do empenho.' },
        { titulo: 'Comparação com o ano anterior', texto: 'Os dois períodos cobrem os mesmos meses. O que mudou mostra as maiores diferenças em reais, inclusive quando uma categoria só tem despesa em um dos períodos.' },
        { titulo: 'Gráficos e alertas', texto: 'A linha verde é o gasto do período e a cinza, o mesmo mês do ano anterior. Se o período vai até o último mês da base e há histórico suficiente, a linha tracejada prevê os três meses seguintes. A pizza mostra quanto cada categoria pesa, e a lista traz até cinco alertas recentes.' },
      ]} />
    </>
  );
}
