import Link from 'next/link';
import { Cabecalho } from '@/components/Cabecalho';
import { GraficoLinhas, Legenda } from '@/components/Graficos';
import { contarAlertasAbertos } from '@/lib/alertas';
import { cubo, periodo, serieMensal, total } from '@/lib/consultas';
import { brl, brlc, MES, rotMesLongo, sinal } from '@/lib/formato';
import { LOCAL } from '@/lib/municipio';

export default async function Painel() {
  const per = await periodo();
  const ano = Number(per.fim.slice(0, 4));
  const anterior = ano - 1;
  const mes = Number(per.fim.slice(5));
  const atual = { de: `${ano}-01`, ate: per.fim };
  const equivalente = { de: `${anterior}-01`, ate: `${anterior}-${per.fim.slice(5)}` };
  const listaMeses = (a: number) => MES.slice(0, mes).map((_, i) => `${a}-${String(i + 1).padStart(2, '0')}`);
  const [hoje, antes, categorias, categoriasAnteriores, valores, valoresAnteriores, alertas, fontes] = await Promise.all([
    total(atual),
    total(equivalente),
    cubo(atual, 'categoria'),
    cubo(equivalente, 'categoria'),
    serieMensal(atual, listaMeses(ano)),
    serieMensal(equivalente, listaMeses(anterior)),
    contarAlertasAbertos(),
    cubo(atual, 'fonte'),
  ]);
  const anteriores = new Map(categoriasAnteriores.map((c) => [c.chave, c.valor]));
  const maior = antes.qtd ? categorias
    .filter((c) => c.chave !== 'Outros')
    .map((c) => ({ nome: c.rotulo, aumento: c.valor - (anteriores.get(c.chave) ?? 0) }))
    .sort((a, b) => b.aumento - a.aumento)[0] : undefined;

  return (
    <>
      <Cabecalho titulo="Painel" descricao={`Gastos empenhados em ${LOCAL} até ${rotMesLongo(per.fim)}.`} />
      {!hoje.qtd ? <p className="painel vazio">Nenhum empenho disponível para o período.</p> : <>
        <div className="kpis">
          <div className="kpi"><span className="rot">Empenhado em {ano}</span><span className="v">{brlc(hoje.valor)}</span></div>
          <div className="kpi"><span className="rot">Mesmo período de {anterior}</span><span className="v">{antes.qtd ? brlc(antes.valor) : 'Sem dados'}</span>{antes.valor > 0 && <span className="d">{sinal(hoje.valor / antes.valor - 1)} em {ano}</span>}</div>
          <div className="kpi"><span className="rot">Categoria com maior aumento</span><span className="v">{maior && maior.aumento > 0 ? brlc(maior.aumento) : '—'}</span><span className="d muted">{maior && maior.aumento > 0 ? maior.nome : 'Sem aumento comparável'}</span></div>
          <Link className="kpi" href="/alertas"><span className="rot">Pontos de atenção</span><span className="v">{alertas}</span><span className="d muted">A conferir</span></Link>
        </div>
        <div className="grade">
          <section className="painel">
            <h3>Evolução mensal</h3>
            <Legenda itens={[{ nome: String(ano), cor: 'var(--s1)' }, ...(antes.qtd ? [{ nome: String(anterior), cor: 'var(--s2)' }] : [])]} />
            <GraficoLinhas rotulo="Gasto empenhado por mês" rotulos={MES.slice(0, mes)} series={[
              { nome: String(ano), valores, cor: 'var(--s1)' },
              ...(antes.qtd ? [{ nome: String(anterior), valores: valoresAnteriores, cor: 'var(--s2)' }] : []),
            ]} />
          </section>
          <section className="painel">
            <div className="entre"><h3>Maiores categorias</h3><Link href="/despesas?dim=categoria">Ver despesas</Link></div>
            <div className="hbarras">{categorias.slice(0, 7).map((c) => (
              <Link className="hb" key={c.chave} href={`/despesas?cat=${encodeURIComponent(c.chave)}&dim=credor`} data-dica={brl(c.valor)}>
                <span className="r">{c.rotulo}</span>
                <span className="trilho"><i style={{ width: `${Math.max(0, c.valor) / Math.max(categorias[0].valor, 1) * 100}%` }} /></span>
                <span className="num">{brlc(c.valor)}</span>
              </Link>
            ))}</div>
          </section>
        </div>
        <p className="fonte">Dados de {rotMesLongo(per.inicio)} a {rotMesLongo(per.fim)}. {fontes.map((f) => f.rotulo).join(' · ')}. O empenho representa um compromisso de gasto. A cobertura depende dos registros publicados.</p>
      </>}
    </>
  );
}
