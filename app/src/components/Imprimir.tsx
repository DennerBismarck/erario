'use client';
export function Imprimir() {
  return <button className="bt pri nao-imprimir" type="button" onClick={() => window.print()}>Imprimir ou salvar PDF</button>;
}
