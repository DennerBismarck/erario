import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AvaliacaoEstudo } from '@/components/AvaliacaoEstudo';
import { Cabecalho } from '@/components/Cabecalho';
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

  return (
    <>
      <Link href="/apoio-a-decisao">Voltar aos estudos</Link>
      <Cabecalho titulo={estudo.titulo} descricao={estudo.objetivo} />
      {exemplo && <p className="fonte">Exemplo fictício para demonstração do método.</p>}
      <p className="muted">{decisores.length ? `Avaliações de ${decisores.map((d) => d.nome).join(', ')}.` : 'Aguardando a primeira avaliação.'}</p>

      {podeAvaliar && <details className="painel" open={!resultado}>
        <summary>Registrar avaliação par a par</summary>
        <AvaliacaoEstudo id={codigo} criterios={criterios} alternativas={alternativas} />
      </details>}

      {resultado && primeiro && (
        <>
          <div className="kpis">
            <div className="kpi">
              <span className="rot">{consistente && !empatou ? 'Alternativa recomendada' : 'Resultado'}</span>
              <span className="v">{!consistente ? 'Ranking provisório' : empatou ? 'Empate na liderança' : alternativas[primeiro.indice]}</span>
            </div>
            <div className="kpi"><span className="rot">Consistência dos critérios</span><span className="v">{pct(Math.max(0, resultado.grupo.cr))}</span><span className="d muted">{consistente ? 'Comparações consistentes' : 'Revise as matrizes com razão acima de 10%'}</span></div>
          </div>
          <div className="grade">
            <section className="painel">
              <h3>Ranking das alternativas</h3>
              <div className="rolagem"><table>
                <thead><tr><th>Posição</th><th>Alternativa</th><th className="n">Pontuação</th></tr></thead>
                <tbody>{resultado.sintese.ranking.map((r, i) => <tr key={r.indice}><td>{i + 1}</td><td>{alternativas[r.indice]}</td><td className="n">{pct(r.valor)}</td></tr>)}</tbody>
              </table></div>
            </section>
            <section className="painel">
              <h3>Pesos dos critérios</h3>
              <div className="rolagem"><table>
                <thead><tr><th>Critério</th><th className="n">Peso</th></tr></thead>
                <tbody>{nomes.map((c, i) => <tr key={c}><td>{c}</td><td className="n">{pct(resultado.grupo.pesos[i])}</td></tr>)}</tbody>
              </table></div>
            </section>
          </div>
          <Sensibilidade pesos={resultado.grupo.pesos} prioridades={resultado.prioridades} criterios={nomes} alternativas={alternativas} inicial={resultado.grupo.pesos.indexOf(Math.max(...resultado.grupo.pesos))} />
          <details className="painel">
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
