'use client';
/* Análise de sensibilidade de um peso (motor ahp.js), com gráfico e frases dos pontos de virada. */
import { useEffect, useRef, useState } from 'react';
import AHP from '@/lib/motores/ahp';

const pct = (x: number, d = 1) => (x * 100).toFixed(d).replace('.', ',') + '%';
const cor = (k: number) => `var(--s${(k % 6) + 1})`;

export function Sensibilidade({ pesos, prioridades, criterios, alternativas, inicial }: { pesos: number[]; prioridades: number[][]; criterios: string[]; alternativas: string[]; inicial: number }) {
  const [k, setK] = useState(inicial);
  const [peso, setPeso] = useState(pesos[inicial]);
  const ref = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(640);
  useEffect(() => {
    const el = ref.current!;
    const ro = new ResizeObserver(() => setW(Math.max(240, el.clientWidth)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const atual = pesos[k];
  const { curvas, viradas } = AHP.sensibilidade(pesos, prioridades, k, 100) as { curvas: { x: number; pontuacoes: number[] }[]; viradas: { x: number; de: number; para: number }[] };
  const H = 280, m = { l: 50, r: 22, t: 16, b: 46 };
  const ymax = Math.ceil(Math.max(...curvas.flatMap((c) => c.pontuacoes)) * 10) / 10;
  const X = (x: number) => m.l + x * (W - m.l - m.r);
  const Y = (y: number) => H - m.b - (y / ymax) * (H - m.t - m.b);
  const sim = AHP.sintetizar(AHP.reponderar(pesos, k, peso), prioridades) as { ranking: { indice: number; valor: number }[] };
  const frases = viradas.map((v) => (v.x > atual
    ? <>Se <b>{criterios[k]}</b> pesar mais de <b>{pct(v.x, 0)}</b>, <b>{alternativas[v.para]}</b> passa à frente de {alternativas[v.de]}.</>
    : <>Se <b>{criterios[k]}</b> pesar menos de <b>{pct(v.x, 0)}</b>, <b>{alternativas[v.de]}</b> passa à frente de {alternativas[v.para]}.</>));
  const ticks = [];
  for (let y = 0; y <= ymax + 1e-9; y += 0.1) ticks.push(y);
  return (
    <section className="secao" aria-labelledby="h-sens">
      <div className="secao-topo"><h2 id="h-sens">Análise de sensibilidade</h2></div>
      <div className="sens-ctl">
        <label htmlFor="sens-crit">Critério
          <select id="sens-crit" value={k} onChange={(e) => { const n = +e.target.value; setK(n); setPeso(pesos[n]); }}>
            {criterios.map((c, i) => <option key={c} value={i}>{c} (hoje {pct(pesos[i])})</option>)}
          </select></label>
        <label htmlFor="sens-peso"><span>Peso simulado: {pct(peso, 0)}</span>
          <input type="range" id="sens-peso" min={0} max={100} value={Math.round(peso * 100)} onChange={(e) => setPeso(+e.target.value / 100)} /></label>
      </div>
      <div ref={ref} className="graf">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Pontuação conforme o peso de ${criterios[k]}`}>
          {ticks.map((y) => <g key={y}><line x1={m.l} x2={W - m.r} y1={Y(y)} y2={Y(y)} stroke="var(--grid)" /><text x={m.l - 6} y={Y(y) + 4} textAnchor="end">{Math.round(y * 100)}%</text></g>)}
          {[0, 0.2, 0.4, 0.6, 0.8, 1].map((x) => <text key={x} x={X(x)} y={H - m.b + 18} textAnchor="middle">{Math.round(x * 100)}%</text>)}
          <text x={(m.l + W - m.r) / 2} y={H - 6} textAnchor="middle">Peso do critério</text>
          {alternativas.map((_, a) => <polyline key={a} points={curvas.map((c) => `${X(c.x).toFixed(1)},${Y(c.pontuacoes[a]).toFixed(1)}`).join(' ')} fill="none" stroke={cor(a)} strokeWidth={2.5} />)}
          <line x1={X(peso)} x2={X(peso)} y1={m.t} y2={H - m.b} stroke="var(--fg)" strokeWidth={1.5} />
          <line x1={X(atual)} x2={X(atual)} y1={m.t} y2={H - m.b} stroke="var(--muted)" strokeDasharray="4 4" />
          {viradas.map((v) => { const y = (AHP.sintetizar(AHP.reponderar(pesos, k, v.x), prioridades) as { pontuacoes: number[] }).pontuacoes[v.para]; return <circle key={v.x} cx={X(v.x)} cy={Y(y)} r={5} fill="var(--surface)" stroke="var(--fg)" strokeWidth={2} />; })}
        </svg>
      </div>
      <div className="legenda">
        {alternativas.map((nome, i) => <span key={nome}><i className="traco" style={{ borderColor: cor(i) }} aria-hidden="true" />{nome}</span>)}
        <span><i className="traco tracejado" aria-hidden="true" />Peso registrado</span>
        <span><i className="traco" aria-hidden="true" />Peso simulado</span>
      </div>
      <ul className="conclusoes">
        {frases.length ? frases.map((f, i) => <li key={i}>{f}</li>) : <li>Nenhum peso de <b>{criterios[k]}</b> troca a solução líder.</li>}
        <li>Com {criterios[k]} em {pct(peso, 0)}: {sim.ranking.map((x) => `${alternativas[x.indice]} ${pct(x.valor)}`).join(', ')}.</li>
      </ul>
    </section>
  );
}
