import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Copiar, Sensibilidade } from '@/components/Sensibilidade';
import AHP from '@/lib/motores/ahp';
import { carregarEstudo } from '@/lib/estudos';
import { excluirEstudo } from '../novo/acoes';
import { brl, num, pct } from '@/lib/formato';
import { ComoLer, Serve } from '@/components/ComoLer';

type Params = Promise<{ id: string }>;
type SP = Promise<Record<string, string | string[] | undefined>>;
type Analise = { n: number; matriz: number[][]; somaColunas: number[]; normalizada: number[][]; pesos: number[]; somaPonderada: number[]; razoes: number[]; lambdaMax: number; ci: number; ri: number; cr: number };
const ABAS = [['estudo', 'Estudo'], ['resultado', 'Resultado'], ['calculo', 'Cálculo AHP'], ['justificativa', 'Justificativa']] as const;
const cor = (k: number) => `var(--s${(k % 5) + 1})`;
const badgeCR = (cr: number) => <span className={`badge ${cr <= 0.1 ? 'ok' : 'bad'}`}>{cr <= 0.1 ? '' : 'Revisar: '}CR {num(cr)}</span>;

export default async function EstudoPage({ params, searchParams }: { params: Params; searchParams: SP }) {
  const { id } = await params;
  const sp = await searchParams;
  const d = await carregarEstudo(Number(id));
  if (!d) notFound();
  const { e, r, responderam, criterios, alternativas } = d;
  const aba = (ABAS.find(([k]) => k === sp.aba)?.[0] ?? 'estudo') as (typeof ABAS)[number][0];
  const C = criterios.map((c) => c.nome);
  const A = alternativas.map((a) => a.nome);
  // priorização: em ordem de prioridade, entra cada demanda que ainda cabe no orçamento (as que não cabem são puladas)
  const plano = e.tipo === 'priorizacao' && r && e.campoCusto ? (() => {
    let usado = 0;
    return (r.sintese.ranking as { indice: number; valor: number }[]).map((x, pos) => {
      const custo = Number(alternativas[x.indice][e.campoCusto!]) || 0;
      const cabe = usado + custo <= (e.orcamento ?? 0);
      if (cabe) usado += custo;
      return { pos: pos + 1, nome: A[x.indice], valor: x.valor, custo, cabe, acumulado: usado };
    });
  })() : null;
  return (
    <>
      <div className="entre">
        <div className="cab"><h2>{e.titulo}</h2><p className="muted">{e.objetivo}</p></div>
        <Link href="/contratacao" className="peq">Todos os estudos</Link>
      </div>
      {e.ficticio && <p className="indicio">{e.contexto}</p>}
      <nav className="subnav" aria-label="Etapas do estudo">{ABAS.map(([k, nome], i) => <Link key={k} href={`/contratacao/${e.id}?aba=${k}`} aria-current={k === aba ? 'page' : undefined}><span>{i + 1}</span>{nome}</Link>)}</nav>
      <Serve p={aba} />

      {aba === 'estudo' && (
        <>
          <section className="painel">
            <div className="hier">
              <div className="nivel"><span className="rot">Objetivo</span><div className="chips"><span className="tag obj">{e.titulo}</span></div></div>
              <div className="nivel"><span className="rot">Critérios</span><div className="chips">{criterios.map((c, k) => <span key={c.nome} className="tag" title={c.descricao}><span className="ponto" style={{ background: cor(k) }} />{c.nome} <span className="tipo">{c.tipo === 'dado' ? 'dado da proposta' : 'par a par'}</span></span>)}</div></div>
              <div className="nivel"><span className="rot">Alternativas</span><div className="chips">{A.map((a) => <span key={a} className="tag">{a}</span>)}</div></div>
            </div>
            <p className="muted peq">{(C.length * C.length - C.length) / 2} comparações por participante: (n² − n)/2, com n = {C.length}.</p>
          </section>
          <section className="painel"><h3>Alternativas</h3>
            <div className="rolagem"><table>
              <thead><tr><th>Alternativa</th>{criterios.filter((c) => c.tipo === 'dado').map((c) => <th key={c.nome} className="n">{c.nome} ({c.unidade}, {c.menorEhMelhor === false ? 'maior' : 'menor'} é melhor)</th>)}</tr></thead>
              <tbody>{alternativas.map((a) => <tr key={a.nome}><td><b>{a.nome}</b>{a.nota && <><br /><span className="peq muted">{a.nota}</span></>}</td>{criterios.filter((c) => c.tipo === 'dado').map((c) => <td key={c.nome} className="n">{Number(a[c.campo!]).toLocaleString('pt-BR')}</td>)}</tr>)}</tbody>
            </table></div>
          </section>
          <section className="painel"><h3>Participantes</h3>
            <div className="rolagem"><table>
              <thead><tr><th>Participante</th><th>Situação</th><th>Link de votação</th></tr></thead>
              <tbody>{e.participantes.map((p) => {
                const i = responderam.findIndex((x) => x.id === p.id);
                return <tr key={p.id}><td>{p.nome}{p.nome !== p.papel && <span className="muted"> ({p.papel})</span>}</td><td>{p.julgamentos && r ? badgeCR(r.individuais[i].cr) : <span className="badge warn">Não votou</span>}</td><td><Link href={`/votar/${p.token}`}>Abrir votação</Link></td></tr>;
              })}</tbody>
            </table></div>
          </section>
          {!e.ficticio && (
            <form action={excluirEstudo} className="lin">
              <input type="hidden" name="id" value={e.id} />
              <label htmlFor="confirmar" className="lin peq muted"><input id="confirmar" type="checkbox" name="confirmar" value="sim" required /> Confirmo que quero excluir este estudo e os votos</label>
              <button className="bt" type="submit">Excluir estudo</button>
            </form>
          )}
        </>
      )}

      {aba === 'resultado' && (r ? (
        <>
          <section className="painel">
            <div className="vencedor">
              <div className="cab"><span className="muted peq">Solução recomendada pelo grupo</span><span className="grande">{A[r.sintese.ranking[0].indice]}</span></div>
              <div className="cab"><span className="muted peq">Pontuação</span><span className="num">{pct(r.sintese.ranking[0].valor)}</span></div>
              <div className="cab"><span className="muted peq">Consistência do grupo</span><span>{badgeCR(r.grupo.cr)}</span></div>
            </div>
          </section>
          <div className="grade">
            <section className="painel"><h3>Ranking</h3>
              <div className="barras">{r.sintese.ranking.map(({ indice, valor }: { indice: number; valor: number }) => (
                <div key={indice} className="rk"><span>{A[indice]}</span>
                  <span className="pilha" data-dica={`${A[indice]}\n` + C.map((n, k) => `${n}: ${pct(r.sintese.contribuicoes[indice][k])}`).join('\n')}>{(r.sintese.contribuicoes[indice] as number[]).map((v, k) => <i key={k} style={{ width: `${((v / r.sintese.ranking[0].valor) * 100).toFixed(2)}%`, background: cor(k) }} />)}</span>
                  <span className="num">{pct(valor)}</span></div>
              ))}</div>
              <div className="legenda">{C.map((n, k) => <span key={n}><i className="ponto" style={{ background: cor(k) }} />{n} {pct(r.grupo.pesos[k], 0)}</span>)}</div>
            </section>
            <section className="painel"><h3>Pesos por participante</h3>
              <div className="rolagem"><table>
                <thead><tr><th>Critério</th>{responderam.map((p) => <th key={p.id} className="n">{p.nome}</th>)}{responderam.length > 1 && <th className="n">Grupo</th>}</tr></thead>
                <tbody>
                  {C.map((n, k) => <tr key={n}><td>{n}</td>{(r.individuais as Analise[]).map((a, i) => <td key={i} className="n">{pct(a.pesos[k])}</td>)}{responderam.length > 1 && <td className="n"><b>{pct(r.grupo.pesos[k])}</b></td>}</tr>)}
                  <tr className="total"><td>Preferida</td>{(r.sintesesIndividuais as { ranking: { indice: number }[] }[]).map((s, i) => <td key={i} className="n">{A[s.ranking[0].indice]}</td>)}{responderam.length > 1 && <td className="n">{A[r.sintese.ranking[0].indice]}</td>}</tr>
                </tbody>
              </table></div>
            </section>
          </div>
          {plano && (
            <section className="painel"><div className="entre"><h3>Plano dentro do orçamento</h3><span className="num">{plano.filter((p) => p.cabe).length} de {plano.length} demandas, {brl(plano.filter((p) => p.cabe).reduce((s, p) => s + p.custo, 0))} de {brl(e.orcamento ?? 0)}</span></div>
              <div className="rolagem"><table><thead><tr><th className="n">Prioridade</th><th>Demanda</th><th className="n">Pontuação</th><th className="n">Custo</th><th>Situação</th></tr></thead>
                <tbody>{plano.map((p) => <tr key={p.nome}><td className="n">{p.pos}º</td><td>{p.nome}</td><td className="n">{pct(p.valor)}</td><td className="n">{brl(p.custo)}</td><td>{p.cabe ? <span className="badge ok">Cabe no orçamento</span> : <span className="badge warn">Fica para depois</span>}</td></tr>)}</tbody></table></div>
              <p className="fonte">Em ordem de prioridade (AHP), entra cada demanda que ainda cabe no saldo; as que não cabem ficam para depois e as seguintes, mais baratas, ainda podem entrar.</p>
            </section>
          )}
          <Sensibilidade pesos={r.grupo.pesos} prioridades={r.prioridades} criterios={C} alternativas={A} inicial={melhorCriterio(r.grupo.pesos, r.prioridades)} />
        </>
      ) : <p className="vazio">Nenhum participante votou ainda.</p>)}

      {aba === 'calculo' && r && <Calculo sel={String(sp.m ?? 'grupo')} e={e.id} r={r} C={C} A={A} criterios={criterios} nomes={responderam.map((p) => p.nome)} />}

      {aba === 'justificativa' && r && (() => {
        const texto = justificativa(e.objetivo, e.ficticio, criterios, alternativas, responderam.map((p) => `${p.nome}`), r) + (plano ? `\n\nPlano dentro do orçamento de ${brl(e.orcamento ?? 0)}\n${plano.filter((p) => p.cabe).map((p) => `${p.pos}º ${p.nome}: ${brl(p.custo)}`).join('\n')}` : '');
        return (<><Copiar texto={texto} /><article className="doc">{texto.split('\n\n').map((bloco, i) => {
          const [titulo, ...resto] = bloco.split('\n');
          return i === 0 ? <header key={i}><h2>{titulo}</h2><span className="muted">{resto.join(' ')}</span></header> : <div key={i}><h3>{titulo}</h3>{resto.map((l, j) => <p key={j}>{l}</p>)}</div>;
        })}</article></>);
      })()}
      <ComoLer p={aba} />
    </>
  );
}

