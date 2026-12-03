# Erário: apoio à decisão sobre os gastos públicos de Caicó/RN

O Erário é um Sistema de Apoio à Decisão (SAD) que organiza os gastos da **Prefeitura de Caicó/RN**
com os dados abertos do **Tribunal de Contas do Estado do Rio Grande do Norte (TCE-RN)**. Ele carrega
os empenhos da Prefeitura, do Fundo Municipal de Saúde e do Fundo de Assistência Social desde janeiro
de 2024 e apoia três decisões:

- **onde agir**: em que tipo de despesa, secretaria ou fornecedor o gasto está crescendo;
- **o que conferir primeiro**: quais empenhos e meses fogem do padrão;
- **como contratar**: qual solução escolher para uma necessidade e quais demandas do plano anual cabem no orçamento.

Projeto final da disciplina **DCT2403 Sistemas de Apoio à Decisão** (UFRN/CERES, Prof. Flavius Gorgônio),
de **Denner Bismarck de Lucena França** e **Stênio Éric Barrêto da Costa**.

> Análise acadêmica de dados públicos, não auditados. Não é um sistema oficial da Prefeitura de Caicó.
> Alertas são pontos de atenção para conferência, não conclusões.

![Painel do Erário com os dados de Caicó](relatorio/figuras/painel.png)

## Documentos

| Documento | Conteúdo |
|---|---|
| [Relatório das funcionalidades](relatorio/funcionalidades.pdf) | Cada tela em detalhe: para que serve, como usar, método, o que cada indicador quer dizer, resultados e limites |
| [Proposta](proposta/main.pdf) | Problema, dados, modelos de decisão, sistema, resultados e potencial comercial |
| [Vídeo de demonstração](video/erario-demonstracao.webm) | Passeio pelas funcionalidades, com legendas |

## Funcionalidades

Cada página do sistema diz, abaixo do título, para que serve, e termina com o bloco **"Como ler esta página"**,
que explica o método e cada indicador. Os textos estão em [`app/src/lib/glossario.ts`](app/src/lib/glossario.ts)
e são os mesmos do relatório.

| Página | Pergunta que responde | Método da disciplina |
|---|---|---|
| Painel | Como está o gasto do ano e quanto deve fechar em dezembro? | BI, séries temporais (projeção com índices sazonais) |
| Despesas | Quanto se gastou, com o quê, com quem e quando? | OLAP sobre esquema estrela (filtros e drill-down), exportação CSV |
| Tendências | Onde o gasto cresce de forma persistente? | Regressão linear sobre a soma móvel de 12 meses |
| Alertas | O que o controle interno deve conferir primeiro? | Mineração de dados (escore z modificado), séries temporais, regra de duplicidade |
| Dispensas | Quanto se contratou sem licitação e com quem? | BI sobre os termos de dispensa (Anexo 38) |
| Comparativo | Caicó gasta mais ou menos por habitante que a região? | Indicador normalizado e mediana regional (TCE-RN + IBGE) |
| Relatório | O que levar para a reunião do mês? | Consolidação para imprimir ou salvar em PDF |
| Contratação | Qual solução contratar? O que cabe no orçamento? | AHP com votação em grupo, consistência, sensibilidade e justificativa para o ETP |
| Importar | Como incluir o que o portal ainda não mostra? | ETL de planilhas XLSX/CSV com prévia, tudo ou nada e desfazer |
| Classificação | Dá para confiar nas categorias automáticas? | Amostra fixa e intervalo de confiança de Wilson |
| Sobre | O que é o Erário e como usar? | Apresentação, o que cada aba responde, passo a passo e origem dos dados |
| Contato | Como falar com a equipe? | Dados da equipe de desenvolvimento e canal para dúvidas e erros |

O acesso é por login com três perfis: **gestor** (tudo), **controle interno** (também confere alertas e classificação)
e **leitura** (só consulta). A votação dos estudos de contratação funciona por link individual, sem login.

