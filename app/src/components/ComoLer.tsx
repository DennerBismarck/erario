/* Textos de orientação de cada página: para que serve (topo) e como ler os indicadores (fim). Conteúdo em lib/glossario.ts. */
import { GLOSSARIO, type ChavePagina } from '@/lib/glossario';

export function Serve({ p }: { p: ChavePagina }) {
  return <p className="serve">{GLOSSARIO[p].serve}</p>;
}

export function ComoLer({ p }: { p: ChavePagina }) {
  const g = GLOSSARIO[p];
  return (
    <section className="painel como-ler" aria-labelledby={`como-ler-${p}`}>
      <h3 id={`como-ler-${p}`}>Como ler esta página</h3>
      {'metodo' in g && g.metodo && <p className="peq"><b>Método da disciplina:</b> {g.metodo}</p>}
      <dl>{g.termos.map((t) => <div key={t.termo}><dt>{t.termo}</dt><dd>{t.significado}</dd></div>)}</dl>
    </section>
  );
}
