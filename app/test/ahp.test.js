/* eslint-disable @typescript-eslint/no-require-imports -- teste em CommonJS, roda com node --test */
// Teste de aceitação: o motor precisa reproduzir o exemplo resolvido nos slides
// da Semana 09 (escolha de proposta de emprego: Google, Microsoft, Amazon, Apple).
// Rodar com:  npm test (ou node --test test/ahp.test.js)
const test = require('node:test');
const assert = require('node:assert/strict');
const AHP = require('../src/lib/motores/ahp.js');

const perto = (atual, esperado, casas = 3) =>
  assert.ok(Math.abs(atual - esperado) < 0.5 * 10 ** -casas, `esperado ${esperado}, obtido ${atual.toFixed(casas + 2)}`);

// Critérios: Salário, Local, Projeto (slide 22)
const criterios = AHP.analisarMatriz(AHP.montarMatriz(3, { '0-1': 5, '0-2': 1 / 3, '1-2': 1 / 7 }));

// Alternativas por critério (slide 36): Google, Microsoft, Amazon, Apple
const salario = AHP.analisarMatriz(
  AHP.montarMatriz(4, { '0-1': 3, '0-2': 5, '0-3': 1 / 3, '1-2': 3, '1-3': 1 / 5, '2-3': 1 / 9 })
);
const local = AHP.analisarMatriz(
  AHP.montarMatriz(4, { '0-1': 1 / 3, '0-2': 5, '0-3': 1 / 5, '1-2': 3, '1-3': 1 / 5, '2-3': 1 / 7 })
);
const projeto = AHP.analisarMatriz(
  AHP.montarMatriz(4, { '0-1': 3, '0-2': 5, '0-3': 7, '1-2': 4, '1-3': 6, '2-3': 2 })
);

test('somas das colunas dos critérios (slide 24)', () => {
  perto(criterios.somaColunas[0], 4.2);
  perto(criterios.somaColunas[1], 13.0);
  perto(criterios.somaColunas[2], 1.476);
});

test('vetor de prioridades dos critérios (slide 27): 28,3% / 7,4% / 64,3%', () => {
  perto(criterios.pesos[0], 0.283);
  perto(criterios.pesos[1], 0.074);
  perto(criterios.pesos[2], 0.643);
});

test('consistência dos critérios (slide 34): λmax 3,066, CI 0,033, CR 0,056', () => {
  perto(criterios.lambdaMax, 3.066);
  perto(criterios.ci, 0.033);
  // Valor exato: 0,0565, que arredonda para o 0,056 do slide.
  assert.ok(criterios.cr > 0.056 && criterios.cr < 0.057, `CR = ${criterios.cr}`);
  assert.equal(criterios.consistente, true);
});

test('prioridades locais das alternativas (slide 37)', () => {
  [0.256, 0.117, 0.051, 0.576].forEach((v, i) => perto(salario.pesos[i], v));
  [0.150, 0.198, 0.057, 0.595].forEach((v, i) => perto(local.pesos[i], v));
  [0.547, 0.295, 0.099, 0.058].forEach((v, i) => perto(projeto.pesos[i], v));
});

test('decisão final (slide 37): Google 43,56%, Apple 24,44%, Microsoft 23,78%, Amazon 8,23%', () => {
  const r = AHP.sintetizar(criterios.pesos, [salario.pesos, local.pesos, projeto.pesos]);
  // O slide arredonda as prioridades locais para 3 casas antes de multiplicar,
  // por isso a comparação é feita com tolerância de 0,1 ponto percentual.
  const esperado = [0.4356, 0.2378, 0.0823, 0.2444];
  esperado.forEach((v, i) => assert.ok(Math.abs(r.pontuacoes[i] - v) < 0.001, `alt ${i}: ${r.pontuacoes[i]}`));
  assert.deepEqual(r.ranking.map((x) => x.indice), [0, 3, 1, 2]);
  perto(r.pontuacoes.reduce((s, v) => s + v, 0), 1, 6);
});

test('matriz inconsistente é detectada e o par culpado é apontado', () => {
  // A > B (5), B > C (5), mas C > A (3): viola a transitividade (slide 29)
  const ruim = AHP.analisarMatriz(AHP.montarMatriz(3, { '0-1': 5, '0-2': 1 / 3, '1-2': 5 }));
  assert.ok(ruim.cr > 0.1, `CR deveria passar de 0,10: ${ruim.cr}`);
  assert.equal(ruim.consistente, false);
  const [pior] = AHP.diagnosticarInconsistencia(ruim);
  assert.ok(pior.desvio > 0);
  assert.ok(AHP.VALORES_SAATY.includes(pior.sugerido));
});

test('agregação de grupo por média geométrica preserva a reciprocidade', () => {
  const a = AHP.montarMatriz(3, { '0-1': 3, '0-2': 5, '1-2': 2 });
  const b = AHP.montarMatriz(3, { '0-1': 1 / 3, '0-2': 1, '1-2': 1 / 2 });
  const g = AHP.agregarGrupo([a, b]);
  perto(g[0][1], 1, 9); // sqrt(3 × 1/3) = 1
  perto(g[0][2], Math.sqrt(5), 9);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) perto(g[i][j] * g[j][i], 1, 9);
});

test('reponderação mantém a soma 1 e a proporção dos demais critérios', () => {
  const w = AHP.reponderar([0.5, 0.3, 0.2], 0, 0.2);
  perto(w.reduce((s, v) => s + v, 0), 1, 9);
  perto(w[1] / w[2], 1.5, 9);
});

test('sensibilidade encontra ponto de virada no exemplo do slide', () => {
  const { viradas } = AHP.sensibilidade(criterios.pesos, [salario.pesos, local.pesos, projeto.pesos], 2);
  // Com pouco peso em "Projeto", a Apple lidera; com muito peso, o Google lidera.
  assert.ok(viradas.some((v) => v.de === 3 && v.para === 0), JSON.stringify(viradas));
});

test('prioridades derivadas de dado numérico (menor preço é melhor)', () => {
  const p = AHP.prioridadesPorDado([10, 20], true);
  perto(p[0], 2 / 3, 9);
  perto(p[1], 1 / 3, 9);
});

// ---- Estudos de contratação (estudos.js) ----
const { CENARIOS, resolverCenario } = require('../src/lib/motores/estudos.js');

test('cenário "aula" via resolverCenario reproduz o slide', () => {
  const r = resolverCenario(AHP, CENARIOS.aula);
  assert.deepEqual(r.sintese.ranking.map((x) => x.indice), [0, 3, 1, 2]);
  assert.ok(Math.abs(r.sintese.pontuacoes[0] - 0.4356) < 0.001);
});

test('estudo do transporte escolar: julgamentos consistentes e decisores divergentes', () => {
  const c = CENARIOS.transporte;
  const r = resolverCenario(AHP, c);
  r.individuais.forEach((x) => assert.ok(x.cr <= 0.1, `CR individual ${x.cr}`));
  assert.ok(r.grupo.cr <= 0.1);
  r.locais.filter((l) => l.tipo === 'par').forEach((l) => assert.ok(l.cr <= 0.1, `CR local ${l.cr}`));
  const lideres = new Set(r.sintesesIndividuais.map((s) => s.ranking[0].indice));
  assert.ok(lideres.size >= 2, 'os decisores deveriam preferir soluções diferentes');
});
