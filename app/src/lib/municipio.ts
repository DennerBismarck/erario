/*
 * Município analisado. Para usar o Erário em outra prefeitura do RN, troque estes dados e rode a carga de novo
 * (npm run dados:importar). Os identificadores vêm de InformacoesBasicasApi/JurisdicionadosTCE, na API do TCE-RN,
 * e o código do IBGE, de servicodados.ibge.gov.br/api/v1/localidades.
 */
export const MUNICIPIO = {
  nome: 'Caicó',
  uf: 'RN',
  codigoIbge: 2402006,
  /** Prefeitura Municipal: usada no balanço orçamentário do Painel. */
  prefeitura: 355,
  /** Prefeitura (355), Fundo Municipal de Saúde (697) e Fundo Municipal de Assistência Social (1030).
   *  Ipueira, por exemplo: codigoIbge 2404804, prefeitura 387, jurisdicionados [387, 727, 1062]. */
  jurisdicionados: [355, 697, 1030],
  orgaos: 'Prefeitura, Fundo Municipal de Saúde e Fundo de Assistência Social',
  /** Região usada no Comparativo (o script lê a lista de municípios do IBGE). */
  regiao: 'Região Geográfica Imediata de Caicó',
};

/** "Caicó/RN" */
export const LOCAL = `${MUNICIPIO.nome}/${MUNICIPIO.uf}`;