## Como rodar

Requisitos: Node.js 20 ou superior, Docker e acesso à internet (para baixar os dados do TCE-RN e do IBGE).

```bash
git clone https://github.com/DennerBismarck/erario.git
cd erario
docker compose up -d                       # PostgreSQL 16 em 127.0.0.1:5441

cd app
cp .env.example .env                       # e troque ERARIO_SEGREDO: openssl rand -base64 32
npm install
npx prisma migrate deploy
npm run dados:importar                     # baixa e carrega os dados do TCE-RN (alguns minutos)
npm run dados:enriquecer                   # opcional: razão social dos CNPJs sem nome
npm run dados:pagamentos                   # opcional: liquidado e pago dos maiores empenhos
npm run dados:comparativo                  # municípios da região e população do IBGE
npm run dados:estudos                      # estudos de contratação de exemplo (fictícios)
npm run usuarios:criar -- gestor@exemplo.gov.br "Seu Nome" gestor uma-senha-forte
npm run dev                                # http://localhost:3000
```

Os dados baixados ficam em `app/dados/brutos/` (fora do Git), para não consultar a API de novo a cada carga.
`npm run dados:atualizar` baixa de novo só o ano corrente e pode ser agendado no cron.

Testes: `npm test` (AHP com o exemplo dos slides, regressão, projeção, classificação com textos reais,
importação de planilhas e login).

## Usar em outro município

Os identificadores do município ficam em [`app/src/lib/municipio.ts`](app/src/lib/municipio.ts): nome, código do IBGE
e os órgãos no TCE-RN (lista em `InformacoesBasicasApi/JurisdicionadosTCE`). Troque esses valores, limpe o banco
(`npx prisma migrate reset`) e rode a carga. Para Ipueira, por exemplo: `codigoIbge: 2404804`, `prefeitura: 387`
e `jurisdicionados: [387, 727, 1062]`.
Os limites dos alertas são proporcionais ao gasto anual com fornecedores ([`app/src/lib/limites.ts`](app/src/lib/limites.ts)),
então servem para municípios de qualquer porte.

## Estrutura

```
app/                  sistema (Next.js 15, React 19, Prisma, PostgreSQL)
  src/app/            páginas: painel, despesas, tendências, alertas, dispensas, comparativo,
                      relatório, contratação, votar, importar, classificação, login
  src/lib/            consultas (cubo), alertas, tendências, previsão, classificação, importação,
                      autenticação, glossário, configuração do município
  src/lib/motores/    motores testados: ahp.js (AHP), analise.js (regressão, séries, anomalias), estudos.js
  scripts/            cargas (TCE-RN, IBGE, pagamentos), estudos de exemplo, usuários, números do relatório
  test/               testes automáticos
proposta/             proposta do projeto (LaTeX, modelo SBC)
relatorio/            relatório das funcionalidades (LaTeX); gerado/ vem dos scripts, figuras/ são telas do sistema
sistema/              primeiro protótipo, só com dados fictícios (HTML e JavaScript puro)
video/                vídeo de demonstração
docker-compose.yml    banco PostgreSQL
```

## Privacidade

- O TCE-RN publica o CPF mascarado; o Erário guarda só a máscara e um hash, e CPF vindo de planilha passa pela mesma máscara.
- A justificativa de empenhos para pessoas físicas não é exibida nem exportada, porque pode conter dados de saúde.
- Pessoas físicas não entram nos alertas.
- O repositório não contém o banco de dados nem a cópia dos dados do TCE-RN, só o código que os baixa da fonte oficial.

## Fontes

- API de Dados Abertos do TCE-RN: <https://apidadosabertos.tce.rn.gov.br>
- IBGE, API de localidades e estimativas de população: <https://servicodados.ibge.gov.br/api/docs>
- Lei 14.133/2021 (licitações e contratos) e Lei 4.320/1964 (normas de direito financeiro)
