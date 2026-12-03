/*
 * Classificação dos empenhos pela justificativa (texto livre do SIAI).
 * O Anexo 14 não traz a natureza da despesa de cada empenho, então o Erário usa
 * regras de palavras-chave, explícitas e auditáveis (classificação por regras, Semana 10).
 * A subfunção oficial continua sendo a dimensão principal; a categoria é complementar.
 */

export type Grupo = 'pessoal' | 'fornecedores' | 'divida_outros';

const PESSOAL = /FOPAG|FOLHA D[EO] PAG|FOLHA SALAR|\bINSS\b|SAL[ÁA]RIO|VENCIMENTO|\bRPPS\b|PREVID[ÊE]NCI|\bFGTS\b|CONSIGNA|APOSENTADORIA|13[ºO°]|F[ÉE]RIAS|RESCIS|OBRIGA[ÇC][ÕO]ES PATRONA|SUBS[ÍI]DIO D|GRATIFICA[ÇC]|PLANT[ÕO]ES? (M[ÉE]DIC|EXTRA)/i;
const DIVIDA_OUTROS = /DEVOLU|RESTITUI|PARCELAMENTO|PRECAT|BLOQUEIO|JUDICI|AMORTIZA|JUROS|SENTEN[ÇC]|\bPASEP\b|CONS[ÓO]RCIO|CONTRIBUI[ÇC][ÃA]O (MENSAL |ANUAL )?(AO|A|PARA|À)|REPASSE|DUOD[ÉE]CIMO|C[ÂA]MARA MUNICIPAL|SUBVEN[ÇC]|AUX[ÍI]LIO FINANCEIRO|CONV[ÊE]NIO N|TERMO DE COLABORA|TERMO DE FOMENTO|D[ÍI]VIDA|\bTRT\b|TARIFAS? BANC/i;

