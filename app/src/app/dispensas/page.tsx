import { prisma } from '@/lib/db';
import { brl, brlc, dataBR } from '@/lib/formato';
import { ComoLer, Serve } from '@/components/ComoLer';

export default async function Dispensas() {
  const [porAno, porTipo, top, lista] = await Promise.all([
    prisma.dispensa.groupBy({ by: ['ano'], _sum: { valor: true }, _count: true, orderBy: { ano: 'asc' } }),
    prisma.dispensa.groupBy({ by: ['tipoObjeto'], _sum: { valor: true }, _count: true, orderBy: { _sum: { valor: 'desc' } } }),
    prisma.$queryRaw<{ credor: string; qtd: bigint; valor: number }[]>`
      SELECT coalesce(c.nome, c.documento) AS credor, count(*) AS qtd, sum(d.valor)::float AS valor
      FROM "Dispensa" d JOIN "Credor" c ON c.id = d."credorId" WHERE c.tipo = 'PJ' GROUP BY 1 ORDER BY 3 DESC LIMIT 10`,
    prisma.dispensa.findMany({ orderBy: [{ data: 'desc' }], take: 40, include: { credor: true } }),
  ]);
  if (!porAno.length) return <div className="cab"><h2>Dispensas de licitação</h2><p className="vazio">Os termos de dispensa do TCE-RN (Anexo 38) ainda não estão disponíveis na base atual.</p></div>;
  const maxTipo = Number(porTipo[0]?._sum.valor ?? 1);
  return (
    <>
      <div className="cab"><h2>Dispensas de licitação</h2><p className="muted">Termos de dispensa informados ao TCE-RN (Anexo 38)</p><Serve p="dispensas" /></div>
      <div className="kpis">
        {porAno.map((a) => (
          <div key={a.ano} className="kpi"><span className="rot">{a.ano}</span><span className="v">{brlc(Number(a._sum.valor))}</span><span className="d muted">{a._count} termos</span></div>
        ))}
      </div>
      <div className="grade">
        <section className="painel" aria-labelledby="h-tipo">
          <h3 id="h-tipo">Por tipo de objeto</h3>
          <div className="hbarras">{porTipo.map((t) => (
            <div key={t.tipoObjeto} className="hb" data-dica={`${t.tipoObjeto}\n${brl(Number(t._sum.valor))}\n${t._count} termos`}>
              <span className="r">{t.tipoObjeto}</span><span className="trilho"><i style={{ width: `${((Number(t._sum.valor) / maxTipo) * 100).toFixed(1)}%` }} /></span><span className="num">{brlc(Number(t._sum.valor))}</span>
            </div>
          ))}</div>
        </section>
        <section className="painel" aria-labelledby="h-cred">
          <h3 id="h-cred">Empresas com maior valor dispensado</h3>
          <div className="rolagem"><table>
            <thead><tr><th>Credor</th><th className="n">Termos</th><th className="n">Valor</th></tr></thead>
            <tbody>{top.map((c) => <tr key={c.credor}><td>{c.credor}</td><td className="n">{Number(c.qtd)}</td><td className="n">{brlc(c.valor)}</td></tr>)}</tbody>
          </table></div>
        </section>
      </div>
      <section className="painel" aria-labelledby="h-lista">
        <h3 id="h-lista">Termos mais recentes</h3>
        <div className="rolagem"><table>
          <thead><tr><th>Data</th><th>Processo</th><th>Tipo</th><th>Objeto</th><th>Credor</th><th className="n">Valor</th></tr></thead>
          <tbody>{lista.map((d) => (
            <tr key={d.id}>
              <td className="n">{d.data ? dataBR(d.data) : ''}</td><td className="mono">{d.processo}</td><td className="peq">{d.tipoObjeto}</td>
              <td className="peq">{d.objeto.slice(0, 140)}{d.link && <> <a href={d.link} target="_blank" rel="noreferrer">termo</a></>}</td>
              <td className="peq">{d.credor ? (d.credor.tipo === 'PF' ? 'Pessoa física' : d.credor.nome ?? d.credor.documento) : ''}</td>
              <td className="n">{brl(Number(d.valor))}</td>
            </tr>
          ))}</tbody>
        </table></div>
        <p className="fonte">O TCE-RN não informa o fundamento legal de cada dispensa (por valor, emergência, inexigibilidade...). Por isso o Erário não aponta fracionamento de despesa com estes dados: a página só organiza o que foi informado.</p>
      </section>
      <ComoLer p="dispensas" />
    </>
  );
}
