'use client';
import { useActionState } from 'react';
import { registrarAvaliacao } from '@/app/apoio-a-decisao/acoes';
import AHP from '@/lib/motores/ahp';
import type { Criterio } from '@/lib/estudos';

function Pares({ itens, prefixo, titulo }: { itens: string[]; prefixo: string; titulo: string }) {
  const escala = AHP.VALORES_SAATY as number[];
  return (
    <fieldset className="campos">
      <legend>{titulo}</legend>
      {(AHP.pares(itens.length) as [number, number][]).map(([i, j]) => (
        <label key={`${i}-${j}`}>
          {itens[i]} × {itens[j]}
          <select name={`${prefixo}-${i}-${j}`} defaultValue="" required>
            <option value="" disabled>Selecione a preferência</option>
            {escala.map((v) => <option key={v} value={v}>{v === 1 ? 'Mesma importância' : v > 1 ? `${itens[i]} · ${v}` : `${itens[j]} · ${Math.round(1 / v)}`}</option>)}
          </select>
        </label>
      ))}
    </fieldset>
  );
}

export function AvaliacaoEstudo({ id, criterios, alternativas }: { id: number; criterios: Criterio[]; alternativas: string[] }) {
  const [estado, enviar, pendente] = useActionState(registrarAvaliacao.bind(null, id), {});
  return (
    <form action={enviar} className="campos">
      <label>Nome do participante<input name="nome" maxLength={80} required /></label>
      <p className="muted">Escolha o item preferido e a intensidade de 2 a 9. Use o mesmo nome para atualizar uma avaliação.</p>
      <Pares itens={criterios.map((c) => c.nome)} prefixo="c" titulo="Importância dos critérios" />
      {criterios.map((c, i) => c.tipo === 'par' && <Pares key={c.nome} itens={alternativas} prefixo={`a${i}`} titulo={`Alternativas para ${c.nome}`} />)}
      {estado.erro && <p className="badge bad" role="alert">{estado.erro}</p>}
      {estado.salvo && <p className="badge ok" role="status">Avaliação salva.</p>}
      <div><button type="submit" className="bt pri" disabled={pendente}>{pendente ? 'Calculando…' : 'Salvar avaliação e calcular'}</button></div>
    </form>
  );
}
