import ANALISE from '@/lib/motores/analise';
import { backtest, projetar } from './previsao';

const HORIZONTE = 3;
const MINIMO_TREINO = 24;

export function analisarSerie(serie: number[]) {
  if (serie.length < MINIMO_TREINO || !serie.some((v) => v > 0)) {
    return { tendencia: null, previsao: null };
  }

  const tendencia = ANALISE.tendencia(serie) as {
    anterior: number; atual: number; variacao: number; reg: { b1: number; r2: number };
  };
  const corte = serie.length - HORIZONTE;
  const treino = serie.slice(0, corte);
  const teste = serie.slice(corte);
  const temHistorico = treino.length >= MINIMO_TREINO &&
    treino.slice(-MINIMO_TREINO).filter((v) => v > 0).length >= 18 &&
    teste.every((v) => v > 0) &&
    serie.every((v) => Number.isFinite(v) && v >= 0);

  if (!temHistorico) return { tendencia, previsao: null };

  const projecao = projetar(serie, HORIZONTE);
  const { epam } = backtest(serie, corte, HORIZONTE);
  return { tendencia, previsao: { ...projecao, epam } };
}

export function mesesFuturos(ultimo: string, horizonte: number): string[] {
  const [ano, mes] = ultimo.split('-').map(Number);
  return Array.from({ length: horizonte }, (_, i) =>
    new Date(Date.UTC(ano, mes + i, 1)).toISOString().slice(0, 7));
}
