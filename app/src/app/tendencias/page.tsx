import Link from 'next/link';
import { GraficoColunas, GraficoLinhas } from '@/components/Graficos';
import { brl, brlc, num, rotMes, sinal } from '@/lib/formato';
import { series, type Por } from '@/lib/tendencias';
import { ComoLer, Serve } from '@/components/ComoLer';

type SP = Promise<Record<string, string | string[] | undefined>>;
const POR: Record<Por, string> = { categoria: 'Categoria', unidade: 'Unidade e categoria', credor: 'Credor' };

export default async function Tendencias({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const por = (['categoria', 'unidade', 'credor'].includes(sp.por as string) ? sp.por : 'categoria') as Por;
  const { lista, minimo, series: ss } = await series(por);
  const s = ss.find((x) => x.chave === sp.s) ?? ss[0];
  const rot12 = lista.slice(11).map(rotMes);
  const ajustada = s ? s.acum.map((_, i) => s.b0 + s.b1 * i) : [];
  const piso = s ? Math.floor((Math.min(...s.acum, ...ajustada) * 0.9) / 1e4) * 1e4 : 0;
  return (
    <>
      <div className="cab"><h2>Tendências</h2><p className="muted">Fornecedores e serviços: últimos 12 meses ({rotMes(lista[lista.length - 12])} a {rotMes(lista[lista.length - 1])}) contra os 12 anteriores</p><Serve p="tendencias" /></div>
      <div className="lin" role="group" aria-label="Agrupar séries por">
        {(Object.keys(POR) as Por[]).map((p) => <Link key={p} className="bt" aria-current={p === por ? "true" : undefined} href={`/tendencias?por=${p}`}>{POR[p]}</Link>)}
      </div>
      <div className="grade">
        <section className="painel" aria-labelledby="h-lista">
          <h3 id="h-lista">Séries por variação</h3>
          <div className="rolagem"><table>
            <thead><tr><th>{por === 'credor' ? 'Credor' : 'Categoria'}</th>{por === 'unidade' && <th>Unidade</th>}<th className="n">12 meses</th><th className="n">Variação</th></tr></thead>
            <tbody>{ss.slice(0, 40).map((x) => (
              <tr key={x.chave} aria-selected={x.chave === s?.chave}>
                <td><Link href={`/tendencias?por=${por}&s=${encodeURIComponent(x.chave)}`}>{x.rotulo}</Link></td>
                {por === 'unidade' && <td className="peq">{x.detalhe}</td>}
                <td className="n">{brlc(x.atual)}</td>
                <td className={`n ${x.variacao > 0.05 ? 'sobe' : x.variacao < -0.05 ? 'desce' : ''}`}>{sinal(x.variacao)}</td>
              </tr>
            ))}</tbody>
          </table></div>
          <p className="fonte">Séries com pelo menos {brlc(minimo)} nos 12 meses anteriores (0,1% do gasto anual com fornecedores), para não destacar variações grandes sobre valores pequenos. Pessoas físicas não aparecem.</p>
        </section>
        {s && (
          <section className="painel" aria-labelledby="h-serie">
            <div className="cab"><h3 id="h-serie">{s.rotulo}</h3>{s.detalhe && <p className="muted">{s.detalhe}</p>}</div>
            <div className="kpis">
              <div className="kpi"><span className="rot">Últimos 12 meses</span><span className="v">{brlc(s.atual)}</span><span className={`d ${s.variacao > 0 ? 'sobe' : 'desce'}`}>{sinal(s.variacao)} sobre os 12 anteriores</span></div>
              <div className="kpi"><span className="rot">Crescimento por mês</span><span className="v">{brlc(s.b1)}</span><span className="d muted">R² {num(s.r2, 2)}</span></div>
            </div>
            <div>
              <p className="peq muted">Soma de 12 meses (R$) e reta de regressão</p>
              <GraficoLinhas rotulo="Soma de 12 meses e reta ajustada" series={[{ nome: 'Soma de 12 meses', valores: s.acum, cor: 'var(--s1)' }, { nome: 'Reta ajustada', valores: ajustada, cor: 'var(--muted)', tracejado: true }]} rotulos={rot12} ymin={piso} altura={220} />
            </div>
            <div>
              <p className="peq muted">Empenhado mês a mês (R$)</p>
              <GraficoColunas valores={s.serie} rotulos={lista.map(rotMes)} />
            </div>
            <p className="peq muted">Regressão linear por mínimos quadrados sobre a soma móvel de 12 meses: Ŷ = {brl(s.b0)} + {brl(s.b1)}·t.</p>
          </section>
        )}
      </div>
      <ComoLer p="tendencias" />
    </>
  );
}
