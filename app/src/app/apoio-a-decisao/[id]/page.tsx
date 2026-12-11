import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AvaliacaoEstudo } from '@/components/AvaliacaoEstudo';
import { ComoInterpretar } from '@/components/ComoInterpretar';
import { Sensibilidade } from '@/components/Sensibilidade';
import { sessao } from '@/lib/auth';
import { carregarEstudo, carregarExemplo, type Analise } from '@/lib/estudos';
import { num, pct } from '@/lib/formato';

function Matriz({ titulo, nomes, dados, pesos }: { titulo: string; nomes: string[]; dados: number[][]; pesos?: number[] }) {
  return (
    <div className="rolagem">
      <table>
        <caption>{titulo}</caption>
        <thead><tr><th scope="col">Item</th>{nomes.map((nome) => <th scope="col" className="n" key={nome}>{nome}</th>)}{pesos && <th scope="col" className="n">Prioridade</th>}</tr></thead>
        <tbody>{dados.map((linha, i) => (
          <tr key={nomes[i]}><th scope="row">{nomes[i]}</th>{linha.map((valor, j) => <td className="n" key={nomes[j]}>{num(valor)}</td>)}{pesos && <td className="n">{pct(pesos[i])}</td>}</tr>
        ))}</tbody>
      </table>
    </div>
  );
}

function Calculo({ nomes, analise }: { nomes: string[]; analise: Analise }) {
  return (
    <>
      <Matriz titulo="Matriz de comparação" nomes={nomes} dados={analise.matriz} />
      <Matriz titulo="Matriz normalizada e vetor de prioridades" nomes={nomes} dados={analise.normalizada} pesos={analise.pesos} />
    </>
  );
}

