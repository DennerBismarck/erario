/*
 * Para que serve cada página e o que cada indicador quer dizer. Fonte única: as páginas mostram estes textos
 * (componentes Serve e ComoLer) e o relatório de funcionalidades usa as mesmas definições.
 */
import { MUNICIPIO } from './municipio';

export type Termo = { termo: string; significado: string };
export type Pagina = { titulo: string; serve: string; metodo?: string; termos: Termo[] };

const EMPENHADO: Termo = {
  termo: 'Empenhado',
  significado: 'Valor que a Prefeitura reservou no orçamento para uma despesa (Lei 4.320/1964, art. 58). É o primeiro estágio do gasto: depois vêm a liquidação, quando o serviço ou bem é entregue, e o pagamento. Todas as análises usam o empenho, porque é ele que o TCE-RN publica em detalhe.',
};

export const GLOSSARIO = {
  painel: {
    titulo: 'Painel',
    serve: 'Visão geral do ano: se o gasto está acima do ano passado, para onde vai o dinheiro, quanto deve fechar em dezembro e o que precisa de atenção agora.',
    metodo: 'Business Intelligence (indicadores comparados com o mesmo período do ano anterior) e séries temporais (projeção até dezembro).',
    termos: [
      EMPENHADO,
      { termo: 'Empenhado no ano', significado: 'Soma dos empenhos de janeiro até o último mês em que os três órgãos já informaram dados. A variação compara com os mesmos meses do ano anterior, para não comparar um ano incompleto com um ano inteiro.' },
      { termo: 'Fornecedores e serviços', significado: 'Parte do gasto que vai para empresas e prestadores: compras, obras, serviços e locações. É onde a gestão tem mais margem de decisão. Folha de pessoal, dívida e repasses ficam de fora.' },
      { termo: 'Maior aumento em 12 meses', significado: 'Categoria de fornecedores cujo gasto dos últimos 12 meses mais cresceu em reais contra os 12 meses anteriores. Usa reais, e não percentual, porque um percentual alto sobre um valor pequeno pesa pouco no orçamento.' },
      { termo: 'Fornecedores projetados', significado: 'Estimativa do total do ano: o que já foi empenhado mais a previsão dos meses que faltam, feita com tendência e índices sazonais. A faixa é a previsão mais ou menos dois erros-padrão (Ŷ ± 2·Se). Passe o mouse para ver o erro medido em testes retroativos.' },
      { termo: 'Pontos de atenção', significado: 'Quantidade de alertas dos últimos 3 meses ainda não conferidos. O detalhe fica na página Alertas.' },
      { termo: 'Composição', significado: 'Divisão do empenhado no ano entre pessoal e encargos, fornecedores e serviços, e dívida, repasses e outros. O grupo de cada empenho é deduzido do texto da justificativa.' },
      { termo: 'Balanço orçamentário', significado: 'Dotação é o valor autorizado no orçamento, já com os créditos adicionais. Empenhado, liquidado e pago mostram quanto dessa autorização virou compromisso, entrega e pagamento. Vem do Anexo 01 do SIAI e cobre só a Prefeitura.' },
      { termo: 'Execução financeira', significado: 'Para os maiores empenhos de fornecedores, quanto já foi liquidado e pago. Mostra se o compromisso assumido está virando pagamento.' },
    ],
  },
  despesas: {
    titulo: 'Despesas',
    serve: 'Responde quanto se gastou, com o quê, com quem e quando, em qualquer combinação de filtros. É a página para investigar um número que chamou atenção em outra tela.',
    metodo: 'BI e OLAP: cubo de dados em esquema estrela (fato empenho; dimensões órgão, unidade, subfunção, categoria, credor, grupo, mês e fonte), com filtros (slice e dice) e detalhamento (drill-down).',
    termos: [
      EMPENHADO,
      { termo: 'Agrupar por', significado: 'Escolhe a dimensão das barras. Clicar numa barra filtra por ela e desce um nível, por exemplo de grupo para categoria, de categoria para credor e de credor para mês.' },
      { termo: 'Unidade', significado: 'Unidade orçamentária, em geral uma secretaria. Quando o TCE-RN não informa o nome, ele é deduzido dos textos dos empenhos ("Secretaria Municipal de ...").' },
      { termo: 'Subfunção', significado: 'Área de governo na classificação federal (Portaria MOG 42/1999), como Ensino Fundamental ou Atenção Básica.' },
      { termo: 'Categoria', significado: 'Tipo de gasto definido pelo Erário a partir da justificativa do empenho: combustíveis, transporte escolar, obras, medicamentos e outros. "Outros" é o que nenhuma regra reconheceu. A página Classificação mede o acerto dessas regras.' },
      { termo: 'Fonte', significado: 'TCE-RN: dados publicados pelo tribunal. Planilha: lançamentos importados pela Prefeitura na página Importar.' },
      { termo: 'Pago', significado: 'Quanto do empenho já foi pago. Só é consultado para os maiores empenhos de fornecedores; vazio quer dizer que não foi consultado, e não que nada foi pago.' },
      { termo: 'Exportar CSV', significado: 'Baixa a seleção atual para abrir no Excel (separador ponto e vírgula e vírgula decimal).' },
    ],
  },
  tendencias: {
    titulo: 'Tendências',
    serve: 'Mostra onde o gasto com fornecedores cresce ou cai de forma persistente, para decidir onde revisar contratos, renegociar ou cortar.',
    metodo: 'Regressão linear simples (mínimos quadrados) sobre a soma móvel de 12 meses.',
    termos: [
      { termo: 'Soma de 12 meses', significado: 'Cada ponto é a soma dos 12 meses que terminam naquele mês. Isso tira o efeito da sazonalidade (férias escolares, início do ano letivo) e deixa só a tendência.' },
      { termo: 'Variação', significado: 'Últimos 12 meses contra os 12 meses anteriores. Em vermelho, alta de mais de 5%; em verde, queda de mais de 5%.' },
      { termo: 'Crescimento por mês', significado: 'Inclinação da reta (b1): quanto a soma de 12 meses aumenta, em média, a cada mês.' },
      { termo: 'R²', significado: 'Quanto da variação a reta explica, de 0 a 1. Perto de 1, a tendência é regular; perto de 0, o gasto oscila sem direção clara e a variação deve ser lida com cuidado.' },
      { termo: 'Reta ajustada', significado: 'Ŷ = b0 + b1·t, a reta de mínimos quadrados sobre a soma de 12 meses.' },
      { termo: 'Agrupamento', significado: 'Categoria compara tipos de gasto; Unidade e categoria separa por secretaria; Credor mostra empresas (pessoas físicas não aparecem).' },
    ],
  },
  alertas: {
    titulo: 'Alertas',
    serve: 'Lista empenhos e meses que fogem do padrão, do maior para o menor impacto, para o controle interno conferir antes que vire problema. Cada alerta é um ponto a verificar, não uma conclusão.',
    metodo: 'Mineração de dados (valores atípicos pelo escore z modificado), séries temporais (índices sazonais e limite Ŷ + 2·Se) e uma regra de auditoria (duplicidade).',
    termos: [
      { termo: 'Possível duplicidade', significado: 'Dois empenhos do mesmo credor, com o mesmo valor e a mesma justificativa, no mesmo mês e com até 7 dias de diferença. Quando um vem do TCE-RN e o outro de planilha, o título é "Lançamento repetido entre fontes".' },
      { termo: 'Empenho atípico', significado: 'Empenho muito acima do que o credor costuma receber na mesma unidade e categoria. Exige pelo menos 12 empenhos de histórico, escore z modificado acima de 6 e valor de pelo menos 5 vezes a mediana do credor.' },
      { termo: 'Escore z modificado', significado: 'Distância de um valor à mediana, em desvios absolutos medianos: z = 0,6745·(x − mediana) / MAD. Ao contrário da média e do desvio-padrão, não é distorcido pelos próprios valores extremos.' },
      { termo: 'Mês acima do esperado', significado: 'Mês em que uma unidade gastou numa categoria acima do limite superior previsto (Ŷ + 2·Se), com excesso de pelo menos 20% do previsto. A previsão usa índices sazonais do primeiro ano e a reta de tendência dos meses seguintes até o mês anterior, por isso só existe a partir do 19º mês da série.' },
      { termo: 'Janela de avaliação', significado: 'Quantos meses recentes entram na lista: o último mês, 2, 3 (padrão), 4 ou 6. Um empenho ou mês antigo não vira alerta, porque já não dá para agir sobre ele. A janela não muda os modelos: o histórico do credor, os índices sazonais e a reta usam todos os meses carregados desde o início da série.' },
      { termo: 'Impacto', significado: 'Valor em reais que define a ordem da lista: o valor repetido, o excesso sobre a mediana do credor ou o excesso sobre o previsto.' },
      { termo: 'Limites de valor', significado: 'Frações fixas do gasto anual com fornecedores: 0,005% para duplicidade, 0,1% para atípico e 0,02% para o excesso do mês. Assim a mesma regra serve para um município pequeno e para um grande.' },
      { termo: 'Marcar como verificado', significado: 'Registra que o ponto foi conferido, com uma nota. Ele continua na lista, marcado, e pode ser reaberto.' },
      { termo: 'O que fica de fora', significado: 'Folha, dívida, repasses, pessoas físicas e empenhos por estimativa ou globais (energia, água, combustíveis), que são grandes por natureza (Lei 4.320/1964, art. 60).' },
    ],
  },
  dispensas: {
    titulo: 'Dispensas',
    serve: 'Mostra quanto se contratou sem licitação, com quem e para quê, para acompanhar o uso da dispensa e planejar licitações para o que se repete todo ano.',
    metodo: 'BI: agregação dos termos por ano, tipo de objeto e credor.',
    termos: [
      { termo: 'Dispensa de licitação', significado: 'Contratação direta permitida pela Lei 14.133/2021, art. 75. Por valor, vale abaixo de R$ 65.492,11 para compras e serviços em 2026 (Decreto 12.807/2025); também há dispensa por emergência e outros casos.' },
      { termo: 'Termo', significado: 'Documento que formaliza a dispensa, informado ao TCE-RN no Anexo 38 do SIAI. O link "termo" abre o arquivo publicado.' },
      { termo: 'Tipo de objeto', significado: 'Classificação informada pelo próprio município: compras, serviços, obras e outras.' },
      { termo: 'Limitação', significado: 'O TCE-RN não publica o fundamento legal de cada dispensa. Por isso o sistema não aponta fracionamento de despesa: apenas organiza o que foi informado.' },
    ],
  },
  comparativo: {
    titulo: 'Comparativo',
    serve: `Coloca o gasto por habitante de ${MUNICIPIO.nome} ao lado dos municípios da região, para saber se uma despesa está alta ou baixa em relação a vizinhos.`,
    metodo: 'BI com indicador normalizado (R$ por habitante) e a mediana regional como referência.',
    termos: [
      { termo: 'Por habitante', significado: 'Empenhado no ano pela Prefeitura e pelos fundos de Saúde e de Assistência Social, dividido pela população estimada pelo IBGE.' },
      { termo: 'Região', significado: `${MUNICIPIO.regiao}, da divisão regional do IBGE de 2017. É um critério oficial, e não uma escolha feita a dedo.` },
      { termo: 'Mediana da região', significado: 'Valor do meio quando os municípios são ordenados. É usada em vez da média porque um município muito grande ou muito pequeno não a distorce.' },
      { termo: 'Sem categoria', significado: 'Parte do gasto com fornecedores que as regras não classificaram. Acima de 15% (em vermelho), a comparação por categoria daquele município perde precisão.' },
      { termo: 'Valor em vermelho', significado: `Categoria em que ${MUNICIPIO.nome} gasta mais de 1,5 vez a mediana da região. É um ponto para entender, não uma prova de gasto excessivo.` },
    ],
  },
  relatorio: {
    titulo: 'Relatório',
    serve: 'Junta numa página os números de um mês, para levar à reunião de secretariado, imprimir ou salvar em PDF.',
    metodo: 'Consolida indicadores das outras páginas: BI, tendências, projeção e alertas.',
    termos: [
      { termo: 'Empenhado no mês', significado: 'Total empenhado no mês escolhido, comparado com o mesmo mês do ano anterior.' },
      { termo: 'Acumulado no ano', significado: 'De janeiro até o mês escolhido, comparado com o mesmo período do ano anterior.' },
      { termo: 'Fornecedores no ano', significado: 'Gasto com fornecedores no ano até o mês, com a projeção para dezembro (tendência e índices sazonais).' },
      { termo: 'Dispensas no mês', significado: 'Termos de dispensa expedidos no mês e o valor contratado.' },
      { termo: 'Maiores aumentos', significado: 'As cinco categorias que mais cresceram em reais nos últimos 12 meses (mesmo cálculo da página Tendências).' },
      { termo: 'Pontos em aberto', significado: 'Os dez alertas de maior impacto ainda não conferidos, dos três meses que terminam no mês do relatório.' },
    ],
  },
  contratacao: {
    titulo: 'Contratação',
    serve: 'Apoia duas decisões de planejamento: qual solução contratar para uma necessidade (estudo técnico preliminar) e quais demandas do plano anual entram no orçamento.',
    metodo: 'AHP, o Processo de Análise Hierárquica de Saaty: comparação par a par, vetor de prioridades, razão de consistência, agregação do grupo por média geométrica e análise de sensibilidade.',
    termos: [
      { termo: 'Escolha da solução', significado: 'Compara alternativas para atender uma necessidade (comprar, alugar, terceirizar), como pede a Lei 14.133/2021, art. 18, §1º, V, no estudo técnico preliminar.' },
      { termo: 'Priorização', significado: 'Ordena as demandas do plano anual de contratações pelos critérios do grupo e mostra quais cabem no orçamento disponível.' },
      { termo: 'Votaram', significado: 'Quantos participantes já enviaram as comparações. O resultado do grupo usa só quem votou.' },
      { termo: 'Recomendada', significado: 'Alternativa com a maior pontuação global no AHP. A decisão continua sendo da autoridade competente.' },
      { termo: 'Exemplo fictício', significado: 'Estudo com dados inventados para demonstrar o método.' },
    ],
  },
  estudo: {
    titulo: 'Estudo',
    serve: 'Mostra como o problema foi montado: objetivo, critérios, alternativas, os dados de cada alternativa e quem participa da decisão.',
    metodo: 'AHP: hierarquia de três níveis (objetivo, critérios e alternativas).',
    termos: [
      { termo: 'Dado da proposta', significado: 'Critério medido por um número (custo, prazo). A prioridade de cada alternativa é proporcional ao valor, ou ao inverso dele quando menor é melhor.' },
      { termo: 'Par a par', significado: 'Critério sem número objetivo (segurança, qualidade). As alternativas são comparadas duas a duas na escala de Saaty.' },
      { termo: 'Comparações por participante', significado: 'Cada participante compara os critérios dois a dois: (n² − n) / 2 perguntas para n critérios.' },
      { termo: 'Link de votação', significado: 'Endereço próprio de cada participante, que funciona sem login. Envie só para a pessoa indicada.' },
    ],
  },
  resultado: {
    titulo: 'Resultado',
    serve: 'Mostra a alternativa recomendada, quanto ela ganha das outras e o quanto essa recomendação depende dos pesos escolhidos.',
    metodo: 'AHP: síntese das prioridades, agregação por média geométrica (Forman e Peniwati) e análise de sensibilidade.',
    termos: [
      { termo: 'Pontuação', significado: 'Prioridade global da alternativa: soma, em todos os critérios, de peso do critério × prioridade da alternativa naquele critério. As pontuações somam 100%.' },
      { termo: 'Consistência (CR)', significado: 'Razão de consistência das comparações. Até 0,10, as respostas são coerentes entre si; acima disso, precisam ser revistas.' },
      { termo: 'Barras do ranking', significado: 'Cada cor é a contribuição de um critério para a pontuação, então dá para ver por que uma alternativa venceu.' },
      { termo: 'Pesos por participante', significado: 'Peso que cada pessoa deu a cada critério. A coluna Grupo vem da média geométrica dos julgamentos de todos.' },
      { termo: 'Plano dentro do orçamento', significado: 'Na priorização, segue a ordem do AHP e inclui cada demanda que ainda cabe no saldo. As que não cabem ficam para depois, e as seguintes, mais baratas, ainda podem entrar.' },
      { termo: 'Análise de sensibilidade', significado: 'Simula outro peso para um critério, redistribuindo o restante entre os demais na mesma proporção. O ponto de virada é o peso a partir do qual a alternativa líder muda.' },
    ],
  },
  calculo: {
    titulo: 'Cálculo AHP',
    serve: 'Mostra cada passo do cálculo, como nos slides da disciplina, para conferir o resultado à mão.',
    metodo: 'AHP: matriz de comparação, normalização, vetor de prioridades e verificação de consistência.',
    termos: [
      { termo: 'Matriz de comparação', significado: 'Célula (i, j) = quanto o item da linha é mais importante que o da coluna, na escala de 1 a 9. A célula (j, i) é o inverso.' },
      { termo: 'Normalização', significado: 'Cada célula dividida pela soma da sua coluna.' },
      { termo: 'Vetor de prioridades', significado: 'Média de cada linha da matriz normalizada: são os pesos.' },
      { termo: 'λmax', significado: 'Média das razões entre (matriz × pesos) e os pesos. Numa matriz perfeitamente coerente, é igual a n.' },
      { termo: 'CI', significado: 'Índice de consistência: (λmax − n) / (n − 1).' },
      { termo: 'RI', significado: 'Índice aleatório de Saaty: consistência média de matrizes preenchidas ao acaso, do mesmo tamanho.' },
      { termo: 'CR', significado: 'CI / RI. Até 0,10, o julgamento é aceito.' },
    ],
  },
  justificativa: {
    titulo: 'Justificativa',
    serve: 'Gera o texto da escolha da solução para o estudo técnico preliminar, com método, participantes, pesos, resultado e sensibilidade, pronto para copiar.',
    metodo: 'Síntese do AHP em linguagem de processo administrativo.',
    termos: [
      { termo: 'Levantamento de mercado', significado: 'Parte do ETP em que se comparam as soluções possíveis e se justifica a escolhida (Lei 14.133/2021, art. 18, §1º, V).' },
      { termo: 'Copiar', significado: 'Copia o texto para colar no processo. Revise antes de usar: o texto não substitui a análise técnica.' },
    ],
  },
  novo: {
    titulo: 'Novo estudo',
    serve: 'Cria um estudo de contratação: objetivo, critérios, alternativas ou demandas, avaliação técnica e participantes.',
    metodo: 'AHP: montagem da hierarquia e coleta de julgamentos.',
    termos: [
      { termo: 'Tipo de estudo', significado: 'Escolha da solução compara poucas alternativas para uma necessidade. Priorização ordena até 30 demandas e verifica o orçamento.' },
      { termo: 'Valor numérico', significado: 'Critério com dado objetivo, informado para cada alternativa. Diga se menor ou maior é melhor.' },
      { termo: 'Comparação par a par', significado: 'Critério avaliado por julgamento técnico, comparando as alternativas duas a duas. O CR de cada critério aparece na hora.' },
      { termo: 'Participantes', significado: 'Cada um recebe um link para comparar os critérios. O resultado do grupo é a média geométrica dos votos.' },
    ],
  },
  votar: {
    titulo: 'Votação',
    serve: 'Cada participante diz, comparando dois critérios por vez, qual pesa mais nessa decisão e quanto.',
    metodo: 'AHP: escala fundamental de Saaty e razão de consistência.',
    termos: [
      { termo: 'Escala de 1 a 9', significado: '1 é igual importância, 3 moderadamente mais, 5 mais importante, 7 muito mais e 9 extremamente mais; 2, 4, 6 e 8 ficam no meio. Arraste para o lado do critério que pesa mais.' },
      { termo: 'Seus pesos', significado: 'Pesos calculados a partir das suas respostas, atualizados a cada mudança.' },
      { termo: 'CR', significado: 'Mede se as respostas se contradizem (por exemplo, A > B, B > C e C > A). Acima de 0,10 o voto não é aceito, e o sistema aponta as comparações mais incoerentes e sugere um valor para cada uma.' },
    ],
  },
  importar: {
    titulo: 'Importar',
    serve: 'Inclui despesas que a Prefeitura já tem e o portal ainda não mostra, como meses ainda não enviados ao TCE-RN, para que as análises fiquem completas.',
    metodo: 'ETL: extração do arquivo (XLSX ou CSV), validação linha a linha, transformação para o esquema estrela e carga em lote, tudo ou nada.',
    termos: [
      { termo: 'Prévia', significado: 'Mostra o que será gravado e os erros de cada linha antes de gravar. Nada é salvo enquanto houver erro.' },
      { termo: 'Lote', significado: 'Conjunto de linhas de uma importação. Reimportar o mesmo arquivo não duplica nada (empenhos já existentes são ignorados).' },
      { termo: 'Desfazer', significado: 'Apaga todas as linhas do lote, sem afetar os dados do TCE-RN nem outros lotes.' },
      { termo: 'Atualizar agora', significado: 'Baixa de novo os dados do ano corrente no TCE-RN. Planilhas importadas e conferências feitas são preservadas.' },
      { termo: 'CPF', significado: 'Nunca é guardado em claro: só a forma mascarada e um código derivado, o mesmo usado nos dados do TCE-RN.' },
    ],
  },
  classificacao: {
    titulo: 'Classificação',
    serve: 'Mede quanto se pode confiar nas categorias automáticas, conferindo à mão uma amostra de empenhos.',
    metodo: 'Estatística: amostra fixa e intervalo de confiança de Wilson (95%) para a taxa de acerto.',
    termos: [
      { termo: 'Amostra fixa', significado: 'Os mesmos empenhos de fornecedores (pessoa jurídica) de 2025 em diante, sorteados de forma reprodutível. Quem conferir depois vê a mesma lista.' },
      { termo: 'Taxa de acerto', significado: 'Conferidos em que a categoria do sistema estava certa, divididos pelo total conferido.' },
      { termo: 'Intervalo de 95%', significado: 'Faixa onde deve estar a taxa de acerto real (intervalo de Wilson). Estreita conforme mais itens são conferidos.' },
      { termo: 'Erros mais comuns', significado: 'Trocas mais frequentes (categoria do sistema → categoria correta), que indicam qual regra ajustar.' },
    ],
  },
  sobre: {
    titulo: 'Sobre',
    serve: 'Apresenta o Erário: o problema que ele resolve, para quem, o que cada aba responde, como usar passo a passo, de onde vêm os dados e como o sistema foi feito (tecnologias, bibliotecas e algoritmos, com vantagens e desvantagens).',
    termos: [],
  },
  contato: {
    titulo: 'Contato',
    serve: 'Reúne os dados da equipe de desenvolvimento e o canal para dúvidas, erros e sugestões.',
    termos: [],
  },
} satisfies Record<string, Pagina>;

export type ChavePagina = keyof typeof GLOSSARIO;
