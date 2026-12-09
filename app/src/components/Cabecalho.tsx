export function Cabecalho({ titulo, descricao }: { titulo: string; descricao: string }) {
  return <header className="cab"><h2>{titulo}</h2><p className="muted">{descricao}</p></header>;
}
