import { meses, rotMesLongo } from './formato';

type Recorte = { id: string; nome: string; de: string; ate: string };

export function selecionarPeriodo(cobertura: { inicio: string; fim: string }, solicitado?: string | string[]) {
  const anoInicial = Number(cobertura.inicio.slice(0, 4));
  const anoFinal = Number(cobertura.fim.slice(0, 4));
  const anos = [];
  for (let ano = anoFinal; ano >= anoInicial; ano--) {
    const inicio = ano === anoInicial ? cobertura.inicio : `${ano}-01`;
    const fim = ano === anoFinal ? cobertura.fim : `${ano}-12`;
    const recortes: Recorte[] = [{ id: String(ano), nome: `Ano de ${ano}`, de: inicio, ate: fim }];

    for (let trimestre = 1; trimestre <= 4; trimestre++) {
      const primeiro = `${ano}-${String(trimestre * 3 - 2).padStart(2, '0')}`;
      const ultimo = `${ano}-${String(trimestre * 3).padStart(2, '0')}`;
      if (primeiro <= fim && ultimo >= inicio) {
        recortes.push({
          id: `${ano}-T${trimestre}`,
          nome: `${trimestre}º trimestre de ${ano}`,
          de: primeiro < inicio ? inicio : primeiro,
          ate: ultimo > fim ? fim : ultimo,
        });
      }
    }

    for (const mes of meses(inicio, fim)) {
      recortes.push({ id: mes, nome: rotMesLongo(mes), de: mes, ate: mes });
    }
    anos.push({ ano, recortes });
  }
  const selecionado = anos.flatMap(({ recortes }) => recortes).find(({ id }) => id === solicitado) ?? anos[0].recortes[0];
  const anoAnterior = (mes: string) => `${Number(mes.slice(0, 4)) - 1}-${mes.slice(5)}`;
  return {
    anos,
    selecionado,
    comparacao: { de: anoAnterior(selecionado.de), ate: anoAnterior(selecionado.ate) },
  };
}
