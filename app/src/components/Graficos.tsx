'use client';
/* Gráficos em SVG desenhados na largura real do contêiner (texto sempre no tamanho certo). */
import { useEffect, useRef, useState } from 'react';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const eixo = (v: number) => (Math.abs(v) >= 1e6 ? (v / 1e6).toFixed(1).replace('.', ',') + ' mi' : Math.abs(v) >= 1e3 ? Math.round(v / 1e3) + ' mil' : String(Math.round(v)));
function teto(v: number) {
  if (v <= 0) return 1;
  const e = Math.pow(10, Math.floor(Math.log10(v)));
  for (const m of [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (v <= m * e) return m * e;
  return 10 * e;
}
const passoRotulos = (n: number, plot: number) => Math.max(1, Math.ceil(n / Math.max(2, Math.floor(plot / 62))));

function useLargura() {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    setW(el.clientWidth);
    return () => ro.disconnect();
  }, []);
  return [ref, w || 320] as const;
}

export type Serie = {
  nome: string;
  valores: (number | null)[];
  cor: string;
  tracejado?: boolean;
  ancora?: { indice: number; valor: number };
  /** Limites inferior e superior por posição: vira uma área clara atrás da linha. */
  faixa?: { inf: (number | null)[]; sup: (number | null)[] };
};

export function GraficoLinhas({ series, rotulos, altura = 240, ymin = 0, rotulo = 'Gráfico de linhas' }: { series: Serie[]; rotulos: string[]; altura?: number; ymin?: number; rotulo?: string }) {
  const [ref, W] = useLargura();
  const H = altura, m = { l: 64, r: 24, t: 12, b: 30 };
  const n = rotulos.length;
  const vals = series.flatMap((s) => [...s.valores, ...(s.faixa?.sup ?? [])].filter((v): v is number => v != null));
  const ymax = teto(Math.max(...vals, ymin + 1));
  const X = (i: number) => m.l + (n === 1 ? 0 : (i * (W - m.l - m.r)) / (n - 1));
  const Y = (v: number) => H - m.b - ((v - ymin) / (ymax - ymin)) * (H - m.t - m.b);
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(rotulo)}">`;
  for (let k = 0; k <= 4; k++) {
    const v = ymin + (k * (ymax - ymin)) / 4;
    s += `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--grid)"/><text x="${m.l - 8}" y="${Y(v) + 4}" text-anchor="end">${eixo(v)}</text>`;
  }
  const passo = passoRotulos(n, W - m.l - m.r);
  rotulos.forEach((r, i) => { if ((i % passo === 0 && n - 1 - i >= passo) || i === n - 1) s += `<text x="${X(i)}" y="${H - 8}" text-anchor="middle">${esc(r)}</text>`; });
  series.forEach((se) => {
    if (!se.faixa) return;
    const pontos = (limite: (number | null)[]) => limite.flatMap((v, i) => (v == null ? [] : [`${X(i).toFixed(1)},${Y(v).toFixed(1)}`]));
    s += `<polygon points="${[...pontos(se.faixa.sup), ...pontos(se.faixa.inf).reverse()].join(' ')}" fill="${se.cor}" fill-opacity=".16"/>`;
  });
  series.forEach((se) => {
    let d = '', abre = true, ult = -1;
    se.valores.forEach((v, i) => { if (v == null) { abre = true; return; } d += `${abre ? 'M' : 'L'}${X(i).toFixed(1)},${Y(v).toFixed(1)}`; abre = false; ult = i; });
    if (d && se.ancora) d = `M${X(se.ancora.indice).toFixed(1)},${Y(se.ancora.valor).toFixed(1)}L${d.slice(1)}`;
    s += `<path d="${d}" fill="none" stroke="${se.cor}" stroke-width="2.5" ${se.tracejado ? 'stroke-dasharray="6 5"' : ''} stroke-linejoin="round" stroke-linecap="round"/>`;
    if (ult >= 0) {
      s += `<circle cx="${X(ult)}" cy="${Y(se.valores[ult]!)}" r="4" fill="${se.cor}" stroke="var(--surface)" stroke-width="2"/>`;
    }
  });
  const col = (W - m.l - m.r) / Math.max(1, n - 1);
  rotulos.forEach((r, i) => {
    const txt = `${r}\n` + series.map((se) => `${se.nome}: ${se.valores[i] == null ? 'sem dado' : brl(se.valores[i]!)}`).join('\n');
    s += `<rect class="hit" x="${X(i) - col / 2}" y="${m.t}" width="${col}" height="${H - m.t - m.b}" data-dica="${esc(txt)}"/>`;
  });
  return <div ref={ref} className="graf" dangerouslySetInnerHTML={{ __html: s + '</svg>' }} />;
}

