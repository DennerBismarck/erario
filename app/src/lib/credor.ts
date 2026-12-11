import { createHash } from 'node:crypto';

const dvCnpj = (c: string) => {
  if (!/^\d{14}$/.test(c) || /^(\d)\1+$/.test(c)) return false;
  const calc = (n: number) => { const p = n === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]; const s = p.reduce((a, w, i) => a + w * Number(c[i]), 0) % 11; return s < 2 ? 0 : 11 - s; };
  return calc(12) === Number(c[12]) && calc(13) === Number(c[13]);
};
const dvCpf = (c: string) => {
  if (!/^\d{11}$/.test(c) || /^(\d)\1+$/.test(c)) return false;
  const calc = (n: number) => { let s = 0; for (let i = 0; i < n; i++) s += Number(c[i]) * (n + 1 - i); const r = (s * 10) % 11; return r === 10 ? 0 : r; };
  return calc(9) === Number(c[9]) && calc(10) === Number(c[10]);
};

/** Credor sem CPF em claro: CNPJ válido vira chave; CPF vira máscara + hash; resto é "sem documento". */
export function identificarCredor(doc: string | null | undefined): { chave: string; tipo: 'PJ' | 'PF' | 'ND'; documento: string } {
  let d = (doc ?? '').replace(/\D/g, '');
  if (d.length >= 12 && d.length <= 14 && dvCnpj(d.padStart(14, '0'))) d = d.padStart(14, '0');
  else if (d.length >= 9 && d.length <= 11 && dvCpf(d.padStart(11, '0'))) d = d.padStart(11, '0');
  if (d.length === 14 && dvCnpj(d)) return { chave: d, tipo: 'PJ', documento: `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}` };
  if (d.length === 11 && dvCpf(d)) {
    const mascara = `xxx${d.slice(3, 9)}xx`; // mesma máscara que o TCE-RN publica: o mesmo CPF cai no mesmo credor
    const h = createHash('sha256').update(`erario:${mascara}`).digest('hex').slice(0, 20);
    return { chave: `pf:${h}`, tipo: 'PF', documento: `***.${d.slice(3, 6)}.${d.slice(6, 9)}-**` };
  }
  return { chave: 'sem-documento', tipo: 'ND', documento: 'Sem documento' };
}

/** Razão social sem o CPF do titular, que a Receita acrescenta ao nome do microempreendedor individual. */
export function nomeSemCpf(nome: string) {
  return nome
    .replace(/[\s-]*(?<!\d)\d{3}\.?\d{3}\.?\d{3}-?\d{2}(?!\d)/g, (trecho) => (dvCpf(trecho.replace(/\D/g, '')) ? '' : trecho))
    .trim();
}
