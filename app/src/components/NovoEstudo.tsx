'use client';
/* Criação de estudo de contratação (AHP): critérios, alternativas, avaliação e participantes. */
import { useState, useTransition } from 'react';
import AHP from '@/lib/motores/ahp';
import { criarEstudo, type NovoEstudoDados } from '@/app/contratacao/novo/acoes';

type Crit = { nome: string; descricao: string; tipo: 'par' | 'dado'; menorEhMelhor: boolean; unidade: string };
type Alt = { nome: string; nota: string };
const paraValor = (s: number) => (s < 0 ? 1 - s : 1 / (1 + s));
const paraSlider = (v: number) => (v >= 1 ? -(Math.round(v) - 1) : Math.round(1 / v) - 1);
const campo = { background: 'var(--surface-2)', border: '1px solid var(--line)', borderRadius: 8, padding: '6px 10px', minWidth: 0, width: '100%' } as const;

export function NovoEstudo() {
  const [tipo, setTipo] = useState<'solucao' | 'priorizacao'>('solucao');
  const [orcamento, setOrcamento] = useState('');
  const [custoIdx, setCustoIdx] = useState(0);
  const [titulo, setTitulo] = useState('');
  const [objetivo, setObjetivo] = useState('');
  const [crits, setCrits] = useState<Crit[]>([
    { nome: 'Custo', descricao: 'Custo total estimado', tipo: 'dado', menorEhMelhor: true, unidade: 'R$' },
    { nome: 'Qualidade', descricao: 'Qualidade técnica da solução', tipo: 'par', menorEhMelhor: true, unidade: '' },
  ]);
  const [alts, setAlts] = useState<Alt[]>([{ nome: '', nota: '' }, { nome: '', nota: '' }]);
  const [valores, setValores] = useState<Record<number, Record<number, string>>>({});
  const [aval, setAval] = useState<Record<number, Record<string, number>>>({});
  const [parts, setParts] = useState([{ nome: '', papel: '' }]);
  const [erro, setErro] = useState('');
  const [enviando, iniciar] = useTransition();
  const nA = alts.length;
  const pares = AHP.pares(nA) as [number, number][];
  const julg = (k: number) => Object.fromEntries(pares.map(([i, j]) => [`${i}-${j}`, aval[k]?.[`${i}-${j}`] ?? 1]));
  const cr = (k: number) => (nA > 2 ? (AHP.analisarMatriz(AHP.montarMatriz(nA, julg(k))) as { cr: number }).cr : 0);
  const nomeAlt = (i: number) => alts[i].nome || `Alternativa ${i + 1}`;
  const upd = <T,>(arr: T[], set: (v: T[]) => void, i: number, patch: Partial<T>) => set(arr.map((x, j) => (j === i ? { ...x, ...patch } : x)));

  function enviar() {
    const dados: NovoEstudoDados = {
      tipo, orcamento: Number(orcamento.replace(/\./g, '').replace(',', '.')), custoIdx, titulo, objetivo, criterios: tipo === 'priorizacao' ? crits.map((c) => ({ ...c, tipo: 'dado' as const })) : crits, alternativas: alts,
      valores: Object.fromEntries(crits.map((c, k) => [k, alts.map((_, a) => Number(String(valores[k]?.[a] ?? '').replace(/\./g, '').replace(',', '.')))])),
      avaliacao: Object.fromEntries(crits.map((c, k) => [k, c.tipo === 'par' ? julg(k) : {}])),
      participantes: parts,
    };
    iniciar(async () => { const r = await criarEstudo(dados); if (r && !r.ok) setErro(r.erro); });
  }

  return (
    <form className="grade" style={{ gridTemplateColumns: '1fr' }} onSubmit={(e) => { e.preventDefault(); enviar(); }}>
      <section className="painel"><h3>1. Objetivo</h3>
        <div className="filtros">
          <label htmlFor="n-tipo">Tipo de estudo<select id="n-tipo" value={tipo} onChange={(e) => setTipo(e.target.value as 'solucao' | 'priorizacao')}><option value="solucao">Escolha da solução (ETP)</option><option value="priorizacao">Priorização do plano de contratações</option></select></label>
          {tipo === 'priorizacao' && <label htmlFor="n-orc">Orçamento disponível (R$)<input id="n-orc" style={campo} inputMode="decimal" value={orcamento} onChange={(e) => setOrcamento(e.target.value)} placeholder="ex.: 2.500.000" required /></label>}
          {tipo === 'priorizacao' && <label htmlFor="n-custo">Critério que é o custo<select id="n-custo" value={custoIdx} onChange={(e) => setCustoIdx(+e.target.value)}>{crits.map((c, k) => <option key={k} value={k}>{c.nome || `Critério ${k + 1}`}</option>)}</select></label>}
          <label htmlFor="n-titulo">Título<input id="n-titulo" style={campo} value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="ex.: Coleta de resíduos a partir de 2027" required /></label>
          <label htmlFor="n-obj" style={{ gridColumn: 'span 2' }}>Objetivo<input id="n-obj" style={campo} value={objetivo} onChange={(e) => setObjetivo(e.target.value)} placeholder="ex.: Escolher a solução para a coleta de resíduos" required /></label>
        </div>
      </section>

      <section className="painel"><h3>2. Critérios</h3>
        {crits.map((c, k) => (
          <div key={k} className="filtros">
            <label htmlFor={`c-nome-${k}`}>Nome<input id={`c-nome-${k}`} style={campo} value={c.nome} onChange={(e) => upd(crits, setCrits, k, { nome: e.target.value })} required /></label>
            <label htmlFor={`c-desc-${k}`}>O que mede<input id={`c-desc-${k}`} style={campo} value={c.descricao} onChange={(e) => upd(crits, setCrits, k, { descricao: e.target.value })} /></label>
            {tipo === 'solucao' && <label htmlFor={`c-tipo-${k}`}>Como avaliar<select id={`c-tipo-${k}`} value={c.tipo} onChange={(e) => upd(crits, setCrits, k, { tipo: e.target.value as Crit['tipo'] })}><option value="dado">Valor numérico</option><option value="par">Comparação par a par</option></select></label>}
            {(c.tipo === 'dado' || tipo === 'priorizacao') && <label htmlFor={`c-dir-${k}`}>Melhor é<select id={`c-dir-${k}`} value={c.menorEhMelhor ? 'menor' : 'maior'} onChange={(e) => upd(crits, setCrits, k, { menorEhMelhor: e.target.value === 'menor' })}><option value="menor">Menor</option><option value="maior">Maior</option></select></label>}
            {(c.tipo === 'dado' || tipo === 'priorizacao') && <label htmlFor={`c-un-${k}`}>Unidade<input id={`c-un-${k}`} style={campo} value={c.unidade} onChange={(e) => upd(crits, setCrits, k, { unidade: e.target.value })} placeholder="R$, dias, km" /></label>}
            <div className="botoes"><button type="button" className="bt" disabled={crits.length <= 2} onClick={() => setCrits(crits.filter((_, j) => j !== k))}>Remover</button></div>
          </div>
        ))}
        <div><button type="button" className="bt" disabled={crits.length >= 7} onClick={() => setCrits([...crits, { nome: '', descricao: '', tipo: 'par', menorEhMelhor: true, unidade: '' }])}>Adicionar critério</button></div>
      </section>

      <section className="painel"><h3>3. {tipo === 'priorizacao' ? 'Demandas' : 'Alternativas'}</h3>
        {alts.map((a, i) => (
          <div key={i} className="filtros">
            <label htmlFor={`a-nome-${i}`}>Nome<input id={`a-nome-${i}`} style={campo} value={a.nome} onChange={(e) => upd(alts, setAlts, i, { nome: e.target.value })} placeholder="ex.: Frota própria" required /></label>
            <label htmlFor={`a-nota-${i}`} style={{ gridColumn: 'span 2' }}>Descrição<input id={`a-nota-${i}`} style={campo} value={a.nota} onChange={(e) => upd(alts, setAlts, i, { nota: e.target.value })} /></label>
            {crits.map((c, k) => (c.tipo === 'dado' || tipo === 'priorizacao') && (
              <label key={k} htmlFor={`v-${k}-${i}`}>{c.nome || `Critério ${k + 1}`}{c.unidade ? ` (${c.unidade})` : ''}<input id={`v-${k}-${i}`} style={campo} inputMode="decimal" value={valores[k]?.[i] ?? ''} onChange={(e) => setValores({ ...valores, [k]: { ...valores[k], [i]: e.target.value } })} required /></label>
            ))}
            <div className="botoes"><button type="button" className="bt" disabled={alts.length <= 2} onClick={() => { setAlts(alts.filter((_, j) => j !== i)); setAval({}); setValores({}); }}>Remover</button></div>
          </div>
        ))}
        <div><button type="button" className="bt" disabled={alts.length >= (tipo === 'priorizacao' ? 30 : 6)} onClick={() => { setAlts([...alts, { nome: '', nota: '' }]); setAval({}); }}>Adicionar alternativa</button></div>
      </section>

      {tipo === 'solucao' && crits.some((c) => c.tipo === 'par') && (
        <section className="painel"><h3>4. Avaliação técnica das alternativas</h3>
          {crits.map((c, k) => c.tipo === 'par' && (
            <div key={k} className="passo">
              <div className="entre"><b>{c.nome || `Critério ${k + 1}`}</b><span className={`badge ${cr(k) <= 0.1 ? 'ok' : 'bad'}`}>{cr(k) <= 0.1 ? '' : 'Revisar: '}CR {cr(k).toFixed(3).replace('.', ',')}</span></div>
              {pares.map(([i, j]) => (
                <div key={`${i}-${j}`} className="q">
                  <div className="lados"><span>{nomeAlt(i)}</span><span>{nomeAlt(j)}</span></div>
                  <input type="range" min={-8} max={8} step={1} aria-label={`${c.nome}: ${nomeAlt(i)} contra ${nomeAlt(j)}`} value={paraSlider(julg(k)[`${i}-${j}`])} onChange={(e) => setAval({ ...aval, [k]: { ...julg(k), [`${i}-${j}`]: paraValor(+e.target.value) } })} />
                </div>
              ))}
            </div>
          ))}
        </section>
      )}

      <section className="painel"><h3>{tipo === 'solucao' && crits.some((c) => c.tipo === 'par') ? 5 : 4}. Participantes</h3>
        <p className="peq muted">Cada participante recebe um link para comparar os critérios. O resultado do grupo usa a média geométrica dos votos.</p>
        {parts.map((p, i) => (
          <div key={i} className="filtros">
            <label htmlFor={`p-nome-${i}`}>Nome<input id={`p-nome-${i}`} style={campo} value={p.nome} onChange={(e) => upd(parts, setParts, i, { nome: e.target.value })} required /></label>
            <label htmlFor={`p-papel-${i}`}>Papel<input id={`p-papel-${i}`} style={campo} value={p.papel} onChange={(e) => upd(parts, setParts, i, { papel: e.target.value })} placeholder="ex.: Secretário de Obras" required /></label>
            <div className="botoes"><button type="button" className="bt" disabled={parts.length <= 1} onClick={() => setParts(parts.filter((_, j) => j !== i))}>Remover</button></div>
          </div>
        ))}
        <div><button type="button" className="bt" disabled={parts.length >= 12} onClick={() => setParts([...parts, { nome: '', papel: '' }])}>Adicionar participante</button></div>
      </section>

      <div className="lin">
        <button className="bt pri" type="submit" disabled={enviando}>{enviando ? 'Criando...' : 'Criar estudo'}</button>
        {erro && <span className="badge bad" role="alert">{erro}</span>}
      </div>
    </form>
  );
}