/** Regras de categoria, testadas em ordem (a primeira que casar vence). */
export const CATEGORIAS: [string, RegExp][] = [
  ['Transporte escolar', /TRANSPORTE ESCOLAR|TRANSPORTE DE (ALUNOS|ESTUDANTES)/i],
  ['Combustíveis', /COMBUST[ÍI]VE|GASOLINA|DIESEL|ETANOL|[ÓO]LEO LUBRIF|ABASTECIMENTO D/i],
  ['Energia elétrica', /ENERGIA EL[ÉE]TRICA|TARIFA DE (CONSUMO DE )?ENERGIA|CONSUMO DE ENERGIA|COSERN/i],
  ['Água e esgoto', /CAERN|[ÁA]GUA E ESGOTO|CONSUMO DE [ÁA]GUA|ABASTECIMENTO DE [ÁA]GUA|CARRO.PIPA|CAMINH[ÃA]O.PIPA/i],
  ['Iluminação pública', /ILUMINA[ÇC][ÃA]O P[ÚU]BLICA|POSTES?\b|LUMIN[ÁA]RIA|L[ÂA]MPADA/i],
  ['Limpeza urbana e resíduos', /LIMPEZA URBANA|RES[ÍI]DUOS|COLETA DE LIXO|ATERRO|VARRI[ÇC]|ROÇAGEM|CAPINA/i],
  ['Merenda e alimentação', /MERENDA|G[ÊE]NEROS ALIMENT|ALIMENTA[ÇC][ÃA]O ESCOLAR|REFEI[ÇC]|LANCHE|CESTAS? B[ÁA]SICA|ALIMENT[ÍI]C/i],
  ['Saúde: medicamentos e insumos', /MEDICAMENT|HOSPITALAR|ODONTOL|LABORAT|EXAMES?\b|INSUMOS|F[ÁA]RMAC|MATERIAL M[ÉE]DICO|OXIG[ÊE]NIO/i],
  ['Diárias e deslocamentos', /DI[ÁA]RIAS?\b|PASSAGE|HOSPEDAGEM|DESLOCAMENTO|^\s*VIAGEM|VIAGEM A /i],
  ['Bolsas e incentivos', /BOLSA|INCENTIVO DE QUALIDADE|INCENTIVO FINANCEIRO|AUX[ÍI]LIO.?MORADIA|AUX[ÍI]LIO.?ALIMENTA|MAIS M[ÉE]DICOS/i],
  ['Saúde: gestão hospitalar e serviços médicos', /GERENCIAMENTO.{0,80}SA[ÚU]DE|HOSPITA|CONSULTAS?|PROCEDIMENTOS? M[ÉE]DIC|M[ÉE]DIC|CL[ÍI]NIC|PLANT[ÃA]O|PLANT[ÕO]ES|ANESTESI|CIRURGI|OFTALMO|ULTRASSON|RADIOLOG|FISIOTERAP|PSIC[ÓO]LOG|PROFISSIONAIS DE SA[ÚU]DE/i],
  ['Locação de veículos e máquinas', /LOCA[ÇC][ÃA]O D[EO]S? (VE[ÍI]CUL|M[ÁA]QUINA|CAMINH|[ÔO]NIBUS|RETRO|TRATOR|AUTOM)|HORAS?.M[ÁA]QUINA/i],
  ['Locação de imóveis', /LOCA[ÇC][ÃA]O D[OE]S? IM[ÓO]VE|ALUGUEL|LOCA[ÇC][ÃA]O DE (UM |UMA )?(PR[ÉE]DIO|CASA|SALA|GALP)/i],
  ['Manutenção de veículos e máquinas', /PE[ÇC]AS|PNEU|MANUTEN[ÇC][ÃA]O.{0,40}(VE[ÍI]CUL|FROTA|M[ÁA]QUINA|RETRO|MOTONIVEL|CARREGADEIRA|TRATOR|[ÔO]NIBUS)|OFICINA|LANTERNAGEM|BATERIA/i],
  ['Obras e engenharia', /OBRAS?\b|PAVIMENTA|CONSTRU[ÇC]|REFORMA|AMPLIA[ÇC]|ENGENHARIA|DRENAGEM|CAL[ÇC]AMENTO|RECAPEAMENTO|ESGOTAMENTO|PRA[ÇC]A/i],
  ['Eventos e shows', /SHOWS?\b|EVENTO|FESTIV|CARNAVAL|S[ÃA]O JO[ÃA]O|FESTA|BANDA|ARTISTA|ATRA[ÇC][ÃA]O|PALCO|SONORIZA|ILUMINA[ÇC][ÃA]O C[ÊE]NIC/i],
  ['Tecnologia e sistemas', /SOFTWARE|SISTEMAS?\b|INTERNET|LICEN[ÇC]A DE USO|INFORM[ÁA]TICA|TECNOLOGIA DA INFORMA|COMPUTADOR|IMPRESSORA|TELEFON/i],
  ['Material de expediente e escritório', /EXPEDIENTE|PAPELARIA|MATERIAL DE ESCRIT|TONER|CARTUCHO|MATERIAL GR[ÁA]FIC|IMPRESS[ÃA]O/i],
  ['Material de limpeza e higiene', /MATERIAL DE LIMPEZA|HIGIENE|DESCART[ÁA]VE|SANEANTE/i],
  ['Veículos e máquinas (aquisição)', /AQUISI[ÇC][ÃA]O D[EO]S? (VE[ÍI]CUL|RETRO|M[ÁA]QUINA|AMBUL|CAMINH|TRATOR|[ÔO]NIBUS|VAN\b|MOTOCICL|MOTONIVEL)/i],
  ['Mobiliário e equipamentos', /MATERIAL PERMANENTE|MOBILI[ÁA]RIO|EQUIPAMENTO|AR.CONDICIONADO|ELETRODOM|MÓVEIS|MOVEIS/i],
  ['Assessoria, consultoria e contábil', /ASSESSORIA|CONSULTORIA|ADVOCAC|JUR[ÍI]DIC|CONT[ÁA]BIL|AUDITORIA/i],
  ['Publicidade e publicações', /PUBLICIDADE|PUBLICA[ÇC][ÃA]O|DI[ÁA]RIO OFICIAL|DIVULGA|RADIODIFUS|PROPAGANDA/i],
  ['Serviços de manutenção predial', /MANUTEN[ÇC][ÃA]O.{0,40}(PREDIA|PR[ÉE]DIO|ESCOLA|UNIDADE|INSTALA|EL[ÉE]TRIC|HIDR[ÁA]UL)|MANUTEN[ÇC][ÃA]O.{0,40}(COMPLEXO|ESPA[ÇC]O|GIN[ÁA]SIO|EST[ÁA]DIO|CEMIT)|MATERIAL DE CONSTRU|MATERIAIS DE CONSTRU|MATERIAL EL[ÉE]TRICO/i],
  ['Serviços postais e comunicação', /POSTA(L|IS)|CORREIOS|TELECOMUNICA/i],
  ['Material e serviços diversos', /AQUISI[ÇC][ÃA]O DE MATERIA|MATERIAL DE CONSUMO|UNIFORME|FARDAMENTO|KITS?\b|BRINQUEDO|LIVRO|DID[ÁA]TIC|ESPORTIV/i],
];

export function classificar(justificativa: string): { grupo: Grupo; categoria: string } {
  const t = justificativa || '';
  if (PESSOAL.test(t)) return { grupo: 'pessoal', categoria: 'Pessoal e encargos' };
  if (DIVIDA_OUTROS.test(t)) return { grupo: 'divida_outros', categoria: 'Dívida, devoluções e repasses' };
  for (const [nome, re] of CATEGORIAS) if (re.test(t)) return { grupo: 'fornecedores', categoria: nome };
  return { grupo: 'fornecedores', categoria: 'Outros' };
}

export const NOME_GRUPO: Record<Grupo, string> = {
  pessoal: 'Pessoal e encargos',
  fornecedores: 'Fornecedores e serviços',
  divida_outros: 'Dívida, devoluções e repasses',
};
