import { Prisma } from '@prisma/client';
import Link from 'next/link';
import { Cabecalho } from '@/components/Cabecalho';
import { ComoInterpretar } from '@/components/ComoInterpretar';
import { sessao } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { dataBR } from '@/lib/formato';
import ES from '@/lib/motores/estudos';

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
      <div className="estudos-barra">
        <Cabecalho titulo="Apoio à Decisão" descricao="Compare alternativas e veja como o peso de cada critério influencia a escolha no método AHP." />
        {s?.perfil === 'gestor' && <Link className="bt pri" href="/apoio-a-decisao/novo"><span aria-hidden="true">+</span> Novo estudo</Link>}
      </div>
      <section className="painel estudos-exemplo" aria-labelledby="estudo-exemplo">
        <div className="estudo-texto">
          <span className="badge estudo-ficticio">Exemplo fictício</span>
          <h3 id="estudo-exemplo">{exemplo.titulo}</h3>
          <p className="muted">Compare três soluções de transporte escolar e veja como o ranking muda ao ajustar o peso dos critérios.</p>
          <Link className="bt pri" href="/apoio-a-decisao/exemplo">Explorar exemplo <span aria-hidden="true">→</span></Link>
        </div>
        <dl className="estudo-indicadores">
          <div><dt>Critérios</dt><dd>{exemplo.criterios.length}</dd></div>
          <div><dt>Alternativas</dt><dd>{exemplo.alternativas.length}</dd></div>
          <div><dt>Avaliações</dt><dd>{exemplo.decisores.length}</dd></div>
        </dl>
      </section>

      <section className="estudos-salvos" aria-labelledby="estudos-salvos">
        <header className="estudo-texto">
          <h3 id="estudos-salvos">Estudos cadastrados</h3>
          <p className="muted">Abra um estudo para acompanhar as avaliações e consultar o resultado.</p>
        </header>
        {estudos.length ? (
          <ul className="estudos-lista">
            {estudos.map((estudo) => {
              const avaliacoes = estudo._count.participantes;
              return (
                <li key={estudo.id} className="painel estudo-cartao">
                  <div className="entre">
                    <span className={`badge ${avaliacoes ? 'ok' : 'estudo-pendente'}`}>{avaliacoes ? 'Resultado disponível' : 'Aguardando avaliação'}</span>
                    <span className="fonte">Criado em <time dateTime={estudo.criadoEm.toISOString()}>{dataBR(estudo.criadoEm)}</time></span>
                  </div>
                  <div className="estudo-texto">
                    <h4>{estudo.titulo}</h4>
                    <p className="muted">{estudo.objetivo}</p>
                  </div>
                  <div className="estudo-cartao-rodape">
                    <span className="fonte">{avaliacoes} {avaliacoes === 1 ? 'avaliação' : 'avaliações'}</span>
                    <Link className="bt" href={`/apoio-a-decisao/${estudo.id}`} aria-label={`Abrir estudo: ${estudo.titulo}`}>Abrir estudo <span aria-hidden="true">→</span></Link>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="painel estudos-vazio">
            <strong>Nenhum estudo cadastrado</strong>
            <p className="muted">{s?.perfil === 'gestor' ? 'Crie um estudo para definir o problema e as opções que você quer comparar.' : 'Os estudos criados pela equipe aparecerão aqui.'}</p>
          </div>
        )}
      </section>
      <ComoInterpretar topicos={[
        { titulo: 'Estudos e critérios', texto: 'Cada estudo compara alternativas para um problema definido. Os critérios representam o que importa para essa decisão.' },
        { titulo: 'Leitura do resultado', texto: 'Abra um estudo para ver como as avaliações definem o peso dos critérios e a posição de cada alternativa. O exemplo de transporte escolar usa dados fictícios.' },
      ]} />
    </>
  );
}
