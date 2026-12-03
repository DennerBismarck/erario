/*
 * Dados FICTÍCIOS do Erário: Prefeitura Municipal de Serra Clara/RN (município inexistente).
 * Fornecedores, pessoas e valores são inventados. O gerador usa semente fixa, então
 * produz exatamente os mesmos empenhos no navegador e no Node.
 *
 * Padrões plantados de propósito, para a demonstração e os testes:
 *   P1  Saúde · Medicamentos ............... crescimento contínuo (~2%/mês)
 *   P2  Educação · Transporte escolar ...... crescimento e novo contrato a partir de 08/2026
 *   P3  Administração · Material de expediente  dispensas por valor que somam mais que o limite em 2026
 *   P4  Obras · Combustíveis ............... dois pagamentos iguais ao mesmo posto em 3 dias
 *   P5  Assistência Social · Cestas básicas  um empenho muito acima do histórico
 *   P6  Obras · Manutenção predial ......... outubro/2026 bem acima do esperado
 */
(function (root) {
  const MUNICIPIO = { nome: 'Serra Clara', uf: 'RN', ficticio: true };
  const INICIO = '2024-11';
  const FIM = '2026-10';
  const ANO = 2026;
  // Lei 14.133/2021, art. 75, II, valor atualizado pelo Decreto nº 12.807/2025 (vigente em 2026)
  const LIMITE_DISPENSA_2026 = 65492.11;

  // perfis sazonais (fator por mês do calendário, jan = índice 0)
  const SAZ = {
    plano: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    escolar: [0.15, 0.9, 1.15, 1.1, 1.1, 1.05, 0.35, 1.05, 1.1, 1.1, 1.1, 0.75],
    estiagem: [0.85, 0.75, 0.7, 0.7, 0.8, 0.9, 1.0, 1.1, 1.25, 1.3, 1.3, 1.2],
    chuvoso: [0.9, 1.4, 1.6, 1.5, 1.2, 0.8, 0.7, 0.7, 0.8, 0.9, 0.8, 0.8],
    verao: [1.15, 1.15, 1.1, 1.0, 0.9, 0.85, 0.85, 0.9, 0.95, 1.0, 1.05, 1.1],
  };

  const F = {
    merenda: ['Nutrir Alimentos do Sertão', 'Distribuidora Pão de Cada Dia', 'Cooperativa Agrofamiliar Sabiá'],
    transporte: ['Rota Segura Locações', 'Locavale Veículos'],
    medicamentos: ['Medilar Distribuidora', 'Botica Central Hospitalar'],
    hospitalar: ['Botica Central Hospitalar', 'Cirúrgica Vida Plena'],
    combustivel: ['Posto Chapada Alta', 'Auto Posto Mandacaru Azul'],
    obras: ['Construtora Pedra Lisa', 'Alvenaria Boa Vista Construções'],
    manutencao: ['Prumo Manutenção Predial', 'Reparo Fácil Serviços'],
    ti: ['Byteserra Tecnologia', 'Nuvem Clara Sistemas'],
    expediente: ['Papelaria Ponto e Vírgula', 'Escritório Total Suprimentos', 'Grafite Comércio de Papéis'],
    cestas: ['Mercantil Bom Preço Serra Clara', 'Atacado Três Irmãos'],
    energia: ['Concessionária de energia (fictícia)'],
    maquinas: ['Terraplenagem Rocha Firme'],
    grafica: ['Gráfica Folha Nova'],
    limpeza: ['Atacado Três Irmãos', 'Higiclean Produtos de Limpeza'],
  };

  // células do cubo: unidade × natureza, com gasto mensal base (R$), sazonalidade e fornecedores
  const CELULAS = [
    { unidade: 'Educação', natureza: 'Merenda escolar', base: 185000, saz: 'escolar', forn: 'merenda' },
    { unidade: 'Educação', natureza: 'Transporte escolar', base: 150000, saz: 'escolar', forn: 'transporte', padrao: 'P2' },
    { unidade: 'Educação', natureza: 'Manutenção predial', base: 38000, saz: 'plano', forn: 'manutencao' },
    { unidade: 'Educação', natureza: 'Material de expediente', base: 12000, saz: 'escolar', forn: 'expediente' },
    { unidade: 'Saúde', natureza: 'Medicamentos', base: 210000, saz: 'plano', forn: 'medicamentos', padrao: 'P1' },
    { unidade: 'Saúde', natureza: 'Material hospitalar', base: 88000, saz: 'plano', forn: 'hospitalar' },
    { unidade: 'Saúde', natureza: 'Combustíveis', base: 34000, saz: 'plano', forn: 'combustivel' },
    { unidade: 'Saúde', natureza: 'Serviços de TI', base: 24000, saz: 'plano', forn: 'ti' },
    { unidade: 'Obras e Infraestrutura', natureza: 'Combustíveis', base: 58000, saz: 'estiagem', forn: 'combustivel', padrao: 'P4' },
    { unidade: 'Obras e Infraestrutura', natureza: 'Obras e reformas', base: 260000, saz: 'estiagem', forn: 'obras' },
    { unidade: 'Obras e Infraestrutura', natureza: 'Manutenção predial', base: 44000, saz: 'plano', forn: 'manutencao', padrao: 'P6' },
    { unidade: 'Administração', natureza: 'Serviços de TI', base: 52000, saz: 'plano', forn: 'ti' },
    { unidade: 'Administração', natureza: 'Energia elétrica', base: 78000, saz: 'verao', forn: 'energia' },
    { unidade: 'Administração', natureza: 'Material de limpeza', base: 9000, saz: 'plano', forn: 'limpeza' },
    { unidade: 'Assistência Social', natureza: 'Cestas básicas', base: 46000, saz: 'plano', forn: 'cestas', padrao: 'P5' },
    { unidade: 'Agricultura', natureza: 'Horas-máquina', base: 36000, saz: 'chuvoso', forn: 'maquinas' },
    { unidade: 'Agricultura', natureza: 'Combustíveis', base: 18000, saz: 'chuvoso', forn: 'combustivel' },
    { unidade: 'Gabinete', natureza: 'Serviços gráficos', base: 0, saz: 'plano', forn: 'grafica' },
  ];

  // dotação atualizada de 2026 por unidade (R$), para o acompanhamento da execução
  const DOTACAO_2026 = {
    'Educação': 4950000, 'Saúde': 5150000, 'Obras e Infraestrutura': 5100000,
    'Administração': 1900000, 'Assistência Social': 620000, 'Agricultura': 700000, 'Gabinete': 120000,
  };

  /** Gerador pseudoaleatório mulberry32 (determinístico). */
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /** Gera os empenhos. `opcoes.semente` muda o sorteio; `opcoes.semPadroes` gera só o comportamento normal. */
  function gerar(ANALISE, opcoes = {}) {
    const rnd = mulberry32(opcoes.semente ?? 20261119);
    const comPadroes = !opcoes.semPadroes;
    const listaMeses = ANALISE.meses(INICIO, FIM);
    const empenhos = [];
    const seq = {};
    const centavos = (v) => Math.round(v * 100) / 100;
    const add = (data, cel, fornecedorNome, valor, modalidade, descricao) => {
      const ano = data.slice(0, 4);
      seq[ano] = (seq[ano] || 0) + 1;
      empenhos.push({
        id: `${ano}NE${String(seq[ano]).padStart(5, '0')}`, data, unidade: cel.unidade, natureza: cel.natureza,
        fornecedor: fornecedorNome, fornecedorNome, modalidade, valor: centavos(valor), descricao: descricao || cel.natureza,
      });
    };
    const diaUtil = (mes, d) => `${mes}-${String(Math.min(28, Math.max(1, d))).padStart(2, '0')}`;

    listaMeses.forEach((mes, t) => {
      const cal = Number(mes.slice(5)) - 1;
      for (const cel of CELULAS) {
        if (!cel.base) continue;
        let alvo = cel.base * SAZ[cel.saz][cal] * (1 + (rnd() - 0.5) * 0.12);
        if (comPadroes && cel.padrao === 'P1') alvo *= Math.pow(1.02, t);
        if (comPadroes && cel.padrao === 'P2') alvo *= Math.pow(1.012, t) * (mes >= '2026-08' ? 1.3 : 1);
        if (comPadroes && cel.padrao === 'P6' && mes === '2026-10') alvo *= 2.6;
        const k = 2 + Math.floor(rnd() * 3); // 2 a 4 empenhos no mês
        const pesos = Array.from({ length: k }, () => 0.7 + rnd() * 0.6);
        const sp = pesos.reduce((s, x) => s + x, 0);
        pesos.forEach((p, i) => {
          const forn = F[cel.forn][Math.floor(rnd() * F[cel.forn].length)];
          add(diaUtil(mes, 3 + Math.floor((i + rnd()) * (24 / k))), cel, forn, (alvo * p) / sp, 'Pregão (registro de preços)');
        });
      }
    });

    const cel = (u, n) => CELULAS.find((c) => c.unidade === u && c.natureza === n);
    if (!comPadroes) {
      empenhos.sort((a, b) => a.data.localeCompare(b.data) || a.id.localeCompare(b.id));
      return { listaMeses, empenhos };
    }
    // P3: dispensas por valor de material de expediente na Administração em 2026
    const exp = { unidade: 'Administração', natureza: 'Material de expediente' };
    [['2026-02-10', 'Papelaria Ponto e Vírgula', 14870.4], ['2026-04-07', 'Escritório Total Suprimentos', 16320.0],
     ['2026-06-16', 'Papelaria Ponto e Vírgula', 15985.9], ['2026-08-11', 'Grafite Comércio de Papéis', 13740.55],
     ['2026-10-06', 'Escritório Total Suprimentos', 12460.0]]
      .forEach(([d, f, v]) => add(d, exp, f, v, 'Dispensa por valor', 'Material de expediente (dispensa)'));
    // dispensas legítimas, abaixo do limite somadas no exercício
    const graf = cel('Gabinete', 'Serviços gráficos');
    add('2026-03-12', graf, 'Gráfica Folha Nova', 18900.0, 'Dispensa por valor', 'Impressão de material informativo');
    add('2026-09-15', graf, 'Gráfica Folha Nova', 21350.0, 'Dispensa por valor', 'Impressão de material informativo');
    // P4: mesmo posto, mesmo valor, 3 dias de diferença
    const comb = cel('Obras e Infraestrutura', 'Combustíveis');
    add('2026-09-22', comb, 'Posto Chapada Alta', 23418.6, 'Pregão (registro de preços)', 'Óleo diesel para máquinas');
    add('2026-09-25', comb, 'Posto Chapada Alta', 23418.6, 'Pregão (registro de preços)', 'Óleo diesel para máquinas');
    // P5: empenho de cestas básicas muito acima do histórico
    add('2026-07-14', cel('Assistência Social', 'Cestas básicas'), 'Atacado Três Irmãos', 118400.0, 'Pregão (registro de preços)', 'Cestas básicas');

    empenhos.sort((a, b) => a.data.localeCompare(b.data) || a.id.localeCompare(b.id));
    return { listaMeses, empenhos };
  }


  const api = { MUNICIPIO, INICIO, FIM, ANO, LIMITE_DISPENSA_2026, CELULAS, DOTACAO_2026, gerar, mulberry32, SAZ };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.MUNICIPIO_DADOS = api;
})(typeof self !== 'undefined' ? self : this);
