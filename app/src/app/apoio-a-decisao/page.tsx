import Link from 'next/link';
import { Cabecalho } from '@/components/Cabecalho';
import { ComoInterpretar } from '@/components/ComoInterpretar';
import { sessao } from '@/lib/auth';
import { prisma } from '@/lib/db';

export default async function ApoioADecisao() {
  const [s, estudos] = await Promise.all([
    sessao(),
    prisma.estudo.findMany({
      where: { tipo: 'solucao', ficticio: false },
      orderBy: { criadoEm: 'desc' },
      select: { id: true, titulo: true, objetivo: true },
    }),
  ]);

  return (
    <>
      <Cabecalho titulo="Apoio à Decisão" descricao="Compare critérios e alternativas para orientar uma escolha com o método AHP." />
      {s?.perfil === 'gestor' && <div><Link className="bt pri" href="/apoio-a-decisao/novo">Novo estudo</Link></div>}
      <section className="painel">
        <h3>Estudos</h3>
        <ul className="estudos-lista">
          <li><Link href="/apoio-a-decisao/exemplo">Transporte escolar rural</Link><p className="muted">Exemplo fictício com avaliações em grupo.</p></li>
          {estudos.map((e) => <li key={e.id}><Link href={`/apoio-a-decisao/${e.id}`}>{e.titulo}</Link><p className="muted">{e.objetivo}</p></li>)}
        </ul>
      </section>
      <ComoInterpretar topicos={[
        { titulo: 'Estudos e critérios', texto: 'Cada estudo compara alternativas para um problema definido. Os critérios representam o que importa para essa decisão.' },
        { titulo: 'Leitura do resultado', texto: 'Abra um estudo para ver como as avaliações definem o peso dos critérios e a posição de cada alternativa. O exemplo de transporte escolar usa dados fictícios.' },
      ]} />
    </>
  );
}
