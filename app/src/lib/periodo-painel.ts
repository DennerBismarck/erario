import { meses, rotMesLongo } from './formato';
import { analisarSerie, mesesFuturos } from './tendencias';

type Intervalo = { de: string; ate: string };
type Recorte = Intervalo & { id: string; nome: string };
type Cobertura = { inicio: string; fim: string };

const mesDoAnoAnterior = (mes: string) => `${Number(mes.slice(0, 4)) - 1}-${mes.slice(5)}`;

export function selecionarPeriodo(cobertura: Cobertura, solicitado?: string | string[]) {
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
  return {
    anos,
    selecionado,
    comparacao: { de: mesDoAnoAnterior(selecionado.de), ate: mesDoAnoAnterior(selecionado.ate) },
  };
}

export function evolucaoDoPeriodo(cobertura: Cobertura, atual: Intervalo, porMes: ReadonlyMap<string, number>) {
  const mesesRealizados = meses(atual.de, atual.ate);
  const realizados = mesesRealizados.map((mes) => porMes.get(mes) ?? 0);
  // Só estende o gráfico além do último mês observado para evitar prever meses já conhecidos.
  const estimativas = atual.ate === cobertura.fim
    ? analisarSerie(meses(cobertura.inicio, cobertura.fim).map((mes) => porMes.get(mes) ?? 0)).previsao?.prev ?? []
    : [];
  const futuros = mesesFuturos(atual.ate, estimativas.length);
  const mesesExibidos = [...mesesRealizados, ...futuros];

  return {
    mesesExibidos,
    realizados: [...realizados, ...futuros.map(() => null)],
    anteriores: mesesExibidos.map((mes) => porMes.get(mesDoAnoAnterior(mes)) ?? null),
    previsao: estimativas.length ? {
      valores: [...mesesRealizados.map(() => null), ...estimativas],
      ancora: { indice: realizados.length - 1, valor: realizados[realizados.length - 1] },
    } : null,
  };
}
