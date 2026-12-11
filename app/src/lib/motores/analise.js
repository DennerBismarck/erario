/*
 * Motor de análise de despesas do Erário.
 *
 * Cada função corresponde a um conteúdo da disciplina DCT2403:
 *   - serieMensal ....................... Consolidação dos empenhos por mês
 *   - regressaoLinear ................... Análise de regressão (mínimos quadrados, R², Se, Ŷ ± 2·Se)
 *   - indicesSazonais / foraDoPadrao .... Séries temporais (fatores sazonais multiplicativos + tendência linear)
 *   - tendencia ......................... Regressão sobre a soma móvel de 12 meses (remove a sazonalidade)
 *   - valoresAtipicos ................... Mineração de dados: identificação de anomalias (mediana e MAD)
 *                                         (na central: valores dessazonalizados e ≥ 3 × o valor típico do mês)
 *
 * Todo alerta é um indício a verificar, nunca uma conclusão.
 * Funciona no navegador (window.ANALISE) e no Node (module.exports), sem dependências.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ANALISE = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const soma = (v) => v.reduce((s, x) => s + x, 0);
  const media = (v) => (v.length ? soma(v) / v.length : 0);
  const mediana = (v) => {
    if (!v.length) return 0;
    const o = [...v].sort((a, b) => a - b);
    const m = o.length >> 1;
    return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2;
  };

  /* ------------------------------------------------------------ BI / OLAP */

  /** Chave "AAAA-MM" de uma data ISO. */
  const mesDe = (data) => data.slice(0, 7);

  /** Série mensal (valor por mês) na ordem de `listaMeses`, com zero nos meses sem despesa. */
  function serieMensal(empenhos, listaMeses) {
    const idx = new Map(listaMeses.map((m, i) => [m, i]));
    const s = Array(listaMeses.length).fill(0);
    for (const e of empenhos) {
      const i = idx.get(mesDe(e.data));
      if (i != null) s[i] += e.valor;
    }
    return s;
  }

  /* ------------------------------------------------------------ Regressão */

  /**
   * Regressão linear simples por mínimos quadrados (slides da análise de regressão).
   * Devolve coeficientes, R², erro padrão Se = sqrt(SQE / (n − k − 1)) e o intervalo
   * de previsão aproximado de 95%: Ŷ ± 2·Se.
   */
  function regressaoLinear(x, y) {
    const n = x.length;
    if (n < 3) throw new Error('A regressão precisa de pelo menos 3 pontos');
    const mx = media(x);
    const my = media(y);
    let sxy = 0, sxx = 0;
    for (let i = 0; i < n; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) ** 2; }
    const b1 = sxx === 0 ? 0 : sxy / sxx;
    const b0 = my - b1 * mx;
    let sqe = 0, sqt = 0;
    for (let i = 0; i < n; i++) { sqe += (y[i] - (b0 + b1 * x[i])) ** 2; sqt += (y[i] - my) ** 2; }
    const se = Math.sqrt(sqe / (n - 2));
    const r2 = sqt === 0 ? 0 : 1 - sqe / sqt;
    const prever = (xi) => b0 + b1 * xi;
    const intervalo = (xi) => [prever(xi) - 2 * se, prever(xi) + 2 * se];
    return { n, b0, b1, r2, se, sqe, sqt, prever, intervalo };
  }

  /* ------------------------------------------------------------ Séries temporais */

  /** Soma móvel de 12 meses: cada ponto é o gasto dos 12 meses que terminam nele. */
  function somaMovel12(serie) {
    const out = [];
    for (let i = 11; i < serie.length; i++) out.push(soma(serie.slice(i - 11, i + 1)));
    return out;
  }

  /**
   * Tendência do gasto: regressão sobre a soma móvel de 12 meses. Como cada ponto cobre
   * um ano inteiro, a sazonalidade (ano letivo, período chuvoso) não aparece como aumento.
   * Também compara os 12 meses mais recentes com os 12 anteriores.
   */
  function tendencia(serie) {
    const acum = somaMovel12(serie);
    const x = acum.map((_, i) => i);
    const reg = regressaoLinear(x, acum);
    const atual = soma(serie.slice(-12));
    const anterior = serie.length >= 24 ? soma(serie.slice(-24, -12)) : null;
    const variacao = anterior ? atual / anterior - 1 : null;
    return { acum, reg, crescimentoMensal: reg.b1, atual, anterior, variacao };
  }

  /**
   * Fatores sazonais multiplicativos a partir do primeiro ano da série:
   * fator do mês = valor do mês / média mensal do ano.
   */
  function indicesSazonais(primeiroAno) {
    const m = media(primeiroAno);
    return primeiroAno.map((v) => (m > 0 ? v / m : 1));
  }

  /**
   * Mês fora do padrão (modelo de tendência linear com fatores sazonais multiplicativos).
   * Usa o primeiro ano para os fatores, dessazonaliza os meses seguintes, ajusta a reta,
   * prevê o mês avaliado e compara com o intervalo Ŷ ± 2·Se reajustado pelo fator.
   */
  function foraDoPadrao(serie, indiceMes, opcoes = {}) {
    const fatorMin = opcoes.fatorMinimo ?? 0.35;
    // série sem histórico regular (meses zerados no primeiro ano) não tem padrão a comparar
    if (serie.slice(0, 12).filter((v) => v > 0).length < 10) return null;
    const fatores = indicesSazonais(serie.slice(0, 12));
    const x = [], y = [];
    for (let i = 12; i < indiceMes; i++) {
      const f = fatores[i % 12];
      if (f < fatorMin) continue;
      x.push(i);
      y.push(serie[i] / f);
    }
    const f = fatores[indiceMes % 12];
    if (x.length < 6 || f < fatorMin) return null;
    const reg = regressaoLinear(x, y);
    const previsto = reg.prever(indiceMes) * f;
    const [, sup] = reg.intervalo(indiceMes).map((v) => v * f);
    const real = serie[indiceMes];
    return { real, previsto, limiteSuperior: sup, fator: f, reg, acima: real > sup, excesso: real - previsto };
  }

  /* ------------------------------------------------------------ Mineração: anomalias */

  /**
   * Valores atípicos pelo escore z modificado (mediana e desvio absoluto mediano):
   * z = 0,6745·(x − mediana)/MAD; atípico quando z > limite (3,5 por padrão).
   * Usar a mediana evita que o próprio valor atípico esconda a anomalia.
   */
  function valoresAtipicos(valores, limite = 3.5) {
    const med = mediana(valores);
    const mad = mediana(valores.map((v) => Math.abs(v - med)));
    if (mad === 0) return valores.map((v, i) => ({ i, v, z: v === med ? 0 : Infinity, mediana: med, mad, atipico: v > med })).filter((r) => r.atipico);
    return valores
      .map((v, i) => ({ i, v, z: (0.6745 * (v - med)) / mad }))
      .filter((r) => r.z > limite)
      .map((r) => ({ ...r, mediana: med, mad }));
  }

  return { serieMensal, regressaoLinear, tendencia, foraDoPadrao, valoresAtipicos };
});
