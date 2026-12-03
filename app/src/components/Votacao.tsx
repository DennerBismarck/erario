'use client';
/* Votação par a par na escala de Saaty, com pesos e consistência calculados na hora (motor ahp.js). */
import Link from 'next/link';
import { useState, useTransition } from 'react';
import AHP from '@/lib/motores/ahp';
import { salvarVoto } from '@/app/votar/[token]/acoes';

const DESC: Record<number, string> = { 1: 'igual importância', 2: 'entre igual e moderada', 3: 'moderadamente mais importante', 4: 'entre moderada e forte', 5: 'mais importante', 6: 'entre forte e muito forte', 7: 'muito mais importante', 8: 'entre muito forte e extrema', 9: 'extremamente mais importante' };
const paraValor = (s: number) => (s < 0 ? 1 - s : 1 / (1 + s));
const paraSlider = (v: number) => (v >= 1 ? -(Math.round(v) - 1) : Math.round(1 / v) - 1);
const pct = (x: number) => (x * 100).toFixed(1).replace('.', ',') + '%';
const cor = (k: number) => `var(--s${(k % 5) + 1})`;

export function Votacao({ token, criterios, inicial, estudoId }: { token: string; criterios: string[]; inicial: Record<string, number> | null; estudoId: number }) {
  const pares = AHP.pares(criterios.length) as [number, number][];
  const [j, setJ] = useState<Record<string, number>>(() => inicial ?? Object.fromEntries(pares.map(([a, b]) => [`${a}-${b}`, 1])));
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  const [enviando, iniciar] = useTransition();
  const an = AHP.analisarMatriz(AHP.montarMatriz(criterios.length, j)) as { pesos: number[]; cr: number; consistente: boolean };
  const diag = an.consistente ? [] : (AHP.diagnosticarInconsistencia(an, 2) as { i: number; j: number; atual: number; sugerido: number }[]);
  const leitura = (a: number, b: number, v: number) => {
    if (Math.abs(v - 1) < 1e-9) return <><b>{criterios[a]}</b> e <b>{criterios[b]}</b> têm igual importância</>;
    const [fav, outro, n] = v > 1 ? [criterios[a], criterios[b], Math.round(v)] : [criterios[b], criterios[a], Math.round(1 / v)];
    return <><b>{fav}</b> é {DESC[n]} que {outro} <span className="mono">({n})</span></>;
  };
  return (
    <div className="grade">
      <div className="celular">
        <span className="barra" aria-hidden="true" />
        <p className="muted">O que pesa mais para você?</p>
        {pares.map(([a, b]) => {
          const k = `${a}-${b}`;
          return (
            <div key={k} className="q">
              <div className="lados"><span>{criterios[a]}</span><span>{criterios[b]}</span></div>
              <input type="range" min={-8} max={8} step={1} id={`q-${k}`} value={paraSlider(j[k])} aria-label={`${criterios[a]} contra ${criterios[b]}`} onChange={(e) => { setJ({ ...j, [k]: paraValor(+e.target.value) }); setMsg(null); }} />
              <div className="leitura">{leitura(a, b, j[k])}</div>
            </div>
          );
        })}
      </div>
      <section className="painel" aria-live="polite">
        <h3>Seus pesos</h3>
        <div className="barras">{an.pesos.map((w, k) => <div key={k} className="barra-l"><span>{criterios[k]}</span><span className="trilho"><i style={{ width: `${(w * 100).toFixed(1)}%`, background: cor(k) }} /></span><span className="num">{pct(w)}</span></div>)}</div>
        <div className="lin"><span className={`badge ${an.consistente ? 'ok' : 'bad'}`}>{an.consistente ? '' : 'Revisar: '}CR {an.cr.toFixed(3).replace('.', ',')}</span></div>
        {!an.consistente && (
          <div className="caixa bad"><b>As respostas se contradizem (CR acima de 0,10).</b>
            {diag.map((p) => (
              <span key={`${p.i}-${p.j}`}>Em <b>{criterios[p.i]} × {criterios[p.j]}</b> a resposta foi <span className="mono">{AHP.formatarJulgamento(p.atual)}</span>, mas as outras indicam algo perto de <span className="mono">{AHP.formatarJulgamento(p.sugerido)}</span>.{' '}
                <button className="bt" type="button" onClick={() => setJ({ ...j, [`${p.i}-${p.j}`]: p.sugerido })}>Usar {AHP.formatarJulgamento(p.sugerido)}</button></span>
            ))}
          </div>
        )}
        <div className="lin">
          <button className="bt pri" type="button" disabled={!an.consistente || enviando} onClick={() => iniciar(async () => { const r = await salvarVoto(token, j); setMsg(r.ok ? { ok: true, texto: 'Voto registrado.' } : { ok: false, texto: r.erro ?? 'Não foi possível registrar.' }); })}>{enviando ? 'Enviando...' : 'Enviar respostas'}</button>
          <Link href={`/contratacao/${estudoId}?aba=resultado`}>Ver resultado</Link>
        </div>
        {msg && <p className={msg.ok ? 'badge ok' : 'badge bad'} role="status">{msg.texto}</p>}
      </section>
    </div>
  );
}
