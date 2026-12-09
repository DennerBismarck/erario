import { Importador } from '@/components/Importador';
import { prisma } from '@/lib/db';
import { FONTE_PORTAL, PORTAL_CAICO } from '@/lib/fontes';
import { brlc } from '@/lib/formato';
import { atualizarDados, desfazerLote } from './acoes';
import { ComoLer, Serve } from '@/components/ComoLer';

export default async function Importar() {
  const [jur, lotes, cargas, usaPortal] = await Promise.all([
    prisma.jurisdicionado.findMany({ orderBy: { id: 'asc' } }),
    prisma.loteImportacao.findMany({ orderBy: { id: 'desc' } }),
    prisma.carga.findMany({ orderBy: { id: 'desc' }, take: 5 }),
    prisma.empenho.findFirst({ where: { fonte: FONTE_PORTAL }, select: { id: true } }),
  ]);
  const nomeJur = new Map(jur.map((j) => [j.id, j.nome]));
  return (
    <>
      <div className="cab"><h2>Importar planilha</h2><p className="muted">Empenhos que a Prefeitura tem e o portal da transparência ainda não mostra</p><Serve p="importar" /></div>
      <section className="painel">
        <div className="lin"><a className="bt" href="/importar/modelo?formato=xlsx">Baixar modelo .xlsx</a><a className="bt" href="/importar/modelo?formato=csv">Baixar modelo .csv</a></div>
        <p className="peq muted">Colunas obrigatórias: data e valor. As demais (número, CNPJ ou CPF, credor, unidade, justificativa, categoria, subfunção, processo) são reconhecidas pelo nome. CPF é guardado só mascarado, e o arquivo enviado não fica salvo.</p>
        <Importador orgaos={jur.map((j) => ({ id: j.id, nome: j.nome }))} />
      </section>
      <section className="painel" aria-labelledby="h-cargas">
        <div className="entre"><h3 id="h-cargas">Dados do {usaPortal ? PORTAL_CAICO : 'TCE-RN'}</h3><form action={atualizarDados}><button className="bt" type="submit" disabled={cargas[0]?.status === 'executando'}>{cargas[0]?.status === 'executando' ? 'Atualizando...' : 'Atualizar agora'}</button></form></div>
        {cargas.length === 0 ? <p className="muted peq">Nenhuma carga registrada ainda.</p> : (
          <div className="rolagem"><table><thead><tr><th>Início</th><th>Situação</th><th>Resumo</th></tr></thead>
            <tbody>{cargas.map((c) => <tr key={c.id}><td>{c.inicio.toLocaleString('pt-BR')}</td><td><span className={`badge ${c.status === 'concluida' ? 'ok' : c.status === 'erro' ? 'bad' : 'warn'}`}>{c.status === 'concluida' ? 'Concluída' : c.status === 'erro' ? 'Erro' : 'Executando'}</span></td><td className="peq">{c.resumo}</td></tr>)}</tbody></table></div>
        )}
        <p className="fonte">{usaPortal ? 'A atualização do portal cobre o período desde 2024 até o último mês encerrado.' : 'A atualização do TCE-RN baixa de novo o ano corrente.'} Planilhas e conferências são preservadas.</p>
      </section>
      <section className="painel" aria-labelledby="h-lotes">
        <h3 id="h-lotes">Lotes importados</h3>
        {lotes.length === 0 ? <p className="vazio">Nenhuma planilha importada.</p> : (
          <div className="rolagem"><table>
            <thead><tr><th>Lote</th><th>Data</th><th>Órgão</th><th>Arquivo</th><th className="n">Linhas</th><th className="n">Total</th><th /></tr></thead>
            <tbody>{lotes.map((l) => (
              <tr key={l.id}>
                <td className="mono">{l.id}</td><td>{l.criadoEm.toLocaleDateString('pt-BR')}</td><td className="peq">{nomeJur.get(l.jurisdicionadoId)}</td>
                <td className="peq">{l.arquivo}{l.observacao && <><br /><span className="muted">{l.observacao}</span></>}</td>
                <td className="n">{l.linhas}</td><td className="n">{brlc(Number(l.total))}</td>
                <td><form action={desfazerLote}><input type="hidden" name="lote" value={l.id} /><button className="bt" type="submit">Desfazer</button></form></td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </section>
      <ComoLer p="importar" />
    </>
  );
}
