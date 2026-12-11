import type { ReactNode } from 'react';

export function Cabecalho({ titulo, descricao, children }: {
  titulo: ReactNode; descricao?: ReactNode; children?: ReactNode;
}) {
  return (
    <header className="cab">
      <div className="cab-texto">
        <h1>{titulo}</h1>
        {descricao && <p>{descricao}</p>}
      </div>
      {children}
    </header>
  );
}
