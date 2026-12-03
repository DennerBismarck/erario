/*
 * Gera, a partir de src/lib/glossario.ts, os trechos LaTeX com o significado dos indicadores de cada página,
 * usados no relatório de funcionalidades (relatorio/gerado/glossario-<pagina>.tex). Assim o relatório e as telas
 * do sistema usam exatamente as mesmas definições.      npx tsx scripts/glossario-tex.ts
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { GLOSSARIO } from '../src/lib/glossario';
import { tex } from './tex';

const DIR = path.join(process.cwd(), '..', 'relatorio', 'gerado');
mkdirSync(DIR, { recursive: true });

for (const [chave, p] of Object.entries(GLOSSARIO)) {
  const linhas = [
    `% Gerado por app/scripts/glossario-tex.ts a partir de app/src/lib/glossario.ts. Não edite à mão.`,
    `\\begin{description}`,
    ...p.termos.map((t) => `  \\item[${tex(t.termo)}] ${tex(t.significado)}`),
    `\\end{description}`,
    '',
  ];
  writeFileSync(path.join(DIR, `glossario-${chave}.tex`), linhas.join('\n'));
  writeFileSync(path.join(DIR, `serve-${chave}.tex`), `% Gerado. Não edite à mão.\n${tex(p.serve)}\n`);
  if ('metodo' in p && p.metodo) writeFileSync(path.join(DIR, `metodo-${chave}.tex`), `% Gerado. Não edite à mão.\n${tex(p.metodo)}\n`);
}
console.log(`${Object.keys(GLOSSARIO).length} páginas exportadas para ${DIR}`);
