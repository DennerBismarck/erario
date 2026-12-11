/** Um "E" feito de três barras de gráfico, e o nome por extenso. */
export function MarcaErario({ legenda }: { legenda: string }) {
  return (
    <div className="marca">
      <svg viewBox="0 0 26 26" aria-hidden="true">
        <path fill="currentColor" d="M2 2h22v6H8v3h10v5H8v3h8v5H2z" />
        <path fill="#E9A93A" d="M16 19h8v5h-8z" />
      </svg>
      <strong>Erário</strong>
      <span>{legenda}</span>
    </div>
  );
}
