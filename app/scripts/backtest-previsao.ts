/* Teste retroativo da projeção com os dados reais de fornecedores (resultado citado na interface). */
import { periodo, serieMensal } from '../src/lib/consultas';
import { prisma } from '../src/lib/db';
import { meses } from '../src/lib/formato';
import { backtest, projetar } from '../src/lib/previsao';

async function main() {
  const per = await periodo();
  const lista = meses(per.inicio, per.fim);
  const s = await serieMensal({ g: 'fornecedores', ate: per.fim }, lista);
  for (const [corte, rot] of [[21, 'out-dez/2025'], [18, 'jul-set/2025'], [30, 'jul-set/2026']] as const) {
    const b = backtest(s, corte, 3);
    console.log(`backtest ${rot}: previsto ${(b.totalPrevisto / 1e6).toFixed(1)} real ${(b.totalReal / 1e6).toFixed(1)} | EPAM mensal ${(b.epam * 100).toFixed(1)}% | erro do total ${((b.totalPrevisto / b.totalReal - 1) * 100).toFixed(1)}%`);
  }
  const p = projetar(s, 3);
  const real = s.slice(24).reduce((a, v) => a + v, 0);
  const soma = (v: number[]) => v.reduce((a, x) => a + x, 0);
  console.log(`2026: realizado jan-set ${(real / 1e6).toFixed(1)} | projeção out-dez ${p.prev.map((v) => (v / 1e6).toFixed(1)).join(' ')} | ano ${((real + soma(p.prev)) / 1e6).toFixed(1)} (faixa ${((real + soma(p.inf)) / 1e6).toFixed(1)} a ${((real + soma(p.sup)) / 1e6).toFixed(1)})`);
  await prisma.$disconnect();
}
main();
