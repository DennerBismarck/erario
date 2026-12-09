'use client';
import { useActionState, useState } from 'react';
import { criarEstudo } from '@/app/apoio-a-decisao/acoes';

function Itens({ tipo, titulo }: { tipo: string; titulo: string }) {
  const [quantidade, setQuantidade] = useState(2);
  return (
    <fieldset className="campos">
      <legend>{titulo}</legend>
      {Array.from({ length: quantidade }, (_, i) => (
        <label key={i}>Nome {i + 1}<input name={tipo} required maxLength={60} /></label>
      ))}
      <div className="lin">
        <button type="button" className="bt" disabled={quantidade === 6} onClick={() => setQuantidade(quantidade + 1)}>Adicionar</button>
        <button type="button" className="bt" disabled={quantidade === 2} onClick={() => setQuantidade(quantidade - 1)}>Remover último</button>
      </div>
    </fieldset>
  );
}

export function NovoEstudo() {
  const [estado, enviar, pendente] = useActionState(criarEstudo, {});
  return (
    <form action={enviar} className="painel campos">
      <label>Título<input name="titulo" required maxLength={100} /></label>
      <label>Problema a resolver<textarea name="objetivo" rows={3} required maxLength={300} /></label>
      <div className="grade">
        <Itens tipo="criterio" titulo="Critérios" />
        <Itens tipo="alternativa" titulo="Alternativas" />
      </div>
      {estado.erro && <p className="badge bad" role="alert">{estado.erro}</p>}
      <div><button className="bt pri" type="submit" disabled={pendente}>{pendente ? 'Salvando…' : 'Salvar e comparar'}</button></div>
    </form>
  );
}
