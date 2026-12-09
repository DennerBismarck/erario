export const PORTAL_CAICO = 'Portal da Transparência de Caicó';
export const LINK_PORTAL_CAICO = 'https://transparencia.e-publica.net/epublica-portal/#/caico/portal?entidade=1540';
export const FONTE_PORTAL = 'portal';
export const FONTES_OFICIAIS = ['tce', FONTE_PORTAL];

export const FONTES_EMPENHO = {
  tce: 'TCE-RN (SIAI)',
  [FONTE_PORTAL]: PORTAL_CAICO,
  planilha: 'Planilha importada',
};

export function rotuloFonte(fonte: string) {
  return Object.hasOwn(FONTES_EMPENHO, fonte) ? FONTES_EMPENHO[fonte as keyof typeof FONTES_EMPENHO] : fonte;
}