export default async function EstudoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const codigo = Number(id);
  const s = await sessao();
  const estudo = id === 'exemplo' ? carregarExemplo()
    : Number.isInteger(codigo) && codigo > 0 && codigo <= 2147483647 ? await carregarEstudo(codigo) : null;
  if (!estudo) notFound();
  const { criterios, resultado, exemplo, decisores } = estudo;
  const nomes = criterios.map((c) => c.nome);
  const alternativas = estudo.alternativas.map((a) => a.nome);
  const podeAvaliar = s?.perfil === 'gestor' && !exemplo;
  const consistente = resultado && resultado.grupo.cr <= 0.1 &&
    resultado.individuais.every((m) => m.cr <= 0.1) &&
    resultado.locais.every((m) => m.tipo !== 'par' || m.cr <= 0.1);
  const primeiro = resultado?.sintese.ranking[0];
  const empatou = primeiro && Math.abs(primeiro.valor - (resultado?.sintese.ranking[1]?.valor ?? 0)) <= 1e-9;
  const recomendado = consistente && !empatou;

  return (
    <>
      <Link className="estudo-voltar" href="/apoio-a-decisao"><span aria-hidden="true">←</span> Voltar aos estudos</Link>
      <header className="painel estudos-exemplo estudo-cabecalho">
        <div className="estudo-texto">
          {exemplo && <span className="badge estudo-ficticio">Exemplo fictício</span>}
          <h2>{estudo.titulo}</h2>
          <p className="muted">{estudo.objetivo}</p>
        </div>
        <dl className="estudo-indicadores">
          <div><dt>Critérios</dt><dd>{criterios.length}</dd></div>
          <div><dt>Alternativas</dt><dd>{alternativas.length}</dd></div>
          <div><dt>Avaliações</dt><dd>{decisores.length}</dd></div>
        </dl>
        {decisores.length > 0 && <p className="muted estudo-participantes"><strong>Quem avaliou</strong> {decisores.map((d) => d.nome).join(' · ')}</p>}
      </header>

      {!resultado && (
        <section className="painel" aria-labelledby="estudo-pendente">
          <div className="estudo-texto">
            <h3 id="estudo-pendente">Aguardando a primeira avaliação</h3>
            <p className="muted">O ranking e os pesos dos critérios aparecem após o registro das primeiras comparações.</p>
          </div>
          <dl className="resumo estudo-opcoes">
            <div><dt>Critérios</dt><dd>{nomes.join(' · ')}</dd></div>
            <div><dt>Alternativas</dt><dd>{alternativas.join(' · ')}</dd></div>
          </dl>
        </section>
      )}

      {podeAvaliar && <details className="painel estudo-secao" open={!resultado}>
        <summary>Registrar avaliação par a par</summary>
        <AvaliacaoEstudo id={codigo} criterios={criterios} alternativas={alternativas} />
      </details>}

      {resultado && primeiro && (
        <>
          <div className="grade estudo-resultados">
            <section className="painel" aria-labelledby="estudo-ranking">
              <div className="estudo-texto">
                <h3 id="estudo-ranking">Ranking das alternativas</h3>
                <p className="muted">Pontuação obtida por cada opção nas comparações.</p>
              </div>
              <div className="estudo-destaque">
                {recomendado ? <><span className="fonte">Alternativa recomendada</span><strong>{alternativas[primeiro.indice]}</strong></>
                  : <strong>{consistente ? 'Empate na liderança' : 'Ranking provisório'}</strong>}
              </div>
              <ol className="estudo-pontuacoes" role="list">
                {resultado.sintese.ranking.map((r, i) => (
                  <li key={r.indice}>
                    <span className="estudo-posicao">{i + 1}º</span>
                    <span>{alternativas[r.indice]}</span>
                    <strong className="num">{pct(r.valor)}</strong>
                    <span className="estudo-medida" aria-hidden="true"><span style={{ width: `${r.valor * 100}%` }} /></span>
                  </li>
                ))}
              </ol>
            </section>
            <section className="painel" aria-labelledby="estudo-pesos">
              <div className="estudo-texto">
                <h3 id="estudo-pesos">Pesos dos critérios</h3>
                <p className="muted">Quanto maior o peso, maior a influência do critério na escolha.</p>
              </div>
              <dl className="estudo-pesos">
                {nomes.map((nome, i) => ({ nome, peso: resultado.grupo.pesos[i] })).sort((a, b) => b.peso - a.peso).map(({ nome, peso }) => (
                  <div key={nome}>
                    <dt>{nome}</dt>
                    <dd className="num">{pct(peso)}
                      <span className="estudo-medida" aria-hidden="true"><span style={{ width: `${peso * 100}%` }} /></span>
                    </dd>
                  </div>
                ))}
              </dl>
              <div className="estudo-consistencia estudo-texto">
                <div className="entre">
                  <strong>Consistência dos critérios</strong>
                  <span className="num">{pct(Math.max(0, resultado.grupo.cr))}</span>
                </div>
                <p className="fonte">{consistente ? 'As comparações estão dentro do limite de 10%.' : 'Revise as matrizes com razão de consistência acima de 10%.'}</p>
              </div>
            </section>
          </div>
          <Sensibilidade pesos={resultado.grupo.pesos} prioridades={resultado.prioridades} criterios={nomes} alternativas={alternativas} inicial={resultado.grupo.pesos.indexOf(Math.max(...resultado.grupo.pesos))} />
          <details className="painel estudo-secao">
            <summary>Demonstrar cálculo AHP</summary>
            <p>Cada coluna é dividida pela sua soma. A média das linhas fornece as prioridades. Avaliações em grupo são combinadas por média geométrica dos julgamentos.</p>
            <h4>Critérios</h4>
            <Calculo nomes={nomes} analise={resultado.grupo} />
            <p className="fonte">{resultado.individuais.map((m, i) => `${decisores[i].nome}: ${pct(Math.max(0, m.cr))}`).join(' · ')}</p>
            {resultado.locais.map((m, i) => (
              <div className="campos" key={nomes[i]}>
                <h4>{nomes[i]}</h4>
                {m.tipo === 'par' ? <><Calculo nomes={alternativas} analise={m} /><p className="fonte">Razão de consistência de {pct(Math.max(0, m.cr))}.</p></>
                  : <p>Prioridades normalizadas dos dados: {alternativas.map((a, j) => `${a} ${pct(m.pesos[j])}`).join(' · ')}.</p>}
              </div>
            ))}
          </details>
        </>
      )}
      <ComoInterpretar topicos={[
        { titulo: 'Ranking e pesos', texto: 'A pontuação resume o desempenho da alternativa segundo as comparações registradas. Quanto maior o peso de um critério, maior sua influência sobre o ranking.' },
        { titulo: 'Consistência', texto: 'A razão de consistência mostra se as comparações são coerentes entre si. Revise as matrizes que ultrapassarem 10% antes de usar o ranking como recomendação.' },
        { titulo: 'Sensibilidade', texto: 'Altere o peso de um critério no gráfico. Se a liderança mudar com uma alteração pequena, a recomendação depende mais das prioridades escolhidas.' },
      ]} />
    </>
  );
}
