'use client';
/* Envio de planilha em duas etapas: conferir (prévia, sem gravar) e importar (tudo ou nada). */
import { useRef, useState, useTransition } from 'react';
import { conferirArquivo, importarArquivo, type RespostaPrevia } from '@/app/importar/acoes';

const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const NOMES: Record<string, string> = { data: 'Data', valor: 'Valor', numero: 'Número', documento: 'CNPJ/CPF', credor: 'Credor', unidade: 'Unidade', justificativa: 'Justificativa', categoria: 'Categoria', subfuncao: 'Subfunção', processo: 'Processo' };

export function Importador({ orgaos }: { orgaos: { id: number; nome: string }[] }) {
  const form = useRef<HTMLFormElement>(null);
  const [previa, setPrevia] = useState<RespostaPrevia | null>(null);
  const [resultado, setResultado] = useState<{ ok: boolean; msg: string } | null>(null);
  const [ocupado, iniciar] = useTransition();
  const podeImportar = previa?.ok && previa.erros.length === 0 && previa.validas > 0;
  return (
    <form ref={form} className="filtros" onSubmit={(e) => e.preventDefault()} onChange={() => { setPrevia(null); setResultado(null); }}>
      <label htmlFor="i-orgao">Órgão<select id="i-orgao" name="orgao" defaultValue={orgaos[0]?.id}>{orgaos.map((o) => <option key={o.id} value={o.id}>{o.nome}</option>)}</select></label>
      <label htmlFor="i-arquivo">Planilha (.xlsx, .xls ou .csv, até 5 MB)<input id="i-arquivo" name="arquivo" type="file" accept=".xlsx,.xls,.csv,.txt" required /></label>
      <label htmlFor="i-obs">Observação<input id="i-obs" name="observacao" maxLength={300} placeholder="ex.: empenhos de outubro ainda não publicados" style={{ background: 'var(--surface-2)', border: '1px solid var(--line)', borderRadius: 8, padding: '6px 10px' }} /></label>
      <div className="botoes">
        <button className="bt" type="button" disabled={ocupado} onClick={() => iniciar(async () => setPrevia(await conferirArquivo(new FormData(form.current!))))}>{ocupado && !previa ? 'Conferindo...' : 'Conferir'}</button>
        <button className="bt pri" type="button" disabled={!podeImportar || ocupado} onClick={() => iniciar(async () => { const r = await importarArquivo(new FormData(form.current!)); setResultado(r); if (r.ok) { setPrevia(null); form.current!.reset(); } })}>Importar</button>
      </div>
      {resultado && <p className={`badge ${resultado.ok ? 'ok' : 'bad'}`} role="status" style={{ gridColumn: '1 / -1', justifySelf: 'start' }}>{resultado.msg}</p>}
      {previa && !previa.ok && <p className="caixa bad" role="alert" style={{ gridColumn: '1 / -1' }}>{previa.erro}</p>}
      {previa?.ok && (
        <div style={{ gridColumn: '1 / -1', display: 'grid', gap: 12 }} aria-live="polite">
          <div className="kpis">
            <div className="kpi"><span className="rot">Linhas novas</span><span className="v">{previa.validas}</span><span className="d muted">{brl(previa.total)}</span></div>
            <div className="kpi"><span className="rot">Já existem</span><span className="v">{previa.jaExistem}</span><span className="d muted">mesmo órgão, número e data</span></div>
            <div className="kpi"><span className="rot">Com erro</span><span className={`v ${previa.erros.length ? 'sobe' : ''}`}>{previa.erros.length}</span><span className="d muted">{previa.erros.length ? 'corrija para importar' : 'nenhum'}</span></div>
          </div>
          <p className="peq muted">Colunas reconhecidas: {Object.entries(previa.colunas).map(([c, n]) => `${NOMES[c] ?? c} ("${n}")`).join(', ')}.</p>
          {previa.erros.length > 0 && (
            <div className="rolagem"><table><thead><tr><th className="n">Linha</th><th>Problema</th></tr></thead>
              <tbody>{previa.erros.map((e) => <tr key={e.linha}><td className="n">{e.linha}</td><td>{e.msg}</td></tr>)}</tbody></table></div>
          )}
          {previa.amostra.length > 0 && (
            <div className="rolagem"><table><thead><tr><th className="n">Linha</th><th>Data</th><th>Número</th><th>Credor</th><th>Justificativa</th><th className="n">Valor</th></tr></thead>
              <tbody>{previa.amostra.map((a) => <tr key={a.linha}><td className="n">{a.linha}</td><td>{a.data.split('-').reverse().join('/')}</td><td className="mono">{a.numero}</td><td>{a.credor}</td><td className="peq">{a.justificativa}</td><td className="n">{brl(a.valor)}</td></tr>)}</tbody></table></div>
          )}
        </div>
      )}
    </form>
  );
}
