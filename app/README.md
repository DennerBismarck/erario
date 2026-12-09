# Erário · documentação técnica

A [instalação, a execução e os comandos de validação](../README.md) estão no README principal.

## Dados e análises

- **ETL**. `dados:caico` consulta a API municipal. O valor empenhado líquido combina emissões, reforços e anulações. Liquidações e pagamentos representam os movimentos do exercício. A recarga substitui apenas os registros da própria fonte. `dados:importar` e `dados:atualizar` consultam empenhos (Anexo 14), execução orçamentária (Anexo 01) e nomes de credores publicados pelo TCE-RN. `dados:enriquecer` complementa razões sociais e `dados:pagamentos` consulta liquidações e pagamentos dos maiores empenhos da base TCE-RN. As duas cargas oficiais exigem bancos separados para períodos sobrepostos.
- **Cubo de despesas**. Empenho é o fato. Órgão, unidade orçamentária, credor, subfunção, categoria, mês e fonte permitem filtrar e agregar. O detalhamento vai de órgão para unidade, de unidade para categoria e de categoria para credor. O CSV leva a classificação e a fonte de cada registro. A categoria é obtida por regras da justificativa e a subfunção vem do dado de origem. A carga municipal usa também a natureza da despesa para identificar pessoal e dívida.
- **Privacidade**. CPF é persistido mascarado ou como chave derivada. A carga municipal descarta nome e justificativa de pessoas físicas. A exportação omite justificativas de credores sem CNPJ e os detalhes dos alertas omitem empenhos de pessoas físicas.
- **Tendências e Previsões**. A regressão sobre a soma móvel anual indica a direção dos gastos. A interface classifica como crescimento ou redução quando a variação entre os dois últimos períodos anuais tem magnitude de pelo menos 5% e concorda com a inclinação da reta. A projeção trimestral é recalculada para a categoria e unidade selecionadas. Exige 24 meses de treino, ao menos 18 meses recentes com valor positivo e três meses separados para medir o erro percentual absoluto médio (EPAM). A faixa de previsão usa a dispersão da regressão ajustada pela sazonalidade. Recortes sem cobertura suficiente mostram o histórico disponível.
- **Alertas**. Duplicidades combinam credor, valor, justificativa e proximidade de datas. Atípicos usam mediana e desvio absoluto mediano, com piso de materialidade. Meses acima do esperado usam regressão e índices sazonais. A avaliação usa o histórico e os filtros limitam os alertas exibidos.
- **AHP**. Matrizes recíprocas de Saaty são normalizadas por coluna. As médias das linhas definem os vetores de prioridade. A síntese pondera as prioridades locais pelos pesos dos critérios. O limite indicativo da razão de consistência (RC) é 10%. Avaliações em grupo são agregadas pela média geométrica dos julgamentos. A análise de sensibilidade varia um peso e redistribui os demais proporcionalmente. O estudo fictício de transporte escolar está disponível desde a instalação.

## Banco de dados e migração futura

A refatoração usa as migrações existentes e preserva suas tabelas, registros e chaves. O esquema da aplicação segue organizado em fatos, dimensões, cargas, estudos, avaliações, alertas e usuários.

| Dados legados | Situação e estratégia proposta |
| --- | --- |
| `Dispensa`, `Municipio` e `ComparativoMunicipal` | A aplicação atual não consulta essas tabelas. Inventariar as linhas e exportar o histórico antes de propor arquivamento. Tratar a relação entre município e comparativo em conjunto. |
| `ClassificacaoConferida` | As correções manuais anteriores ficam disponíveis para eventual estudo acadêmico. Exportar as evidências antes de qualquer arquivamento. |
| `LoteImportacao` e `Empenho.loteId` | A interface de planilhas foi removida. Os empenhos e sua origem continuam ativos. A chave do lote usa exclusão em cascata. Preservar a proveniência dos empenhos antes de qualquer alteração na relação ou na tabela. |
| Campos antigos de `Estudo` e `Participante` | Estudos de priorização, papéis e tokens continuam armazenados. Estudos de solução preservam avaliações existentes. A carga histórica do AHP aceita o formato anterior e o novo. A remoção de campos exige conversão e teste com os dois formatos. |
| `AlertaConferencia.nota`, `Dotacao` e `Carga` | As notas anteriores permanecem no banco. `Dotacao` e `Carga` seguem ligadas à operação e à rastreabilidade do ETL. |

Uma migração futura começa por um backup com restauração verificada em uma cópia do PostgreSQL. Conferir totais por fonte e período, vínculos de lotes, consistência das matrizes e acesso aos estudos. Se houver autorização para arquivar ou retirar estruturas, preparar uma migração independente com reversão testada. A refatoração não executa essa etapa.

## Revisão dos materiais acadêmicos

A [proposta](../proposta/main.pdf), o [relatório acadêmico](../relatorio/funcionalidades.pdf), as fontes LaTeX, as capturas e o [vídeo original](../video/erario-demonstracao.webm) registram uma versão anterior. A documentação técnica vigente é este arquivo.

- **Proposta**. As seções *Os dados*, *O sistema*, *Resultados com os dados de Caicó* e *Resultados esperados e próximos passos* precisam refletir a origem atual, a cobertura observada, os seis módulos e o escopo reduzido. Métricas antigas devem permanecer associadas ao período e à versão em que foram medidas.
- **Relatório de funcionalidades**. Revisar o mapa de navegação, juntar contato a Sobre e retirar da descrição do produto as páginas de dispensas, comparativo, relatório mensal, planilhas e conferência manual. Atualizar as instruções e capturas de Painel, Despesas, Tendências e Alertas. Em AHP, trocar os passos de links de votação, ETP e plano anual pelo cadastro, pela avaliação no aplicativo e pelo ranking.
- **Conteúdo preservado**. Os textos acadêmicos detalhados permanecem nos arquivos LaTeX e nos fragmentos de `relatorio/gerado/`. Os motores e testes de regressão, anomalias, sazonalidade, classificação e AHP permanecem no aplicativo. O protótipo está disponível no histórico do Git.
