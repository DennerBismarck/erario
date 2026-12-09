import Link from 'next/link';
import { Cabecalho } from '@/components/Cabecalho';
import { ComoInterpretar } from '@/components/ComoInterpretar';
import { GraficoLinhas, Legenda } from '@/components/Graficos';
import { cubo, filtroDe, periodo } from '@/lib/consultas';
import { brlc, meses, pct, rotMes, rotMesLongo, sinal } from '@/lib/formato';
import { analisarSerie, mesesFuturos } from '@/lib/tendencias';

type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function Tendencias({ searchParams }: { searchParams: SP }) {
  const [per, parametros, categorias, unidades] = await Promise.all([
    periodo(), searchParams, cubo({}, 'categoria'), cubo({}, 'unidade'),
  ]);
  const { cat, uo } = filtroDe(parametros);
  const linhas = await cubo({ cat, uo, de: per.inicio, ate: per.fim }, 'mes');
  const historico = meses(linhas[0]?.chave ?? per.fim, per.fim);
  const porMes = new Map(linhas.map((l) => [l.chave, l.valor]));
  const valores = historico.map((m) => porMes.get(m) ?? 0);
  const { tendencia, previsao } = analisarSerie(valores);
  const futuros = mesesFuturos(per.fim, previsao?.prev.length ?? 0);
  const comportamento = tendencia && tendencia.reg.b1 > 0 && tendencia.variacao >= 0.05 ? 'Crescimento'
    : tendencia && tendencia.reg.b1 < 0 && tendencia.variacao <= -0.05 ? 'Redução' : 'Estabilidade';

  return (
    <>
      <Cabecalho titulo="Tendências e Previsões" descricao="Acompanhe o histórico e estime os próximos três meses para o recorte escolhido." />
      <section className="painel" aria-label="Filtros">
        <form className="filtros" action="/tendencias">
          <label>Categoria<select name="cat" defaultValue={cat ?? ''}><option value="">Todas</option>{categorias.map((c) => <option key={c.chave} value={c.chave}>{c.rotulo}</option>)}</select></label>
          <label>Unidade orçamentária<select name="uo" defaultValue={uo ?? ''}><option value="">Todas</option>{unidades.map((u) => <option key={u.chave} value={u.chave}>{u.rotulo}</option>)}</select></label>
          <div className="botoes"><button className="bt pri" type="submit">Aplicar</button><Link className="bt" href="/tendencias">Limpar</Link></div>
        </form>
      </section>
      {linhas.length ? (
        <>
          {tendencia && tendencia.anterior > 0 && <div className="kpis">
            <div className="kpi"><span className="rot">Tendência</span><span className="v">{comportamento}</span><span className="d muted">{sinal(tendencia.variacao)} nos últimos 12 meses ante os 12 anteriores</span></div>
            {previsao && <div className="kpi"><span className="rot">Erro médio no teste retroativo</span><span className="v">{pct(previsao.epam)}</span><span className="d muted">Calculado sobre os três últimos meses conhecidos</span></div>}
          </div>}
          <section className="painel">
            <h3>Gasto mensal empenhado</h3>
            <Legenda itens={[
              { nome: 'Histórico', cor: 'var(--s1)' },
              ...(previsao ? [{ nome: 'Previsão', traco: true }] : []),
            ]} />
            <GraficoLinhas rotulo="Histórico de gastos e previsão mensal" rotulos={[...historico, ...futuros].map(rotMes)} series={[
              { nome: 'Histórico', valores: [...valores, ...futuros.map(() => null)], cor: 'var(--s1)' },
              ...(previsao ? [{
                nome: 'Previsão', valores: [...historico.slice(1).map(() => null), valores.at(-1)!, ...previsao.prev],
                cor: 'var(--s2)', tracejado: true,
              }] : []),
            ]} ymin={Math.min(0, ...valores)} />
          </section>
          {previsao ? (
            <section className="painel">
              <h3>Faixa estimada de previsão</h3>
              <div className="rolagem"><table>
                <thead><tr><th>Mês</th><th className="n">Estimativa</th><th className="n">Faixa estimada</th></tr></thead>
                <tbody>{futuros.map((mes, i) => <tr key={mes}><td>{rotMesLongo(mes)}</td><td className="n">{brlc(previsao.prev[i])}</td><td className="n">{brlc(previsao.inf[i])} a {brlc(previsao.sup[i])}</td></tr>)}</tbody>
              </table></div>
              <p className="fonte">Estimativas baseadas no histórico. Use a faixa e o erro observado para avaliar o resultado.</p>
            </section>
          ) : <p className="painel vazio">O recorte ainda tem histórico insuficiente ou irregular para estimar os próximos meses.</p>}
        </>
      ) : <p className="painel vazio">Nenhum empenho encontrado para esse recorte.</p>}
      <ComoInterpretar topicos={[
        { titulo: 'Tendência', texto: 'Compara o acumulado dos últimos 12 meses com os 12 anteriores. Crescimento e redução exigem variação de pelo menos 5% e uma reta na mesma direção.' },
        { titulo: 'Previsão e faixa estimada', texto: 'A linha tracejada projeta os próximos três meses com base na tendência e na sazonalidade. A faixa mostra a incerteza em torno da estimativa.' },
        { titulo: 'Erro do teste retroativo', texto: 'Mede o erro percentual absoluto médio das previsões para os três últimos meses conhecidos. A projeção exige 24 meses de treino, com gastos em pelo menos 18 dos 24 mais recentes, além dos três meses de teste.' },
      ]} />
    </>
  );
}
