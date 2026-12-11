import type { Metadata } from 'next';
import { Prisma } from '@prisma/client';
import Link from 'next/link';
import { Cabecalho } from '@/components/Cabecalho';
import { ComoInterpretar } from '@/components/ComoInterpretar';
import { sessao } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { dataBR } from '@/lib/formato';
import ES from '@/lib/motores/estudos';

export const metadata: Metadata = { title: 'Apoio à Decisão' };

const exemplo = ES.CENARIOS.transporte;

export default async function ApoioADecisao() {
  const [s, estudos] = await Promise.all([
    sessao(),
    prisma.estudo.findMany({
      where: { tipo: 'solucao', ficticio: false },
      orderBy: { criadoEm: 'desc' },
      select: {
        id: true,
        titulo: true,
        objetivo: true,
        criadoEm: true,
        _count: { select: { participantes: { where: { julgamentos: { not: Prisma.AnyNull } } } } },
      },
    }),
  ]);

  return (
    <>
      <Cabecalho titulo="Apoio à Decisão" descricao="Compare alternativas pelo método AHP e veja o quanto o peso de cada critério muda a escolha.">
        {s?.perfil === 'gestor' && <Link className="bt pri" href="/apoio-a-decisao/novo">Novo estudo</Link>}
      </Cabecalho>

      <section className="secao" aria-labelledby="estudos-salvos">
        <div className="secao-topo"><h2 id="estudos-salvos">Estudos cadastrados</h2></div>
        {estudos.length ? (
          <ul className="linhas estudos">
            {estudos.map((estudo) => {
              const avaliacoes = estudo._count.participantes;
              return (
                <li key={estudo.id}>
                  <h3><Link href={`/apoio-a-decisao/${estudo.id}`}>{estudo.titulo}</Link></h3>
                  <span className={avaliacoes ? 'situacao ok' : 'situacao'}>{avaliacoes ? 'Resultado disponível' : 'Aguardando avaliação'}</span>
                  <p>{estudo.objetivo}</p>
                  <span className="fonte">{avaliacoes} {avaliacoes === 1 ? 'avaliação' : 'avaliações'}, criado em <time dateTime={estudo.criadoEm.toISOString()}>{dataBR(estudo.criadoEm)}</time></span>
                </li>
              );
            })}
          </ul>
        ) : <p className="vazio">{s?.perfil === 'gestor' ? 'Nenhum estudo ainda. Crie um para definir o problema e as opções que você quer comparar.' : 'Nenhum estudo ainda. Os que a equipe criar aparecem aqui.'}</p>}
      </section>

      <section className="secao" aria-labelledby="estudo-exemplo">
        <div className="secao-topo"><h2 id="estudo-exemplo">Exemplo para conhecer o método</h2></div>
        <ul className="linhas estudos">
          <li>
            <h3><Link href="/apoio-a-decisao/exemplo">{exemplo.titulo}</Link></h3>
            <span className="fonte">Dados fictícios</span>
            <p>Três soluções de transporte escolar, {exemplo.criterios.length} critérios e {exemplo.decisores.length} avaliações. Mude um peso e acompanhe o ranking.</p>
          </li>
        </ul>
      </section>
      <ComoInterpretar topicos={[
        { titulo: 'Estudos e critérios', texto: 'Cada estudo compara alternativas para um problema definido. Os critérios representam o que importa para essa decisão.' },
        { titulo: 'Leitura do resultado', texto: 'Abra um estudo para ver como as avaliações definem o peso dos critérios e a posição de cada alternativa. O exemplo de transporte escolar usa dados fictícios.' },
      ]} />
    </>
  );
}
