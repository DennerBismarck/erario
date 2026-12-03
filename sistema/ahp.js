/*
 * Motor AHP (Analytic Hierarchy Process, Saaty).
 *
 * Implementa exatamente o procedimento ensinado na disciplina (Semana 09):
 *   1. matriz de comparação par a par (escala de Saaty, recíprocas);
 *   2. normalização pela soma de cada coluna;
 *   3. vetor de prioridades = média de cada linha da matriz normalizada;
 *   4. λmax = média de (A·w)_i / w_i;  CI = (λmax − n)/(n − 1);  CR = CI/RI.
 *
 * Extensões usadas pelo produto (todas documentadas na proposta):
 *   - agregação de julgamentos de vários decisores por média geométrica (AIJ);
 *   - indicação do julgamento mais inconsistente e valor sugerido;
 *   - síntese global e análise de sensibilidade dos pesos.
 *
 * Funciona no navegador (window.AHP) e no Node (module.exports), sem dependências.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AHP = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /** Índice Randômico médio (Saaty), indexado pela ordem n da matriz. */
  const RI = [0, 0, 0, 0.58, 0.90, 1.12, 1.24, 1.32, 1.41, 1.45, 1.49];

  /** Escala de Saaty (versão completa usada no slide 12). */
  const ESCALA = [
    { valor: 1, rotulo: 'Igual importância' },
    { valor: 2, rotulo: 'Intermediário' },
    { valor: 3, rotulo: 'Moderadamente mais importante' },
    { valor: 4, rotulo: 'Intermediário' },
    { valor: 5, rotulo: 'Mais importante' },
    { valor: 6, rotulo: 'Intermediário' },
    { valor: 7, rotulo: 'Muito mais importante' },
    { valor: 8, rotulo: 'Intermediário' },
    { valor: 9, rotulo: 'Extremamente mais importante' },
  ];

  /** Valores válidos da escala, incluindo recíprocas (1/9 … 9). */
  const VALORES_SAATY = [9, 8, 7, 6, 5, 4, 3, 2].map((v) => 1 / v).concat([1, 2, 3, 4, 5, 6, 7, 8, 9]);

  /**
   * Monta a matriz recíproca n×n a partir dos julgamentos do triângulo superior.
   * `julgamentos[i][j]` (i < j) = quanto o item i é mais importante que o j.
   * Aceita também um objeto { "i-j": valor }.
   */
  function montarMatriz(n, julgamentos) {
    const A = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : null)));
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        let v;
        if (Array.isArray(julgamentos)) v = julgamentos[i] && julgamentos[i][j];
        else v = julgamentos[`${i}-${j}`];
        if (v == null || !(v > 0)) throw new Error(`Julgamento ausente ou inválido para o par (${i}, ${j})`);
        A[i][j] = v;
        A[j][i] = 1 / v;
      }
    }
    return A;
  }

  /** Lista de pares (i, j) com i < j — total de (n² − n)/2 comparações. */
  function pares(n) {
    const out = [];
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) out.push([i, j]);
    return out;
  }

  /** Calcula prioridades e consistência de uma matriz de comparação. */
  function analisarMatriz(A) {
    const n = A.length;
    const somaColunas = Array.from({ length: n }, (_, j) => A.reduce((s, linha) => s + linha[j], 0));
    const normalizada = A.map((linha) => linha.map((v, j) => v / somaColunas[j]));
    const pesos = normalizada.map((linha) => linha.reduce((s, v) => s + v, 0) / n);

    // A·w — "soma dos pesos" do slide 34
    const ponderada = A.map((linha) => linha.map((v, j) => v * pesos[j]));
    const somaPonderada = ponderada.map((linha) => linha.reduce((s, v) => s + v, 0));
    const razoes = somaPonderada.map((v, i) => v / pesos[i]);
    const lambdaMax = n > 0 ? razoes.reduce((s, v) => s + v, 0) / n : 0;
    const ci = n > 2 ? (lambdaMax - n) / (n - 1) : 0;
    const ri = RI[n] != null ? RI[n] : 1.49;
    const cr = n > 2 ? ci / ri : 0;

    return {
      n,
      matriz: A,
      somaColunas,
      normalizada,
      pesos,
      ponderada,
      somaPonderada,
      razoes,
      lambdaMax,
      ci,
      ri,
      cr,
      consistente: cr <= 0.1,
    };
  }

  /** Arredonda para o valor da escala de Saaty mais próximo (em escala log). */
  function valorSaatyMaisProximo(x) {
    let melhor = 1;
    let menor = Infinity;
    for (const v of VALORES_SAATY) {
      const d = Math.abs(Math.log(x) - Math.log(v));
      if (d < menor) {
        menor = d;
        melhor = v;
      }
    }
    return melhor;
  }

  /**
   * Aponta os julgamentos que mais se afastam do que os próprios pesos implicam
   * (a_ij comparado a w_i / w_j) e sugere o valor coerente da escala.
   */
  function diagnosticarInconsistencia(analise, limite = 3) {
    const { matriz: A, pesos: w, n } = analise;
    const lista = [];
    for (const [i, j] of pares(n)) {
      const implicito = w[i] / w[j];
      const desvio = Math.abs(Math.log(A[i][j] / implicito));
      lista.push({ i, j, atual: A[i][j], implicito, sugerido: valorSaatyMaisProximo(implicito), desvio });
    }
    lista.sort((a, b) => b.desvio - a.desvio);
    return lista.slice(0, limite);
  }

  /**
   * Agrega as matrizes de vários decisores pela média geométrica ponderada de
   * cada julgamento (Aggregation of Individual Judgments — preserva a reciprocidade).
   */
  function agregarGrupo(matrizes, pesosDecisores) {
    const k = matrizes.length;
    if (k === 0) throw new Error('Nenhuma matriz para agregar');
    const n = matrizes[0].length;
    const p = pesosDecisores || Array(k).fill(1 / k);
    const somaP = p.reduce((s, v) => s + v, 0);
    return Array.from({ length: n }, (_, i) =>
      Array.from({ length: n }, (_, j) => {
        if (i === j) return 1;
        const logMedia = matrizes.reduce((s, M, d) => s + (p[d] / somaP) * Math.log(M[i][j]), 0);
        return Math.exp(logMedia);
      })
    );
  }

  /**
   * Síntese global: pontuação de cada alternativa = Σ_c peso_c × prioridade_(a, c).
   * `prioridadesPorCriterio[c][a]` = prioridade local da alternativa a no critério c.
   */
  function sintetizar(pesosCriterios, prioridadesPorCriterio) {
    const nA = prioridadesPorCriterio[0].length;
    const contribuicoes = Array.from({ length: nA }, (_, a) =>
      pesosCriterios.map((wc, c) => wc * prioridadesPorCriterio[c][a])
    );
    const pontuacoes = contribuicoes.map((linha) => linha.reduce((s, v) => s + v, 0));
    const ranking = pontuacoes
      .map((valor, indice) => ({ indice, valor }))
      .sort((x, y) => y.valor - x.valor);
    return { contribuicoes, pontuacoes, ranking };
  }

  /**
   * Redistribui os pesos quando o critério k passa a valer `novoPeso`, mantendo
   * a proporção entre os demais (análise de sensibilidade de um parâmetro).
   */
  function reponderar(pesos, k, novoPeso) {
    const resto = 1 - pesos[k];
    return pesos.map((w, j) => {
      if (j === k) return novoPeso;
      return resto > 0 ? (w * (1 - novoPeso)) / resto : (1 - novoPeso) / (pesos.length - 1);
    });
  }

  /**
   * Varre o peso do critério k de 0 a 1 e devolve a curva de cada alternativa
   * e os pontos em que a líder muda (pontos de virada).
   */
  function sensibilidade(pesos, prioridadesPorCriterio, k, passos = 100) {
    const curvas = [];
    const viradas = [];
    let liderAnterior = null;
    for (let s = 0; s <= passos; s++) {
      const x = s / passos;
      const { pontuacoes, ranking } = sintetizar(reponderar(pesos, k, x), prioridadesPorCriterio);
      curvas.push({ x, pontuacoes });
      const lider = ranking[0].indice;
      if (liderAnterior !== null && lider !== liderAnterior) {
        // refina por bisseção o peso exato em que a liderança troca
        let lo = (s - 1) / passos;
        let hi = x;
        for (let it = 0; it < 40; it++) {
          const mid = (lo + hi) / 2;
          const l = sintetizar(reponderar(pesos, k, mid), prioridadesPorCriterio).ranking[0].indice;
          if (l === liderAnterior) lo = mid;
          else hi = mid;
        }
        viradas.push({ x: (lo + hi) / 2, de: liderAnterior, para: lider });
      }
      liderAnterior = lider;
    }
    return { curvas, viradas };
  }

  /**
   * Prioridades derivadas direto de um dado numérico (ex.: preço em R$, prazo em dias),
   * opção para critérios quantitativos: "menor é melhor" usa 1/x.
   */
  function prioridadesPorDado(valores, menorEhMelhor) {
    const base = valores.map((v) => (menorEhMelhor ? 1 / v : v));
    const soma = base.reduce((s, v) => s + v, 0);
    return base.map((v) => v / soma);
  }

  /** Formata um julgamento como na escala ("3", "1/5"). */
  function formatarJulgamento(v) {
    if (v >= 1) return Number.isInteger(Math.round(v * 1000) / 1000) ? String(Math.round(v)) : v.toFixed(2);
    const inv = 1 / v;
    return Math.abs(inv - Math.round(inv)) < 1e-6 ? `1/${Math.round(inv)}` : v.toFixed(3);
  }

  return {
    RI,
    ESCALA,
    VALORES_SAATY,
    montarMatriz,
    pares,
    analisarMatriz,
    valorSaatyMaisProximo,
    diagnosticarInconsistencia,
    agregarGrupo,
    sintetizar,
    reponderar,
    sensibilidade,
    prioridadesPorDado,
    formatarJulgamento,
  };
});
