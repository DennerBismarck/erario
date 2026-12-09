import { brl, brlc, pct } from '@/lib/formato';

type ItemPizza = {
  chave: string;
  rotulo: string;
  valor: number;
  href?: string;
  qtd?: number;
};

const CORES = [
  'var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--s5)',
  '#7559c8', '#087c92', '#be4150', '#96865e', '#4d8d34',
  '#7b72aa', '#a45b37', '#497292', '#598f85', '#a16a9a', '#788593',
];
const CENTRO = 100;
const RAIO = 96;

function ponto(fracao: number) {
  const angulo = fracao * 2 * Math.PI;
  return `${CENTRO + RAIO * Math.sin(angulo)} ${CENTRO - RAIO * Math.cos(angulo)}`;
}

export function GraficoPizza({ itens, rotulo, limite, rotuloDemais }: {
  itens: ItemPizza[];
  rotulo: string;
  limite: number;
  rotuloDemais: string;
}) {
  if (itens.length === 0) return <p className="vazio">Nenhum empenho nesta seleção.</p>;

  const principais = itens.slice(0, limite);
  const restantes = itens.slice(limite);
  const demais = restantes.reduce((soma, item) => soma + Math.max(0, item.valor), 0);
  const ajustes = restantes.reduce((soma, item) => soma + Math.min(0, item.valor), 0);
  const exibidos = [...principais];
  if (demais > 0) exibidos.push({ chave: 'resumo:demais', rotulo: rotuloDemais, valor: demais });
  if (ajustes < 0) exibidos.push({ chave: 'resumo:ajustes', rotulo: 'Demais valores negativos', valor: ajustes });

  const total = exibidos.reduce((soma, item) => soma + Math.max(0, item.valor), 0);
  const legenda = exibidos.map((item, i) => {
    const percentual = item.valor > 0 ? pct(item.valor / total) : null;
    const dica = [item.rotulo, brl(item.valor), percentual, item.qtd === undefined ? null : `${item.qtd} empenhos`]
      .filter((texto) => texto !== null).join('\n');
    return { ...item, percentual, dica, cor: item.valor > 0 ? CORES[i % CORES.length] : 'var(--muted)' };
  });
  const fatias = legenda.filter((item) => item.valor > 0);
  let acumulado = 0;

  return (
    <>
      <div className="grafico-pizza">
        {total > 0 ? (
          <svg viewBox="0 0 200 200" role="img" aria-label={rotulo}>
            {fatias.map((fatia, i) => {
              if (fatias.length === 1) {
                return <circle key={fatia.chave} cx={CENTRO} cy={CENTRO} r={RAIO} fill={fatia.cor} data-dica={fatia.dica} />;
              }
              const inicio = acumulado / total;
              acumulado += fatia.valor;
              const fim = i === fatias.length - 1 ? 1 : acumulado / total;
              const arcoMaior = fim - inicio > 0.5 ? 1 : 0;
              return (
                <path key={fatia.chave} fill={fatia.cor} data-dica={fatia.dica}
                  d={`M ${CENTRO} ${CENTRO} L ${ponto(inicio)} A ${RAIO} ${RAIO} 0 ${arcoMaior} 1 ${ponto(fim)} Z`} />
              );
            })}
          </svg>
        ) : <p className="vazio">Nenhum valor positivo para exibir no gráfico.</p>}
        <ul className="pizza-legenda">
          {legenda.map((item) => {
            const conteudo = (
              <>
                <span className="ponto" aria-hidden="true" style={{ background: item.cor }} />
                <span>{item.rotulo}</span>
                <span className="num">{brlc(item.valor)}{item.percentual && <small>{item.percentual}</small>}</span>
              </>
            );
            return (
              <li key={item.chave}>
                {item.href ? <a className="pizza-item" href={item.href} data-dica={item.dica} title={`Detalhar ${item.rotulo}`}>{conteudo}</a>
                  : <div className="pizza-item" data-dica={item.dica}>{conteudo}</div>}
              </li>
            );
          })}
        </ul>
      </div>
      {total > 0 && legenda.some((item) => item.valor < 0) && (
        <p className="fonte">Os percentuais usam os valores positivos. Os valores negativos aparecem na legenda.</p>
      )}
    </>
  );
}
