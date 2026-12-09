export function ComoInterpretar({ topicos }: {
  topicos: { titulo: string; texto: string }[];
}) {
  return (
    <details className="painel interpretar">
      <summary>Como interpretar esta tela</summary>
      <dl className="resumo">
        {topicos.map(({ titulo, texto }) => (
          <div key={titulo}>
            <dt>{titulo}</dt>
            <dd>{texto}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
