import Link from 'next/link';
import { Imprimir } from '@/components/Imprimir';
import { listarAlertas } from '@/lib/alertas';
import { JANELA_PADRAO, rotJanela } from '@/lib/janela';
import { cubo, periodo, serieMensal, total } from '@/lib/consultas';
import { prisma } from '@/lib/db';
import { brlc, meses, pct, rotMes, rotMesLongo, sinal } from '@/lib/formato';
import { projetar } from '@/lib/previsao';
import { series } from '@/lib/tendencias';
import { LOCAL, MUNICIPIO } from '@/lib/municipio';
import { ComoLer, Serve } from '@/components/ComoLer';

export default async function Relatorio({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const per = await periodo();
  const todos = meses(per.inicio, per.fim);
  const sp = await searchParams;
  const mes = sp.mes && todos.includes(sp.mes) ? sp.mes : per.fim;
  const ano = Number(mes.slice(0, 4)), mm = Number(mes.slice(5));
  const mesAnt = `${ano - 1}-${mes.slice(5)}`;
  const [noMes, noMesAnt, acum, acumAnt, forn, cats, tend, { alertas }, disp] = await Promise.all([
    total({ de: mes, ate: mes }), total({ de: mesAnt, ate: mesAnt }), total({ de: `${ano}-01`, ate: mes }), total({ de: `${ano - 1}-01`, ate: `${ano - 1}-${mes.slice(5)}` }),
    total({ de: `${ano}-01`, ate: mes, g: 'fornecedores' }), cubo({ de: mes, ate: mes, g: 'fornecedores' }, 'categoria'), series('categoria'), listarAlertas({ ate: mes }),
    prisma.dispensa.aggregate({ where: { data: { gte: new Date(`${mes}-01T00:00:00Z`), lt: new Date(Date.UTC(ano, mm, 1)) } }, _count: true, _sum: { valor: true } }),
  ]);
  const listaF = meses(per.inicio, mes);
  const sF = await serieMensal({ g: 'fornecedores', ate: mes }, listaF);
  const proj = mm < 12 ? projetar(sF, 12 - mm) : { prev: [] as number[] };
  const aumentos = [...tend.series].sort((a, b) => b.atual - b.anterior - (a.atual - a.anterior)).slice(0, 5);
  const abertos = alertas.filter((a) => a.status === 'aberto').slice(0, 10);
  return (
    <>
      <style>{`@media print { .topo, footer, .nao-imprimir { display: none !important; } body, .painel, .kpi { background: #fff !important; color: #000 !important; } .painel, .kpi { break-inside: avoid; } main.wrap { padding: 0; } }`}</style>
      <div className="entre nao-imprimir">
        <form className="lin" action="/relatorio"><label htmlFor="r-mes" className="lin peq muted">Mês<select id="r-mes" name="mes" defaultValue={mes}>{todos.slice().reverse().map((m) => <option key={m} value={m}>{rotMes(m)}</option>)}</select></label><button className="bt" type="submit">Gerar</button></form>
        <Imprimir />
      </div>
      <div className="cab"><h2>Relatório de gastos de {rotMesLongo(mes)}</h2><p className="muted">{LOCAL}: {MUNICIPIO.orgaos}. Gerado em {new Date().toLocaleDateString('pt-BR')} a partir dos dados abertos do TCE-RN.</p><Serve p="relatorio" /></div>
      <div className="kpis">
        <div className="kpi"><span className="rot">Empenhado no mês</span><span className="v">{brlc(noMes.valor)}</span><span className="d muted">{noMesAnt.valor ? `${sinal(noMes.valor / noMesAnt.valor - 1)} sobre ${rotMes(mesAnt)}` : ''}</span></div>
        <div className="kpi"><span className="rot">Acumulado em {ano}</span><span className="v">{brlc(acum.valor)}</span><span className="d muted">{sinal(acum.valor / acumAnt.valor - 1)} sobre o mesmo período de {ano - 1}</span></div>
        <div className="kpi"><span className="rot">Fornecedores no ano</span><span className="v">{brlc(forn.valor)}</span><span className="d muted">{proj.prev.length ? `projeção para dezembro: ${brlc(forn.valor + proj.prev.reduce((s, v) => s + v, 0))}` : ''}</span></div>
        <div className="kpi"><span className="rot">Dispensas no mês</span><span className="v">{disp._count}</span><span className="d muted">{brlc(Number(disp._sum.valor ?? 0))}</span></div>
      </div>
      <div className="grade">
        <section className="painel"><h3>Fornecedores no mês, por categoria</h3>
          <div className="rolagem"><table><thead><tr><th>Categoria</th><th className="n">Empenhado</th><th className="n">%</th></tr></thead>
            <tbody>{cats.slice(0, 8).map((c) => <tr key={c.chave}><td>{c.rotulo}</td><td className="n">{brlc(c.valor)}</td><td className="n">{pct(c.valor / cats.reduce((s, x) => s + x.valor, 0), 0)}</td></tr>)}</tbody></table></div>
        </section>
        <section className="painel"><h3>Maiores aumentos em 12 meses</h3>
          <div className="rolagem"><table><thead><tr><th>Categoria</th><th className="n">Aumento</th><th className="n">Variação</th></tr></thead>
            <tbody>{aumentos.map((s) => <tr key={s.chave}><td>{s.rotulo}</td><td className="n">+{brlc(s.atual - s.anterior)}</td><td className="n">{sinal(s.variacao, 0)}</td></tr>)}</tbody></table></div>
        </section>
      </div>
      <section className="painel"><h3>Pontos de atenção em aberto {rotJanela(JANELA_PADRAO)} até {rotMes(mes)}</h3>
        {abertos.length === 0 ? <p className="vazio">Nenhum ponto em aberto.</p> : (
          <div className="rolagem"><table><thead><tr><th>Ponto</th><th>Categoria</th><th>Credor</th><th className="n">Impacto</th></tr></thead>
            <tbody>{abertos.map((a) => <tr key={a.chave}><td><Link href={`/alertas?a=${encodeURIComponent(a.chave)}`}>{a.titulo}</Link></td><td>{a.categoria}</td><td className="peq">{a.credor ?? ''}</td><td className="n">{brlc(a.impacto)}</td></tr>)}</tbody></table></div>
        )}
        <p className="fonte">Pontos de atenção são indícios para o controle interno conferir, não conclusões. Valores empenhados, não necessariamente pagos. Dados do SIAI não auditados.</p>
      </section>
      <ComoLer p="relatorio" />
    </>
  );
}