export function GraficoColunas({ valores, rotulos, altura = 190, destaque = -1, marcas = [], rotulo = 'Gasto mês a mês' }: { valores: number[]; rotulos: string[]; altura?: number; destaque?: number; marcas?: { i: number; valor: number; tracejado?: boolean }[]; rotulo?: string }) {
  const [ref, W] = useLargura();
  const H = altura, m = { l: 64, r: 10, t: 12, b: 30 };
  const n = valores.length;
  const ymin = Math.min(0, ...valores);
  const ymax = teto(Math.max(...valores, 1));
  const larg = (W - m.l - m.r) / Math.max(1, n);
  const X = (i: number) => m.l + i * larg;
  const Y = (v: number) => H - m.b - ((v - ymin) / (ymax - ymin)) * (H - m.t - m.b);
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(rotulo)}">`;
  for (let k = 0; k <= 4; k++) {
    const v = ymin + (k * (ymax - ymin)) / 4;
    s += `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--grid)"/><text x="${m.l - 8}" y="${Y(v) + 4}" text-anchor="end">${eixo(v)}</text>`;
  }
  const passo = passoRotulos(n, W - m.l - m.r);
  valores.forEach((v, i) => {
    s += `<rect x="${X(i) + 1}" y="${Math.min(Y(0), Y(v))}" width="${Math.max(1, larg - 2)}" height="${Math.abs(Y(0) - Y(v))}" rx="2" fill="${i === destaque ? 'var(--bad)' : 'var(--s1)'}"/>`;
    if ((i % passo === 0 && n - 1 - i >= passo) || i === n - 1) s += `<text x="${X(i) + larg / 2}" y="${H - 8}" text-anchor="middle">${esc(rotulos[i])}</text>`;
    s += `<rect class="hit" x="${X(i)}" y="${m.t}" width="${larg}" height="${H - m.t - m.b}" data-dica="${esc(rotulos[i] + '\n' + brl(v))}"/>`;
  });
  marcas.forEach((mk) => { s += `<line x1="${X(mk.i) - 4}" x2="${X(mk.i) + larg + 4}" y1="${Y(mk.valor)}" y2="${Y(mk.valor)}" stroke="var(--fg)" stroke-width="2" ${mk.tracejado ? 'stroke-dasharray="4 3"' : ''}/>`; });
  return <div ref={ref} className="graf" dangerouslySetInnerHTML={{ __html: s + '</svg>' }} />;
}

/** Dica (tooltip) para qualquer elemento com data-dica, no mouse e no foco do teclado. */
export function Dicas() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const d = ref.current!;
    const mostrar = (alvo: Element, x: number, y: number) => {
      d.textContent = alvo.getAttribute('data-dica');
      d.hidden = false;
      const w = d.offsetWidth, h = d.offsetHeight;
      d.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, x + 14)) + 'px';
      d.style.top = Math.max(8, y - h - 12 < 8 ? y + 18 : y - h - 12) + 'px';
    };
    const mover = (e: PointerEvent) => { const a = (e.target as Element).closest?.('[data-dica]'); if (a) mostrar(a, e.clientX, e.clientY); else d.hidden = true; };
    const foco = (e: FocusEvent) => { const a = (e.target as Element).closest?.('[data-dica]'); if (a) { const b = a.getBoundingClientRect(); mostrar(a, b.left, b.top); } };
    const sair = () => { d.hidden = true; };
    document.addEventListener('pointermove', mover);
    document.addEventListener('focusin', foco);
    document.addEventListener('focusout', sair);
    return () => { document.removeEventListener('pointermove', mover); document.removeEventListener('focusin', foco); document.removeEventListener('focusout', sair); };
  }, []);
  return <div id="dica" ref={ref} role="tooltip" hidden />;
}

export function Legenda({ itens }: { itens: { nome: string; cor: string; tracejado?: boolean; area?: boolean }[] }) {
  return (
    <div className="legenda">
      {itens.map((x) => (
        <span key={x.nome}>
          {x.area ? <i className="ponto" style={{ background: x.cor, opacity: 0.3 }} aria-hidden="true" />
            : <i className={`traco${x.tracejado ? ' tracejado' : ''}`} style={{ borderColor: x.cor }} aria-hidden="true" />}
          {x.nome}
        </span>
      ))}
    </div>
  );
}
