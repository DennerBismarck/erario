/*
 * Gera, a partir de src/lib/tecnologia.ts, os trechos LaTeX da seção "Tecnologias e implementação" do relatório
 * de funcionalidades (relatorio/gerado/tecnologia-*.tex). A aba Sobre mostra os mesmos textos.
 *     npx tsx scripts/tecnologia-tex.ts
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { METODOS, ORGANIZACAO, PILHA, TECNOLOGIAS } from '../src/lib/tecnologia';
import { tex } from './tex';

const DIR = path.join(process.cwd(), '..', 'relatorio', 'gerado');
mkdirSync(DIR, { recursive: true });
const CAB = '% Gerado por app/scripts/tecnologia-tex.ts a partir de app/src/lib/tecnologia.ts. Não edite à mão.';
const lista = (amb: 'itemize' | 'enumerate', itens: string[]) => [`\\begin{${amb}}[itemsep=1pt,topsep=2pt]`, ...itens.map((i) => `  \\item ${tex(i)}`), `\\end{${amb}}`];
const salvar = (nome: string, linhas: string[]) => writeFileSync(path.join(DIR, `tecnologia-${nome}.tex`), [CAB, ...linhas, ''].join('\n'));

const col = (w: string) => `>{\\raggedright\\arraybackslash}p{${w}}`;
salvar('pilha', [
  '{\\small',
  `\\begin{longtable}{@{}${col('2.3cm')}${col('2.7cm')}${col('4.8cm')}${col('5.2cm')}@{}}`,
  '\\toprule \\textbf{Camada} & \\textbf{Tecnologia} & \\textbf{Para que é usada} & \\textbf{Por que foi escolhida} \\\\ \\midrule \\endhead',
  '\\bottomrule \\endlastfoot',
  ...TECNOLOGIAS.map((t) => `${tex(t.camada)} & \\textbf{${tex(t.nome)}} & ${tex(t.uso)} & ${tex(t.porque)} \\\\ \\addlinespace`),
  '\\end{longtable}}',
]);

salvar('balanco', ['\\paragraph{Vantagens.}', ...lista('itemize', PILHA.vantagens), '\\paragraph{Desvantagens e limites.}', ...lista('itemize', PILHA.desvantagens)]);

salvar('organizacao', ['\\begin{description}[itemsep=1pt]', ...ORGANIZACAO.map((o) => `  \\item[\\texttt{${tex(o.pasta)}}] ${tex(o.conteudo)}`), '\\end{description}']);

salvar('metodos', METODOS.flatMap((m) => [
  `\\subsubsection{${tex(m.nome)}}\\label{met:${m.chave}}`,
  '',
  `{\\raggedright\\noindent\\textbf{Conteúdo da disciplina:} ${tex(m.disciplina)}. \\textbf{Onde aparece:} ${tex(m.onde)}.\\\\`,
  `\\textbf{Código:} {\\small\\texttt{${tex(m.arquivo)}}}.\\\\`,
  `\\textbf{Biblioteca:} ${tex(m.biblioteca)}\\par}`,
  '',
  '\\paragraph{Algoritmo.}',
  ...lista('enumerate', m.algoritmo),
  `\\paragraph{Por que assim.} ${tex(m.porque)}`,
  '',
  '\\paragraph{Vantagens.}',
  ...lista('itemize', m.vantagens),
  '\\paragraph{Desvantagens.}',
  ...lista('itemize', m.desvantagens),
  '',
]));

console.log(`${TECNOLOGIAS.length} tecnologias e ${METODOS.length} métodos exportados para ${DIR}`);
