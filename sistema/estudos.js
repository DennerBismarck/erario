/*
 * Estudos de contratação (AHP) do Erário, com dados FICTÍCIOS.
 * O cenário "transporte" nasce do alerta de aumento no transporte escolar; "aula" reproduz o slide.
 *
 * Convenção dos julgamentos: { "i-j": v } com i < j  ⇒  o item i é v vezes
 * mais importante (ou melhor) que o item j, na escala de Saaty.
 */
(function (root) {
  const CENARIOS = {
    transporte: {
      id: 'transporte',
      titulo: 'Transporte escolar rural',
      condominio: 'Prefeitura Municipal de Serra Clara/RN (fictícia)',
      objetivo: 'Escolher a solução para o transporte escolar rural a partir de 2027',
      assembleia: 'Estudo técnico preliminar, Secretaria de Educação',
      criterios: [
        { nome: 'Custo em 5 anos', descricao: 'Custo total estimado no período, com aquisição, operação e manutenção', tipo: 'dado', campo: 'custo', menorEhMelhor: true, unidade: 'R$ milhões' },
        { nome: 'Prazo para iniciar', descricao: 'Dias até o serviço começar a funcionar', tipo: 'dado', campo: 'prazo', menorEhMelhor: true, unidade: 'dias' },
        { nome: 'Segurança', descricao: 'Condição dos veículos, capacitação dos motoristas e controle da Prefeitura sobre o serviço', tipo: 'par' },
        { nome: 'Continuidade', descricao: 'Risco de o serviço parar por quebra, falta de motorista ou rescisão', tipo: 'par' },
        { nome: 'Fiscalização', descricao: 'Esforço da Prefeitura para gerir e fiscalizar a solução (menos esforço é melhor)', tipo: 'par' },
      ],
      alternativas: [
        { nome: 'Frota própria', custo: 3.4, prazo: 240, nota: 'Compra de 4 micro-ônibus; motoristas e manutenção da Prefeitura' },
        { nome: 'Locação com motorista', custo: 5.6, prazo: 45, nota: 'Contrato com reposição do veículo em até 24 h' },
        { nome: 'Terceirização por rota', custo: 4.5, prazo: 60, nota: 'Pagamento por quilômetro rodado; a empresa responde pela continuidade' },
      ],
      avaliacaoAlternativas: {
        2: { '0-1': 3, '0-2': 4, '1-2': 2 },
        3: { '0-1': 1 / 2, '0-2': 1 / 3, '1-2': 1 / 2 },
        4: { '0-1': 1 / 3, '0-2': 1 / 5, '1-2': 1 / 3 },
      },
      decisores: [
        { nome: 'Ana Paula Linhares', papel: 'Secretária de Educação', foco: 'Segurança e continuidade',
          julgamentos: { '0-1': 2, '0-2': 1 / 4, '0-3': 1 / 3, '0-4': 2, '1-2': 1 / 5, '1-3': 1 / 4, '1-4': 1, '2-3': 2, '2-4': 5, '3-4': 3 } },
        { nome: 'Márcio Batista', papel: 'Controlador interno', foco: 'Custo',
          julgamentos: { '0-1': 5, '0-2': 2, '0-3': 3, '0-4': 3, '1-2': 1 / 3, '1-3': 1 / 2, '1-4': 1 / 2, '2-3': 2, '2-4': 2, '3-4': 1 } },
        { nome: 'Juliana Freire', papel: 'Agente de contratação', foco: 'Prazo e fiscalização',
          julgamentos: { '0-1': 1 / 2, '0-2': 1, '0-3': 1, '0-4': 1 / 2, '1-2': 2, '1-3': 2, '1-4': 1, '2-3': 1, '2-4': 1 / 2, '3-4': 1 / 2 } },
      ],
    },

    aula: {
      id: 'aula',
      titulo: 'Exemplo da aula (validação)',
      condominio: 'Slides da Semana 09, Prof. Flavius Gorgônio',
      objetivo: 'Escolher uma proposta de emprego',
      assembleia: 'Reprodução do exemplo resolvido em sala',
      criterios: [
        { nome: 'Salário', descricao: 'Proposta salarial', tipo: 'par' },
        { nome: 'Local', descricao: 'Local de trabalho', tipo: 'par' },
        { nome: 'Projeto', descricao: 'Projeto a ser desenvolvido', tipo: 'par' },
      ],
      alternativas: [{ nome: 'Google' }, { nome: 'Microsoft' }, { nome: 'Amazon' }, { nome: 'Apple' }],
      avaliacaoAlternativas: {
        0: { '0-1': 3, '0-2': 5, '0-3': 1 / 3, '1-2': 3, '1-3': 1 / 5, '2-3': 1 / 9 },
        1: { '0-1': 1 / 3, '0-2': 5, '0-3': 1 / 5, '1-2': 3, '1-3': 1 / 5, '2-3': 1 / 7 },
        2: { '0-1': 3, '0-2': 5, '0-3': 7, '1-2': 4, '1-3': 6, '2-3': 2 },
      },
      decisores: [
        { nome: 'Exemplo do slide', papel: 'Decisor único', foco: 'Projeto', julgamentos: { '0-1': 5, '0-2': 1 / 3, '1-2': 1 / 7 } },
      ],
    },
  };

  /** Executa o AHP completo de um cenário (usado pela interface e pelos testes). */
  function resolverCenario(AHP, c, opcoes = {}) {
    const nC = c.criterios.length;
    const nA = c.alternativas.length;
    const ativos = opcoes.decisoresAtivos || c.decisores.map(() => true);
    const individuais = c.decisores.map((d) => AHP.analisarMatriz(AHP.montarMatriz(nC, d.julgamentos)));
    const matrizesAtivas = individuais.filter((_, i) => ativos[i]).map((r) => r.matriz);
    const grupo = AHP.analisarMatriz(
      matrizesAtivas.length === 1 ? matrizesAtivas[0] : AHP.agregarGrupo(matrizesAtivas)
    );
    const locais = c.criterios.map((cr, k) => {
      if (cr.tipo === 'dado') {
        const valores = c.alternativas.map((a) => a[cr.campo]);
        return { tipo: 'dado', pesos: AHP.prioridadesPorDado(valores, cr.menorEhMelhor), valores };
      }
      return { tipo: 'par', ...AHP.analisarMatriz(AHP.montarMatriz(nA, c.avaliacaoAlternativas[k])) };
    });
    const prioridades = locais.map((l) => l.pesos);
    const sintese = AHP.sintetizar(grupo.pesos, prioridades);
    const sintesesIndividuais = individuais.map((r) => AHP.sintetizar(r.pesos, prioridades));
    return { individuais, grupo, locais, prioridades, sintese, sintesesIndividuais };
  }

  const api = { CENARIOS, resolverCenario };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ESTUDOS = api;
})(typeof self !== 'undefined' ? self : this);
