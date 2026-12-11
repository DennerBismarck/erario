import type { ReactNode } from 'react';

export function Cabecalho({ titulo, descricao, destaque, children }: {
  titulo: string; descricao: string; destaque?: boolean; children?: ReactNode;
}) {
  const texto = <><h2>{titulo}</h2><p className="muted">{descricao}</p></>;
  if (!destaque) return <header className="cab">{texto}</header>;

  return (
    <header className="painel cab-modulo">
      <div className="cab">{texto}</div>
      {children}
    </header>
  );
}
