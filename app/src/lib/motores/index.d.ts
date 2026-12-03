/* eslint-disable @typescript-eslint/no-explicit-any -- motores em JS puro, testados em test/ */
// Tipos mínimos dos motores em JavaScript (testados em ../sistema/test)
declare module '@/lib/motores/ahp' { const AHP: any; export default AHP; }
declare module '@/lib/motores/analise' { const ANALISE: any; export default ANALISE; }
declare module '@/lib/motores/estudos' { const ESTUDOS: any; export default ESTUDOS; }
