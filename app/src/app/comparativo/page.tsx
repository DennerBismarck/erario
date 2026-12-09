import { prisma } from '@/lib/db';
import { brl, pct, sinal } from '@/lib/formato';
import { MUNICIPIO } from '@/lib/municipio';
import { ComoLer, Serve } from '@/components/ComoLer';

const mediana = (v: number[]) => { const o = [...v].sort((a, b) => a - b); const m = o.length >> 1; return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2; };

export default async function Comparativo({ searchParams }: { searchParams: Promise<{ ano?: string; g?: string }> }) {
  const sp = await searchParams;
  const anos = (await prisma.comparativoMunicipal.findMany({ distinct: ['ano'], select: { ano: true }, orderBy: { ano: 'desc' } })).map((a) => a.ano);
  if (!anos.length) return <div className="cab"><h2>Comparativo regional</h2><p className="vazio">O comparativo depende de uma carga dos municípios da região pelo TCE-RN. Essa carga ainda está indisponível na base atual.</p></div>;
  const ano = anos.includes(Number(sp.ano)) ? Number(sp.ano) : anos[0];
  const grupo = sp.g === 'pessoal' ? 'pessoal' : 'fornecedores';
  const [regiao, ag] = await Promise.all([prisma.municipio.findMany({ orderBy: { nome: 'asc' } }), prisma.comparativoMunicipal.findMany({ where: { ano } })]);
  const comDados = new Set(ag.map((x) => x.codigoIbge));
  const munis = regiao.filter((m) => comDados.has(m.codigoIbge));
  const semDados = regiao.filter((m) => !comDados.has(m.codigoIbge));
  const proprio = munis.find((m) => m.codigoIbge === MUNICIPIO.codigoIbge);
  const eh = (m: { codigoIbge: number }) => m.codigoIbge === MUNICIPIO.codigoIbge;
  const porHab = (cod: number, f: (x: { grupo: string; categoria: string }) => boolean) => ag.filter((x) => x.codigoIbge === cod && f(x)).reduce((s, x) => s + Number(x.valor), 0) / (munis.find((m) => m.codigoIbge === cod)?.populacao || 1);
  const linhas = munis.map((m) => ({ m, total: porHab(m.codigoIbge, (x) => x.grupo === grupo), outros: grupo === 'fornecedores' ? porHab(m.codigoIbge, (x) => x.categoria === 'Outros') / (porHab(m.codigoIbge, (x) => x.grupo === 'fornecedores') || 1) : 0 })).sort((a, b) => b.total - a.total);
  const max = Math.max(...linhas.map((l) => l.total));
  const medTotal = mediana(linhas.map((l) => l.total));
  const cats = grupo === 'fornecedores' ? [...new Set(ag.filter((x) => x.grupo === 'fornecedores' && x.categoria !== 'Outros' && x.codigoIbge === proprio?.codigoIbge).sort((a, b) => Number(b.valor) - Number(a.valor)).map((x) => x.categoria))].slice(0, 10) : [];
  const ordem = [...munis].sort((a, b) => (eh(a) ? -1 : eh(b) ? 1 : b.populacao - a.populacao));
  return (
    <>
      <div className="cab"><h2>Comparativo regional</h2><p className="muted">Empenhado por habitante em {ano}: Prefeitura e fundos de Saúde e de Assistência Social de cada município da {MUNICIPIO.regiao} (IBGE)</p><Serve p="comparativo" /></div>
      <div className="lin">
        {anos.map((a) => <a key={a} className="bt" aria-current={a === ano ? "true" : undefined} href={`/comparativo?ano=${a}&g=${grupo}`}>{a}</a>)}
        <a className="bt" aria-current={grupo === 'fornecedores' ? "true" : undefined} href={`/comparativo?ano=${ano}&g=fornecedores`}>Fornecedores e serviços</a>
        <a className="bt" aria-current={grupo === 'pessoal' ? "true" : undefined} href={`/comparativo?ano=${ano}&g=pessoal`}>Pessoal e encargos</a>
      </div>
      <div className="grade">
        <section className="painel"><div className="entre"><h3>Por habitante</h3><span className="muted peq">mediana {brl(medTotal)}</span></div>
          <div className="hbarras">{linhas.map((l) => (
            <div key={l.m.codigoIbge} className="hb" data-dica={`${l.m.nome}: ${l.m.populacao.toLocaleString('pt-BR')} habitantes (IBGE ${l.m.anoPop})\n${brl(l.total)} por habitante\n${sinal(l.total / medTotal - 1, 0)} em relação à mediana`}>
              <span className="r" style={{ fontWeight: eh(l.m) ? 600 : 400 }}>{l.m.nome}</span>
              <span className="trilho"><i style={{ width: `${((l.total / max) * 100).toFixed(1)}%`, background: eh(l.m) ? 'var(--s2)' : 'var(--s1)' }} /></span>
              <span className="num">{brl(l.total).replace(/,\d\d$/, '')}</span>
            </div>
          ))}</div>
          {proprio && <p className="peq">{MUNICIPIO.nome}: {sinal((linhas.find((l) => eh(l.m))!.total) / medTotal - 1, 0)} em relação à mediana da região.</p>}
          {semDados.length > 0 && <p className="fonte">{munis.length} de {regiao.length} municípios da região com dados de {ano}. Sem dados na carga (a API do TCE-RN não os devolveu): {semDados.map((m) => m.nome).join(', ')}. Rode a carga de novo para completar.</p>}
        </section>
        {grupo === 'fornecedores' && (
          <section className="painel"><h3>Cobertura da classificação</h3>
            <div className="rolagem"><table><thead><tr><th>Município</th><th className="n">População</th><th className="n">Sem categoria</th></tr></thead>
              <tbody>{ordem.map((m) => { const l = linhas.find((x) => x.m.codigoIbge === m.codigoIbge)!; return <tr key={m.codigoIbge}><td>{m.nome}</td><td className="n">{m.populacao.toLocaleString('pt-BR')}</td><td className={`n ${l.outros > 0.15 ? 'sobe' : ''}`}>{pct(l.outros, 0)}</td></tr>; })}</tbody></table></div>
            <p className="fonte">As regras de categoria foram escritas com textos de empenhos de Caicó; onde a parcela sem categoria é alta, a comparação por categoria perde precisão.</p>
          </section>
        )}
      </div>
      {cats.length > 0 && (
        <section className="painel"><h3>Por categoria (R$ por habitante)</h3>
          <div className="rolagem"><table>
            <thead><tr><th>Categoria</th>{ordem.map((m) => <th key={m.codigoIbge} className="n" style={{ fontWeight: eh(m) ? 700 : 600 }}>{m.nome}</th>)}<th className="n">Mediana</th></tr></thead>
            <tbody>{cats.map((c) => {
              const vs = ordem.map((m) => porHab(m.codigoIbge, (x) => x.grupo === 'fornecedores' && x.categoria === c));
              const med = mediana(vs);
              return <tr key={c}><td>{c}</td>{vs.map((v, i) => <td key={i} className={`n ${i === 0 && med > 0 && v > 1.5 * med ? 'sobe' : ''}`} data-dica={i === 0 && med > 0 ? `${sinal(v / med - 1, 0)} em relação à mediana` : undefined}>{brl(v).replace(/,\d\d$/, '')}</td>)}<td className="n">{brl(med).replace(/,\d\d$/, '')}</td></tr>;
            })}</tbody>
          </table></div>
          <p className="fonte">Em vermelho, categorias em que {MUNICIPIO.nome} gasta mais de 1,5 vez a mediana da região. Diferenças podem refletir escala (num município pequeno, custos fixos se dividem por poucos habitantes), oferta regional de serviços (Caicó é polo de saúde) ou forma de contratar, e não necessariamente ineficiência.</p>
        </section>
      )}
      <p className="fonte">Fontes: TCE-RN (Anexo 14, empenhos de {ano}) e IBGE (estimativa de população de {munis[0]?.anoPop}). Valores empenhados, não necessariamente pagos.</p>
      <ComoLer p="comparativo" />
    </>
  );
}
