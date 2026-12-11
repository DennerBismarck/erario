'use client';
import { useActionState, useState } from 'react';
import { criarEstudo } from '@/app/apoio-a-decisao/acoes';

function Itens({ tipo, titulo, rotulo }: { tipo: string; titulo: string; rotulo: string }) {
  const [quantidade, setQuantidade] = useState(2);
  return (
    <fieldset className="campos">
      <legend>{titulo}</legend>
      {Array.from({ length: quantidade }, (_, i) => (
        <label key={i}>{rotulo} {i + 1}<input name={tipo} required maxLength={60} /></label>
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
    <form action={enviar} className="campos">
      <label className="formulario">Título<input name="titulo" required maxLength={100} /></label>
      <label className="formulario">Problema a resolver<textarea name="objetivo" rows={3} required maxLength={300} /></label>
      <div className="colunas iguais">
        <Itens tipo="criterio" titulo="Critérios" rotulo="Critério" />
        <Itens tipo="alternativa" titulo="Alternativas" rotulo="Alternativa" />
      </div>
      {estado.erro && <p className="aviso erro" role="alert">{estado.erro}</p>}
      <div><button className="bt pri" type="submit" disabled={pendente}>{pendente ? 'Salvando…' : 'Salvar e comparar'}</button></div>
    </form>
  );
}
