// Testes do motor de análise. Rodar com:  node --test sistema/test/
const test = require('node:test');
const assert = require('node:assert/strict');
const A = require('../analise.js');
const D = require('../dados-municipio.js');

const perto = (v, esperado, tol) => assert.ok(Math.abs(v - esperado) <= tol, `esperado ${esperado}, obtido ${v}`);

test('regressão reproduz o exemplo do slide (Ragsdale, cap. 9): b0, b1, R² e Se', () => {
  const X = [30, 40, 40, 50, 60, 70, 70, 70, 80, 90];
  const Y = [184.4, 279.1, 244.0, 314.2, 382.2, 450.2, 423.6, 410.2, 500.4, 505.3];
  const r = A.regressaoLinear(X, Y);
  perto(r.b0, 36.342, 0.0005);
  perto(r.b1, 5.550, 0.0005);
  perto(r.r2, 0.9691, 0.00005);
  perto(r.se, 20.421, 0.0005);
});

test('intervalo de previsão aproximado do slide: Ŷ ± 2·Se em X = 65 dá 356,250 a 437,934', () => {
  // o slide usa os coeficientes arredondados: Ŷ = 36,342 + 5,550·65
  const yh = 36.342 + 5.55 * 65;
  perto(yh - 2 * 20.421, 356.25, 0.001);
  perto(yh + 2 * 20.421, 437.934, 0.001);
});

test('fracionamento: soma das dispensas da mesma unidade e natureza no exercício (art. 75, §1º)', () => {
  const e = (data, unidade, natureza, valor, modalidade = 'Dispensa por valor') => ({ data, unidade, natureza, valor, modalidade });
  const lim = 65492.11;
  const base = [e('2026-02-01', 'Adm', 'Papel', 25000), e('2026-05-01', 'Adm', 'Papel', 25000)];
  assert.equal(A.fracionamento(base, 2026, lim).length, 0, '50 mil não passa do limite');
  const tres = [...base, e('2026-08-01', 'Adm', 'Papel', 25000)];
  const g = A.fracionamento(tres, 2026, lim);
  assert.equal(g.length, 1);
  assert.equal(g[0].total, 75000);
  assert.equal(A.fracionamento([...base, e('2026-08-01', 'Adm', 'Limpeza', 25000)], 2026, lim).length, 0, 'naturezas diferentes não somam');
  assert.equal(A.fracionamento([...base, e('2026-08-01', 'Saúde', 'Papel', 25000)], 2026, lim).length, 0, 'unidades diferentes não somam');
  assert.equal(A.fracionamento([...base, e('2026-08-01', 'Adm', 'Papel', 25000, 'Pregão')], 2026, lim).length, 0, 'pregão não entra na soma');
  assert.equal(A.fracionamento([...base, e('2025-08-01', 'Adm', 'Papel', 25000)], 2026, lim).length, 0, 'outro exercício não soma');
});

test('duplicidade: mesmo fornecedor, mesmo valor e até 7 dias', () => {
  const e = (id, data, valor, fornecedor = 'X') => ({ id, data, valor, fornecedor });
  assert.equal(A.duplicidades([e(1, '2026-09-22', 100.5), e(2, '2026-09-25', 100.5)]).length, 1);
  assert.equal(A.duplicidades([e(1, '2026-09-01', 100.5), e(2, '2026-09-25', 100.5)]).length, 0, 'datas distantes');
  assert.equal(A.duplicidades([e(1, '2026-09-22', 100.5), e(2, '2026-09-23', 100.51)]).length, 0, 'valores diferentes');
  assert.equal(A.duplicidades([e(1, '2026-09-22', 100.5), e(2, '2026-09-23', 100.5, 'Y')]).length, 0, 'fornecedores diferentes');
});

test('valores atípicos: mediana e MAD apontam só o valor fora da curva', () => {
  const v = [5000, 6000, 5500, 6200, 5800, 5900, 6100, 40000];
  const at = A.valoresAtipicos(v);
  assert.deepEqual(at.map((r) => r.i), [7]);
});

test('tendência pela soma móvel de 12 meses ignora sazonalidade pura', () => {
  const saz = D.SAZ.escolar;
  const serie = Array.from({ length: 24 }, (_, i) => 100000 * saz[(i + 10) % 12]);
  const t = A.tendencia(serie);
  perto(t.reg.b1, 0, 1e-6);
  perto(t.variacao, 0, 1e-9);
});

test('sem padrões plantados, as sementes de referência não geram alerta', () => {
  for (const semente of [1, 7, 42, 2025, 31337, 20261119]) {
    const { listaMeses, empenhos } = D.gerar(A, { semente, semPadroes: true });
    const al = A.gerarAlertas(empenhos, { listaMeses, ano: D.ANO, limiteDispensa: D.LIMITE_DISPENSA_2026 });
    assert.equal(al.length, 0, `semente ${semente}: ${al.map((a) => a.tipo + ' ' + a.unidade + ' ' + a.natureza).join('; ')}`);
  }
});

test('com 4 problemas e 2 aumentos plantados, a central gera exatamente os 6 alertas esperados', () => {
  const { listaMeses, empenhos } = D.gerar(A);
  const al = A.gerarAlertas(empenhos, { listaMeses, ano: D.ANO, limiteDispensa: D.LIMITE_DISPENSA_2026 });
  const chaves = al.map((a) => `${a.tipo}|${a.unidade}|${a.natureza}`).sort();
  assert.deepEqual(chaves, [
    'atipico|Assistência Social|Cestas básicas',
    'duplicidade|Obras e Infraestrutura|Combustíveis',
    'fracionamento|Administração|Material de expediente',
    'mes|Educação|Transporte escolar',
    'mes|Obras e Infraestrutura|Combustíveis',
    'mes|Obras e Infraestrutura|Manutenção predial',
  ]);
  // as dispensas legítimas do Gabinete (abaixo do limite somadas) não geram alerta
  assert.ok(!al.some((a) => a.unidade === 'Gabinete'));
  // o mês de combustível de setembro é efeito da duplicidade e vem ligado a ela
  const mesComb = al.find((a) => a.tipo === 'mes' && a.natureza === 'Combustíveis');
  assert.equal(mesComb.relacionado && mesComb.relacionado.tipo, 'duplicidade');
});

test('calibração no simulador: no máximo 2 alertas falsos em 200 municípios sem problemas plantados', () => {
  // os limites foram ajustados neste mesmo simulador; o número não é a taxa esperada em dados reais
  let falsos = 0;
  for (let semente = 1; semente <= 200; semente++) {
    const { listaMeses, empenhos } = D.gerar(A, { semente, semPadroes: true });
    falsos += A.gerarAlertas(empenhos, { listaMeses, ano: D.ANO, limiteDispensa: D.LIMITE_DISPENSA_2026 }).length;
  }
  assert.ok(falsos <= 2, `${falsos} alertas falsos`);
});

test('o gerador é determinístico', () => {
  const a = D.gerar(A).empenhos;
  const b = D.gerar(A).empenhos;
  assert.equal(a.length, b.length);
  assert.equal(A.soma(a.map((e) => e.valor)), A.soma(b.map((e) => e.valor)));
});