function melhorCriterio(pesos: number[], prioridades: number[][]) {
  let melhor = { k: 0, d: Infinity };
  pesos.forEach((w, k) => (AHP.sensibilidade(pesos, prioridades, k, 100).viradas as { x: number }[]).forEach((v) => { const d = Math.abs(v.x - w); if (d < melhor.d) melhor = { k, d }; }));
  return melhor.k;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function Calculo({ sel, e, r, C, A, criterios, nomes }: { sel: string; e: number; r: any; C: string[]; A: string[]; criterios: { nome: string; tipo: string; unidade?: string; menorEhMelhor?: boolean }[]; nomes: string[] }) {
  const opcoes: [string, string][] = [['grupo', nomes.length > 1 ? 'Critérios: grupo (média geométrica)' : `Critérios: ${nomes[0]}`], ...(nomes.length > 1 ? nomes.map((n, i) => [`dec-${i}`, `Critérios: ${n}`] as [string, string]) : []), ...criterios.map((c, k) => [`alt-${k}`, `Alternativas no critério ${c.nome}`] as [string, string])];
  let an: Analise | null = null, rot = C, local: { tipo: string; valores?: number[]; pesos: number[] } | null = null;
  if (sel.startsWith('dec-')) an = r.individuais[+sel.slice(4)];
  else if (sel.startsWith('alt-')) { local = r.locais[+sel.slice(4)]; rot = A; if (local!.tipo === 'par') an = local as unknown as Analise; }
  else an = r.grupo;
  const inteiros = sel !== 'grupo' || nomes.length === 1;
  const cel = (v: number) => (inteiros ? AHP.formatarJulgamento(v) : num(v));
  return (
    <>
      <p className="muted">Mesmo procedimento dos slides da Semana 09.</p>
      <div className="subnav">{opcoes.map(([k, t]) => <Link key={k} href={`/contratacao/${e}?aba=calculo&m=${k}`} aria-current={k === sel ? 'page' : undefined}>{t}</Link>)}</div>
      {local && local.tipo === 'dado' && (
        <section className="painel passo"><h3><span className="num">dado</span>Critério quantitativo: {criterios[+sel.slice(4)].nome} ({criterios[+sel.slice(4)].unidade})</h3>
          {criterios[+sel.slice(4)].menorEhMelhor
            ? <p className="muted">Menor é melhor: a prioridade é 1/valor, normalizada para somar 1.</p>
            : <p className="muted">Maior é melhor: a prioridade é o valor, normalizado para somar 1.</p>}
          <div className="rolagem"><table><thead><tr><th>Alternativa</th><th className="n">Valor</th>{criterios[+sel.slice(4)].menorEhMelhor && <th className="n">1 / valor</th>}<th className="n">Prioridade</th></tr></thead>
            <tbody>{A.map((n, a) => <tr key={n}><td>{n}</td><td className="n">{String(local!.valores![a]).replace('.', ',')}</td>{criterios[+sel.slice(4)].menorEhMelhor && <td className="n">{num(1 / local!.valores![a], 4)}</td>}<td className="n dest">{num(local!.pesos[a])}</td></tr>)}</tbody></table></div>
        </section>
      )}
      {an && (
        <>
          <section className="painel passo"><h3><span className="num">1</span>Matriz de comparação par a par</h3>
            <div className="rolagem"><table><thead><tr><th />{rot.map((x) => <th key={x} className="n">{x}</th>)}</tr></thead><tbody>
              {an.matriz.map((l, i) => <tr key={i}><td><b>{rot[i]}</b></td>{l.map((v, j) => <td key={j} className="n">{cel(v)}</td>)}</tr>)}
              <tr className="total"><td>Soma da coluna</td>{an.somaColunas.map((v, j) => <td key={j} className="n">{num(v)}</td>)}</tr></tbody></table></div></section>
          <section className="painel passo"><h3><span className="num">2</span>Normalização e vetor de prioridades</h3>
            <div className="rolagem"><table><thead><tr><th />{rot.map((x) => <th key={x} className="n">{x}</th>)}<th className="n">Prioridade</th></tr></thead><tbody>
              {an.normalizada.map((l, i) => <tr key={i}><td><b>{rot[i]}</b></td>{l.map((v, j) => <td key={j} className="n">{num(v)}</td>)}<td className="n dest">{num(an!.pesos[i])}</td></tr>)}</tbody></table></div></section>
          <section className="painel passo"><h3><span className="num">3</span>Verificação de consistência</h3>
            <div className="formula">λmax = {num(an.razoes.reduce((s, v) => s + v, 0))} / {an.n} = {num(an.lambdaMax)}</div>
            <div className="formula">CI = (λmax − n) / (n − 1) = ({num(an.lambdaMax)} − {an.n}) / {an.n - 1} = {num(an.ci)}</div>
            <div className="formula">CR = CI / RI = {num(an.ci)} / {num(an.ri, 2)} = {num(an.cr)} {an.cr <= 0.1 ? '≤ 0,10, consistente' : '> 0,10, revisar julgamentos'}</div></section>
        </>
      )}
    </>
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function justificativa(objetivo: string, ficticio: boolean, criterios: { nome: string; tipo?: string; campo?: string; unidade?: string }[], alternativas: { nome: string; nota?: string; [k: string]: unknown }[], nomes: string[], r: any) {
  const A = alternativas.map((a) => a.nome);
  const viradas: string[] = [];
  criterios.forEach((c, k) => (AHP.sensibilidade(r.grupo.pesos, r.prioridades, k, 200).viradas as { x: number; de: number; para: number }[]).forEach((v) => viradas.push(v.x > r.grupo.pesos[k] ? `Se ${c.nome} pesasse mais de ${pct(v.x, 0)}, ${A[v.para]} passaria à frente de ${A[v.de]}.` : `Se ${c.nome} pesasse menos de ${pct(v.x, 0)}, ${A[v.de]} passaria à frente de ${A[v.para]}.`)));
  return [
    `Levantamento de mercado e justificativa da solução\nLei 14.133/2021, art. 18, §1º, V${ficticio ? '. Exemplo fictício.' : ''}`,
    `Problema\n${objetivo}.`,
    `Alternativas analisadas\n${alternativas.map((a) => { const dados = criterios.filter((c) => c.tipo === 'dado' && c.campo).map((c) => `${c.nome.toLowerCase()} ${Number(a[c.campo!]).toLocaleString('pt-BR')} ${c.unidade ?? ''}`.trim()); return `${a.nome}${dados.length ? `: ${dados.join('; ')}` : ''}${a.nota ? `. ${a.nota}` : ''}.`; }).join('\n')}`,
    `Método\nProcesso de Análise Hierárquica (AHP), com comparações par a par na escala de Saaty, agregação dos julgamentos por média geométrica e razão de consistência máxima de 0,10.`,
    `Participantes\n${nomes.map((n, i) => `${n} (CR ${num(r.individuais[i].cr)})`).join('\n')}`,
    `Pesos dos critérios definidos pelo grupo (CR ${num(r.grupo.cr)})\n${criterios.map((c, k) => `${c.nome}: ${pct(r.grupo.pesos[k])}`).join('\n')}`,
    `Resultado\n${(r.sintese.ranking as { indice: number; valor: number }[]).map((x, p) => `${p + 1}º ${A[x.indice]}, ${pct(x.valor)}`).join('\n')}`,
    `Análise de sensibilidade\n${viradas.length ? viradas.join('\n') : 'Nenhuma variação isolada de peso troca a solução líder.'}`,
    `Conclusão\nPelos critérios e pesos acima, a solução mais vantajosa é ${A[r.sintese.ranking[0].indice]}. A decisão cabe à autoridade competente.`,
  ].join('\n\n');
}
