/* Conversão de texto comum para LaTeX, usada pelos scripts que geram trechos do relatório. */
/** Escapa texto comum para LaTeX e troca símbolos matemáticos por comandos. */
export function tex(s: string) {
  return s
    .replace(/\\/g, '\\textbackslash{}')
    .replace(/([%&#_{}$])/g, '\\$1')
    .replace(/"([^"]*)"/g, '``$1\'\'')
    .replace(/R²/g, 'R$^2$')
    .replace(/n²/g, 'n$^2$')
    .replace(/λmax/g, '$\\lambda_{\\max}$')
    .replace(/Ŷ/g, '$\\hat{Y}$')
    .replace(/±/g, '$\\pm$')
    .replace(/·/g, '$\\cdot$')
    .replace(/×/g, '$\\times$')
    .replace(/→/g, '$\\rightarrow$')
    .replace(/−/g, '$-$')
    .replace(/≤/g, '$\\le$')
    .replace(/§/g, '\\S{}')
    .replace(/º/g, '\\textsuperscript{o}')
    .replace(/\$\$/g, ''); // junta fórmulas vizinhas
}

