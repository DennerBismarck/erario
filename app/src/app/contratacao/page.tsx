import Link from 'next/link';
import { prisma } from '@/lib/db';
import { carregarEstudo } from '@/lib/estudos';
import { pct } from '@/lib/formato';
import { ComoLer, Serve } from '@/components/ComoLer';

export default async function Contratacao() {
  const ids = await prisma.estudo.findMany({ select: { id: true }, orderBy: { id: 'asc' } });
  const estudos = (await Promise.all(ids.map((x) => carregarEstudo(x.id)))).filter((x) => x !== null);
  return (
    <>
      <div className="entre"><div className="cab"><h2>Estudos de contratação</h2><p className="muted">Escolha da solução no estudo técnico preliminar (Lei 14.133/2021, art. 18, §1º, V), com o método AHP</p><Serve p="contratacao" /></div><Link className="bt pri" href="/contratacao/novo">Novo estudo</Link></div>
      <div className="pessoas">{estudos.map(({ e, r, responderam, alternativas }) => (
        <Link key={e.id} href={`/contratacao/${e.id}`} className="pessoa" style={{ textDecoration: 'none', color: 'inherit' }}>
          <b>{e.titulo}</b>
          <span className="muted peq">{e.objetivo}</span>
          <div className="lin">{e.ficticio && <span className="badge warn">Exemplo fictício</span>}<span className="badge ok">{responderam.length} de {e.participantes.length} votaram</span></div>
          {r && <span className="peq">Recomendada: <b>{alternativas[r.sintese.ranking[0].indice].nome}</b> ({pct(r.sintese.ranking[0].valor)})</span>}
        </Link>
      ))}</div>
      <p className="fonte">O AHP apoia a escolha do tipo de solução na fase de planejamento. Ele não julga propostas de licitação, que seguem os critérios objetivos do edital (Lei 14.133/2021, arts. 5º e 33).</p>
      <ComoLer p="contratacao" />
    </>
  );
}
