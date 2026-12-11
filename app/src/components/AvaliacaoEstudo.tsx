'use client';
import { useActionState } from 'react';
import { registrarAvaliacao } from '@/app/apoio-a-decisao/acoes';
import AHP from '@/lib/motores/ahp';
import type { Criterio } from '@/lib/estudos';

function Pares({ itens, prefixo, titulo }: { itens: string[]; prefixo: string; titulo: string }) {
  const escala = AHP.VALORES_SAATY as number[];
  return (
    <fieldset className="campos pares">
      <legend>{titulo}</legend>
      {(AHP.pares(itens.length) as [number, number][]).map(([i, j]) => (
        <label key={`${i}-${j}`}>
          {itens[i]} ou {itens[j]}
          <select name={`${prefixo}-${i}-${j}`} defaultValue="" required>
            <option value="" disabled>Selecione a preferência</option>
            {escala.map((v) => <option key={v} value={v}>{v === 1 ? 'Mesma importância' : v > 1 ? `${itens[i]}, grau ${v}` : `${itens[j]}, grau ${Math.round(1 / v)}`}</option>)}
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
      <label className="formulario">Nome do participante<input name="nome" maxLength={80} required /></label>
      <p className="prosa">Em cada par, escolha o item preferido e o grau da preferência, de 2 (leve) a 9 (extrema). Para corrigir uma avaliação, repita o mesmo nome.</p>
      <Pares itens={criterios.map((c) => c.nome)} prefixo="c" titulo="Importância dos critérios" />
      {criterios.map((c, i) => c.tipo === 'par' && <Pares key={c.nome} itens={alternativas} prefixo={`a${i}`} titulo={`Alternativas para ${c.nome}`} />)}
      {estado.erro && <p className="aviso erro" role="alert">{estado.erro}</p>}
      {estado.salvo && <p className="aviso ok" role="status">Avaliação salva.</p>}
      <div><button type="submit" className="bt pri" disabled={pendente}>{pendente ? 'Calculando…' : 'Salvar avaliação e calcular'}</button></div>
    </form>
  );
}
