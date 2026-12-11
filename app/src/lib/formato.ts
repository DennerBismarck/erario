export const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
export const MES_LONGO = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export const brlc = (v: number) => {
  const a = Math.abs(v);
  if (a >= 1e6) return 'R$ ' + (v / 1e6).toFixed(2).replace('.', ',') + ' mi';
  if (a >= 1e3) return 'R$ ' + (v / 1e3).toFixed(1).replace('.', ',') + ' mil';
  return brl(v);
};
export const pct = (x: number, d = 1) => (x * 100).toFixed(d).replace('.', ',') + '%';
export const sinal = (x: number, d = 1) => (x >= 0 ? '+' : '−') + Math.abs(x * 100).toFixed(d).replace('.', ',') + '%';
export const num = (x: number, d = 3) => x.toFixed(d).replace('.', ',');
export const rotMes = (m: string) => MES[+m.slice(5) - 1] + '/' + m.slice(2, 4);
export const rotMesLongo = (m: string) => MES_LONGO[+m.slice(5) - 1] + ' de ' + m.slice(0, 4);
/** "janeiro a setembro de 2026"; repete o ano só quando o período atravessa a virada. */
export const rotPeriodo = (de: string, ate: string) => {
  if (de === ate) return rotMesLongo(de);
  const inicio = de.slice(0, 4) === ate.slice(0, 4) ? MES_LONGO[+de.slice(5) - 1] : rotMesLongo(de);
  return `${inicio} a ${rotMesLongo(ate)}`;
};
/** Valor por extenso para frases: "R$ 297,1 milhões". */
export const brlFrase = (v: number) => {
  for (const [limite, um, varios] of [[1e9, 'bilhão', 'bilhões'], [1e6, 'milhão', 'milhões']] as const) {
    if (Math.abs(v) < limite) continue;
    const n = (v / limite).toFixed(1).replace('.', ',');
    return `R$\u00a0${n}\u00a0${Math.abs(v / limite) < 1.95 ? um : varios}`;
  }
  return Math.abs(v) >= 1e3 ? `R$\u00a0${Math.round(v / 1e3)}\u00a0mil` : brl(v);
};
export const dataBR = (d: Date | string) => {
  const s = typeof d === 'string' ? d : d.toISOString();
  return s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4);
};
export function meses(inicio: string, fim: string) {
  const out: string[] = [];
  let [a, m] = inicio.split('-').map(Number);
  const [af, mf] = fim.split('-').map(Number);
  while (a < af || (a === af && m <= mf)) {
    out.push(`${a}-${String(m).padStart(2, '0')}`);
    m++;
    if (m > 12) { m = 1; a++; }
  }
  return out;
}
