import type { Metadata } from 'next';
import Link from 'next/link';
import { Cabecalho } from '@/components/Cabecalho';
import { ComoInterpretar } from '@/components/ComoInterpretar';
import { GraficoLinhas, Legenda } from '@/components/Graficos';
import { cubo, filtroDe, periodo } from '@/lib/consultas';
import { brlc, meses, pct, rotMes, sinal } from '@/lib/formato';
import { analisarSerie, mesesFuturos } from '@/lib/tendencias';

export const metadata: Metadata = { title: 'Tendências e Previsões' };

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
      <Cabecalho titulo="Tendências e Previsões" descricao="Veja se o gasto sobe ou desce e quanto deve ficar nos próximos três meses.">
        {tendencia && tendencia.anterior > 0 && <dl className="numeros">
          <div>
            <dt>Tendência</dt><dd>{comportamento}</dd>
            <dd className="nota">{sinal(tendencia.variacao)} nos últimos 12 meses ante os 12 anteriores</dd>
          </div>
          {previsao && <div>
            <dt>Erro médio no teste retroativo</dt><dd>{pct(previsao.epam)}</dd>
            <dd className="nota">Nos três últimos meses conhecidos</dd>
          </div>}
        </dl>}
      </Cabecalho>
      <section className="filtros-faixa" aria-labelledby="h-recorte">
        <h2 id="h-recorte">Selecionar recorte</h2>
        <form className="filtros filtros-previsao" action="/tendencias">
          <label>Categoria<select name="cat" defaultValue={cat ?? ''}><option value="">Todas</option>{categorias.map((c) => <option key={c.chave} value={c.chave}>{c.rotulo}</option>)}</select></label>
          <label>Unidade orçamentária<select name="uo" defaultValue={uo ?? ''}><option value="">Todas</option>{unidades.map((u) => <option key={u.chave} value={u.chave}>{u.rotulo}</option>)}</select></label>
          <div className="botoes"><button className="bt pri" type="submit">Aplicar</button><Link href="/tendencias">Limpar</Link></div>
        </form>
      </section>
      {linhas.length ? (
        <>
          <section className="secao" aria-labelledby="gasto-mensal">
            <div className="secao-topo"><h2 id="gasto-mensal">Gasto mensal empenhado</h2></div>
            <Legenda itens={[
              { nome: 'Histórico', cor: 'var(--s1)' },
              ...(previsao ? [{ nome: 'Previsão', cor: 'var(--s1)', tracejado: true }, { nome: 'Faixa estimada', cor: 'var(--s1)', area: true }] : []),
            ]} />
            <GraficoLinhas rotulo="Histórico de gastos e previsão mensal" rotulos={[...historico, ...futuros].map(rotMes)} altura={320} series={[
              { nome: 'Histórico', valores: [...valores, ...futuros.map(() => null)], cor: 'var(--s1)' },
              ...(previsao ? [{
                nome: 'Previsão', valores: [...historico.slice(1).map(() => null), valores.at(-1)!, ...previsao.prev],
                cor: 'var(--s1)', tracejado: true,
                faixa: {
                  inf: [...historico.slice(1).map(() => null), valores.at(-1)!, ...previsao.inf],
                  sup: [...historico.slice(1).map(() => null), valores.at(-1)!, ...previsao.sup],
                },
              }] : []),
            ]} ymin={Math.min(0, ...valores)} />
          </section>
          {previsao ? (
            <section className="secao prosa" aria-labelledby="faixa-prevista">
              <h2 id="faixa-prevista">Faixa estimada de previsão</h2>
              <div className="rolagem previsao"><table>
                <thead><tr><th>Mês</th><th className="n">Previsto</th><th className="n">Mínimo</th><th className="n">Máximo</th></tr></thead>
                <tbody>{futuros.map((mes, i) => (
                  <tr key={mes}><td>{rotMes(mes)}</td><td className="n"><strong>{brlc(previsao.prev[i])}</strong></td><td className="n">{brlc(previsao.inf[i])}</td><td className="n">{brlc(previsao.sup[i])}</td></tr>
                ))}</tbody>
              </table></div>
            </section>
          ) : <p className="vazio">O recorte ainda tem histórico insuficiente ou irregular para estimar os próximos meses.</p>}
        </>
      ) : <p className="vazio">Nenhum empenho encontrado para esse recorte.</p>}
      <ComoInterpretar topicos={[
        { titulo: 'Tendência', texto: 'Compara o acumulado dos últimos 12 meses com os 12 anteriores. Crescimento e redução exigem variação de pelo menos 5% e uma reta na mesma direção.' },
        { titulo: 'Previsão e faixa estimada', texto: 'A linha tracejada projeta os próximos três meses com base na tendência e na sazonalidade. A área clara é a faixa em que o gasto deve ficar.' },
        { titulo: 'Erro do teste retroativo', texto: 'Mede o erro percentual absoluto médio das previsões para os três últimos meses conhecidos. A projeção exige 24 meses de treino, com gastos em pelo menos 18 dos 24 mais recentes, além dos três meses de teste.' },
      ]} />
    </>
  );
}
