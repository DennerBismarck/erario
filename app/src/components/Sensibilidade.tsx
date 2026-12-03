'use client';
/* Análise de sensibilidade de um peso (motor ahp.js), com gráfico e frases dos pontos de virada. */
import { useEffect, useRef, useState } from 'react';
import AHP from '@/lib/motores/ahp';

const pct = (x: number, d = 1) => (x * 100).toFixed(d).replace('.', ',') + '%';
const cor = (k: number) => `var(--s${(k % 5) + 1})`;

export function Sensibilidade({ pesos, prioridades, criterios, alternativas, inicial }: { pesos: number[]; prioridades: number[][]; criterios: string[]; alternativas: string[]; inicial: number }) {
  const [k, setK] = useState(inicial);
  const [peso, setPeso] = useState(pesos[inicial]);
  const ref = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(640);
  useEffect(() => {
    const el = ref.current!;
    const ro = new ResizeObserver(() => setW(Math.max(560, el.clientWidth)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const atual = pesos[k];
  const { curvas, viradas } = AHP.sensibilidade(pesos, prioridades, k, 100) as { curvas: { x: number; pontuacoes: number[] }[]; viradas: { x: number; de: number; para: number }[] };
  const H = 280, m = { l: 44, r: 170, t: 16, b: 40 };
  const ymax = Math.ceil(Math.max(...curvas.flatMap((c) => c.pontuacoes)) * 10) / 10;
  const X = (x: number) => m.l + x * (W - m.l - m.r);
  const Y = (y: number) => H - m.b - (y / ymax) * (H - m.t - m.b);
  const fim = curvas[curvas.length - 1].pontuacoes.map((v, a) => ({ a, y: Y(v), v })).sort((p, q) => p.y - q.y);
  for (let i = 1; i < fim.length; i++) if (fim[i].y - fim[i - 1].y < 15) fim[i].y = fim[i - 1].y + 15;
  const sim = AHP.sintetizar(AHP.reponderar(pesos, k, peso), prioridades) as { ranking: { indice: number; valor: number }[] };
  const frases = viradas.map((v) => (v.x > atual
    ? <>Se <b>{criterios[k]}</b> pesar mais de <b>{pct(v.x, 0)}</b>, <b>{alternativas[v.para]}</b> passa à frente de {alternativas[v.de]}.</>
    : <>Se <b>{criterios[k]}</b> pesar menos de <b>{pct(v.x, 0)}</b>, <b>{alternativas[v.de]}</b> passa à frente de {alternativas[v.para]}.</>));
  const ticks = [];
  for (let y = 0; y <= ymax + 1e-9; y += 0.1) ticks.push(y);
  return (
    <section className="painel" aria-labelledby="h-sens">
      <h3 id="h-sens">Análise de sensibilidade</h3>
      <div className="sens-ctl">
        <label htmlFor="sens-crit">Critério
          <select id="sens-crit" value={k} onChange={(e) => { const n = +e.target.value; setK(n); setPeso(pesos[n]); }}>
            {criterios.map((c, i) => <option key={c} value={i}>{c} (hoje {pct(pesos[i])})</option>)}
          </select></label>
        <label htmlFor="sens-peso">Peso simulado: <b>{pct(peso, 0)}</b>
          <input type="range" id="sens-peso" min={0} max={100} value={Math.round(peso * 100)} onChange={(e) => setPeso(+e.target.value / 100)} /></label>
      </div>
      <div ref={ref} className="rolagem">
        <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="img" aria-label={`Pontuação conforme o peso de ${criterios[k]}`} className="graf">
          {ticks.map((y) => <g key={y}><line x1={m.l} x2={W - m.r} y1={Y(y)} y2={Y(y)} stroke="var(--grid)" /><text x={m.l - 6} y={Y(y) + 4} textAnchor="end">{Math.round(y * 100)}%</text></g>)}
          {[0, 0.2, 0.4, 0.6, 0.8, 1].map((x) => <text key={x} x={X(x)} y={H - m.b + 16} textAnchor="middle">{Math.round(x * 100)}%</text>)}
          <text x={(m.l + W - m.r) / 2} y={H - 6} textAnchor="middle">peso de {criterios[k]}</text>
          {alternativas.map((_, a) => <polyline key={a} points={curvas.map((c) => `${X(c.x).toFixed(1)},${Y(c.pontuacoes[a]).toFixed(1)}`).join(' ')} fill="none" stroke={cor(a)} strokeWidth={2} />)}
          {fim.map(({ a, y, v }) => <g key={a}><circle cx={X(1)} cy={Y(v)} r={4} fill={cor(a)} stroke="var(--surface)" strokeWidth={2} /><text className="rot-serie" x={X(1) + 10} y={y + 4}>{alternativas[a]}</text></g>)}
          <line x1={X(atual)} x2={X(atual)} y1={m.t} y2={H - m.b} stroke="var(--muted)" strokeDasharray="4 4" /><text x={X(atual) + 4} y={m.t + 10}>hoje</text>
          <line x1={X(peso)} x2={X(peso)} y1={m.t} y2={H - m.b} stroke="var(--fg)" strokeWidth={1.5} />
          {viradas.map((v) => { const y = (AHP.sintetizar(AHP.reponderar(pesos, k, v.x), prioridades) as { pontuacoes: number[] }).pontuacoes[v.para]; return <circle key={v.x} cx={X(v.x)} cy={Y(y)} r={5} fill="var(--surface)" stroke="var(--fg)" strokeWidth={2} />; })}
        </svg>
      </div>
      <ul className="conclusoes">
        {frases.length ? frases.map((f, i) => <li key={i}>{f}</li>) : <li>Nenhum peso de <b>{criterios[k]}</b> troca a solução líder.</li>}
        <li>Com {criterios[k]} em {pct(peso, 0)}: {sim.ranking.map((x) => `${alternativas[x.indice]} ${pct(x.valor)}`).join(', ')}.</li>
      </ul>
    </section>
  );
}

export function Copiar({ texto }: { texto: string }) {
  const [msg, setMsg] = useState('');
  return (
    <div className="lin">
      <button className="bt pri" type="button" onClick={() => navigator.clipboard.writeText(texto).then(() => setMsg('Texto copiado.'), () => setMsg('Selecione o texto e use Ctrl+C.'))}>Copiar texto</button>
      <span className="muted" role="status">{msg}</span>
    </div>
  );
}
