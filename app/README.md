# Erário: aplicação

Aplicação Next.js do Erário. A descrição do projeto, as funcionalidades e o passo a passo para rodar estão no
[README da raiz](../README.md); o detalhe de cada tela está no [relatório das funcionalidades](../relatorio/funcionalidades.pdf).

## Scripts

| Comando | O que faz |
|---|---|
| `npm run dev` | servidor de desenvolvimento em http://localhost:3000 |
| `npm run build` e `npm start` | versão de produção |
| `npm test` | testes automáticos (AHP, regressão, projeção, classificação, importação, login) |
| `npm run dados:caico` | carga do portal de Caicó desde 2024 até o último mês encerrado |
| `npm run dados:importar` | carga do TCE-RN: empenhos, balanço, dispensas e nomes de credores (cache em `dados/brutos/`) |
| `npm run dados:atualizar` | baixa de novo só o ano corrente (para agendar no cron) |
| `npm run dados:enriquecer` | carga com consulta pública da razão social dos CNPJs sem nome |
| `npm run dados:pagamentos` | liquidado e pago dos maiores empenhos de fornecedores |
| `npm run dados:comparativo` | municípios da mesma Região Imediata do IBGE e população |
| `npm run dados:estudos` | estudos de contratação de exemplo (fictícios) |
| `npm run usuarios:criar -- email "Nome" gestor\|controle\|leitura senha` | cria ou atualiza um usuário |
| `npm run relatorio:numeros` | gera `../relatorio/gerado/` (números e glossário) para o relatório em LaTeX |
| `node scripts/telas.cjs` e `node scripts/video.cjs` | capturas de tela do relatório e vídeo de demonstração, com o sistema rodando (uso no início de cada arquivo; precisam de `playwright-core` e Chromium) |

O `.env` (copie de `.env.example`) precisa de `DATABASE_URL` e de `ERARIO_SEGREDO` com 32 caracteres ou mais.

## Decisões sobre os dados reais

- O portal de Caicó fornece empenhos, unidades orçamentárias e movimentos de execução. A carga calcula o empenhado
  a partir da emissão, dos reforços e das anulações. Liquidado e pago são os movimentos do próprio exercício. O
  painel usa a despesa orçamentária do portal para o exercício anterior. Os arquivos brutos desse portal ficam em
  memória durante a carga. O CPF é mascarado e a base não guarda nome nem justificativa de pessoa física dessa fonte.
- O Anexo 14 não traz a natureza da despesa por empenho: a **subfunção oficial** (Portaria MOG 42/1999)
  é a dimensão de governo e a **categoria** vem de regras de palavras-chave na justificativa (`src/lib/classificacao.ts`).
- **Privacidade:** o TCE-RN publica CPF mascarado; o Erário guarda só máscara e hash, não exibe a justificativa
  de empenhos de pessoa física (pode conter dados de saúde) e nunca coloca pessoa física em alertas.
- **Alertas** só sobre fornecedores (sem folha, dívida e repasses); empenhos por estimativa ou globais
  (Lei 4.320/1964, art. 60) não contam como atípicos; fracionamento não é apontado, porque o TCE-RN
  não informa o fundamento legal de cada dispensa. Os limites de valor são frações do gasto anual com
  fornecedores (`src/lib/limites.ts`). Só viram alerta os empenhos e meses da janela escolhida (último mês, 2, 3, 4
  ou 6 meses; padrão 3, em `src/lib/janela.ts`); os modelos usam todo o histórico carregado.
- O fim do período é o último mês em que **todos** os órgãos têm dados, para mês incompleto não parecer queda.
- O balanço (Anexo 01) e o detalhamento por empenho (Anexo 14) não fecham; o painel mostra a diferença.
- A API do TCE-RN às vezes responde "Ocorreu um error" com status 200; a carga trata isso como falha e não guarda a resposta no cache.

Utilitários: `scripts/backtest-previsao.ts` (teste retroativo da projeção com os dados reais) e
`scripts/verificar-recarga.ts` (planilhas e conferências sobrevivem à recarga do TCE-RN).
