/*
 * Motor de análise de despesas do Erário.
 *
 * Cada função corresponde a um conteúdo da disciplina DCT2403:
 *   - agregar / serieMensal ............ BI e OLAP (cubo: unidade × natureza × fornecedor × mês)
 *   - regressaoLinear ................... Análise de regressão (mínimos quadrados, R², Se, Ŷ ± 2·Se)
 *   - indicesSazonais / foraDoPadrao .... Séries temporais (fatores sazonais multiplicativos + tendência linear)
 *   - tendencia ......................... Regressão sobre a soma móvel de 12 meses (remove a sazonalidade)
 *   - valoresAtipicos ................... Mineração de dados: identificação de anomalias (mediana e MAD)
 *                                         (na central: valores dessazonalizados e ≥ 3 × o valor típico do mês)
 *   - fracionamento ..................... Regra da Lei 14.133/2021, art. 75, II e §1º
 *   - duplicidades ...................... Regra de auditoria: mesmo fornecedor, mesmo valor, datas próximas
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

  /** Lista de meses "AAAA-MM" entre dois meses, inclusive. */
  function meses(inicio, fim) {
    const out = [];
    let [a, m] = inicio.split('-').map(Number);
    const [af, mf] = fim.split('-').map(Number);
    while (a < af || (a === af && m <= mf)) {
      out.push(`${a}-${String(m).padStart(2, '0')}`);
      m++;
      if (m > 12) { m = 1; a++; }
    }
    return out;
  }

  /** Filtra empenhos por igualdade de campos e intervalo de meses (fatia do cubo). */
  function filtrar(empenhos, filtro = {}) {
    return empenhos.filter((e) => {
      for (const [k, v] of Object.entries(filtro)) {
        if (v == null || v === '') continue;
        if (k === 'de') { if (mesDe(e.data) < v) return false; continue; }
        if (k === 'ate') { if (mesDe(e.data) > v) return false; continue; }
        if (e[k] !== v) return false;
      }
      return true;
    });
  }

  /** Soma os valores agrupando por uma dimensão (roll-up). Devolve [{chave, valor, qtd}] em ordem decrescente. */
  function agregar(empenhos, dimensao) {
    const mapa = new Map();
    for (const e of empenhos) {
      const k = dimensao === 'mes' ? mesDe(e.data) : e[dimensao];
      const r = mapa.get(k) || { chave: k, valor: 0, qtd: 0 };
      r.valor += e.valor;
      r.qtd += 1;
      mapa.set(k, r);
    }
    return [...mapa.values()].sort((a, b) => b.valor - a.valor);
  }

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
    if (mad === 0) return valores.map((v, i) => ({ i, v, z: v === med ? 0 : Infinity, atipico: v > med })).filter((r) => r.atipico);
    return valores
      .map((v, i) => ({ i, v, z: (0.6745 * (v - med)) / mad }))
      .filter((r) => r.z > limite)
      .map((r) => ({ ...r, mediana: med, mad }));
  }

  /* ------------------------------------------------------------ Regras legais e de auditoria */

  /**
   * Indício de fracionamento (Lei 14.133/2021, art. 75, II e §1º): soma, no exercício,
   * das dispensas por valor da mesma unidade gestora com objetos de mesma natureza
   * (mesmo ramo). A dispensa só cabe para valores inferiores ao limite.
   */
  function fracionamento(empenhos, ano, limite) {
    const grupos = new Map();
    for (const e of empenhos) {
      if (e.modalidade !== 'Dispensa por valor' || !e.data.startsWith(String(ano))) continue;
      const k = `${e.unidade}|${e.natureza}`;
      const g = grupos.get(k) || { unidade: e.unidade, natureza: e.natureza, total: 0, itens: [] };
      g.total += e.valor;
      g.itens.push(e);
      grupos.set(k, g);
    }
    return [...grupos.values()]
      .filter((g) => g.itens.length > 1 && g.total >= limite)
      .map((g) => ({ ...g, excesso: g.total - limite }))
      .sort((a, b) => b.total - a.total);
  }

  /** Possível pagamento em duplicidade: mesmo fornecedor, mesmo valor (centavos) e datas a até `janela` dias. */
  function duplicidades(empenhos, janela = 7) {
    const dia = 86400000;
    const porChave = new Map();
    for (const e of empenhos) {
      const k = `${e.fornecedor}|${Math.round(e.valor * 100)}`;
      (porChave.get(k) || porChave.set(k, []).get(k)).push(e);
    }
    const out = [];
    for (const lista of porChave.values()) {
      if (lista.length < 2) continue;
      lista.sort((a, b) => a.data.localeCompare(b.data));
      for (let i = 1; i < lista.length; i++) {
        const d = (Date.parse(lista[i].data) - Date.parse(lista[i - 1].data)) / dia;
        if (d <= janela) out.push({ a: lista[i - 1], b: lista[i], dias: d, valor: lista[i].valor });
      }
    }
    return out.sort((x, y) => y.valor - x.valor);
  }

  /* ------------------------------------------------------------ Central de alertas */

  /**
   * Gera os alertas do período, cada um com o método que o originou, o impacto em R$
   * (para ordenar) e as despesas envolvidas. Piso de materialidade evita ruído.
   */
  function gerarAlertas(empenhos, cfg) {
    const { listaMeses, ano, limiteDispensa, materialidade = 20000, mesesAvaliados = 2 } = cfg;
    const alertas = [];

    for (const g of fracionamento(empenhos, ano, limiteDispensa)) {
      alertas.push({
        tipo: 'fracionamento', metodo: 'Regra legal (Lei 14.133/2021, art. 75, §1º)',
        titulo: `Possível fracionamento: ${g.natureza}`, unidade: g.unidade, natureza: g.natureza,
        impacto: g.total, itens: g.itens, total: g.total, limite: limiteDispensa,
      });
    }

    for (const d of duplicidades(empenhos)) {
      if (d.valor < materialidade / 4) continue;
      alertas.push({
        tipo: 'duplicidade', metodo: 'Regra de auditoria',
        titulo: `Possível pagamento em duplicidade: ${d.a.fornecedorNome}`, unidade: d.a.unidade, natureza: d.a.natureza,
        impacto: d.valor, itens: [d.a, d.b], dias: d.dias,
      });
    }

    // anomalias por célula unidade × natureza (histórico completo da célula)
    const celulas = new Map();
    for (const e of empenhos) {
      const k = `${e.unidade}|${e.natureza}`;
      (celulas.get(k) || celulas.set(k, []).get(k)).push(e);
    }
    const posMes = new Map(listaMeses.map((m, i) => [m, i]));
    for (const lista of celulas.values()) {
      if (lista.length < 8) continue;
      // dessazonaliza cada despesa pelo fator do seu mês, para o pico normal da estação não virar anomalia
      const serie = serieMensal(lista, listaMeses);
      const fatores = serie.slice(0, 12).filter((v) => v > 0).length >= 10 ? indicesSazonais(serie.slice(0, 12)) : Array(12).fill(1);
      const fatorDe = (e) => Math.max(0.35, fatores[(posMes.get(mesDe(e.data)) ?? 0) % 12]);
      const ajustados = lista.map((e) => e.valor / fatorDe(e));
      for (const r of valoresAtipicos(ajustados)) {
        const e = lista[r.i];
        const tipico = r.mediana * fatorDe(e);
        // além do escore z, exige valor desproporcional: ao menos 3 vezes o valor típico para o mês
        if (e.valor < materialidade || e.valor < 3 * tipico) continue;
        alertas.push({
          tipo: 'atipico', metodo: 'Mineração de dados (identificação de anomalias)',
          titulo: `Despesa atípica: ${e.natureza}`, unidade: e.unidade, natureza: e.natureza,
          impacto: e.valor - tipico, itens: [e], z: r.z, mediana: tipico,
        });
      }
    }

    // meses fora do padrão nas séries unidade × natureza
    for (const lista of celulas.values()) {
      const serie = serieMensal(lista, listaMeses);
      for (let k = 0; k < mesesAvaliados; k++) {
        const im = listaMeses.length - 1 - k;
        const r = foraDoPadrao(serie, im);
        // fora do intervalo Ŷ ± 2·Se, acima do piso em R$ e ao menos 20% acima do previsto (materialidade relativa)
        if (!r || !r.acima || r.excesso < materialidade || r.excesso < 0.2 * r.previsto) continue;
        alertas.push({
          tipo: 'mes', metodo: 'Séries temporais e regressão (Ŷ ± 2·Se)',
          titulo: `Gasto do mês acima do esperado: ${lista[0].natureza}`, unidade: lista[0].unidade, natureza: lista[0].natureza,
          impacto: r.excesso, mes: listaMeses[im], ...r, serie,
        });
      }
    }

    // liga o mês acima do esperado ao possível pagamento em duplicidade do mesmo mês: é o mesmo fato
    for (const m of alertas.filter((a) => a.tipo === 'mes')) {
      const dup = alertas.find((d) => d.tipo === 'duplicidade' && d.unidade === m.unidade && d.natureza === m.natureza && d.itens.every((e) => mesDe(e.data) === m.mes));
      if (dup) m.relacionado = dup;
    }
    return alertas.sort((a, b) => b.impacto - a.impacto);
  }

  return {
    soma, media, mediana, mesDe, meses, filtrar, agregar, serieMensal,
    regressaoLinear, somaMovel12, tendencia, indicesSazonais, foraDoPadrao,
    valoresAtipicos, fracionamento, duplicidades, gerarAlertas,
  };
});
