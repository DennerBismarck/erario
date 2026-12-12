# Erário

Sistema de Apoio à Decisão para explorar os gastos públicos de um município. O Erário organiza os empenhos da Prefeitura e dos fundos municipais de Saúde e Assistência Social para apoiar gestores e equipes de controle interno. Os dados de exemplo são de Caicó/RN.

Projeto da disciplina DCT2403 Sistemas de Apoio à Decisão do curso de Sistemas de Informação da UFRN/CERES. Desenvolvido por Denner Bismarck de Lucena França e Stênio Éric Barrêto da Costa, com orientação do Prof. Flavius Gorgônio.

## Acesse o Erário

O sistema está publicado em [erario-one.vercel.app](https://erario-one.vercel.app). Para avaliar, entre com a conta de demonstração do perfil gestor, que usa todos os módulos.

- E-mail: `gestor@erario.local`
- Senha: `erario-demo-2026`

## Telas do projeto

[![Painel de Caicó com indicadores de gastos, comparação mensal com o ano anterior, previsão e distribuição por categoria](docs/imagens/painel.webp)](docs/imagens/painel.webp)

| Despesas | Apoio à Decisão |
| --- | --- |
| [![Filtros de despesas, total empenhado e gráficos por grupo e por mês](docs/imagens/despesas.webp)](docs/imagens/despesas.webp) | [![Ranking AHP e pesos dos critérios do estudo de atendimento itinerante](docs/imagens/apoio-a-decisao.webp)](docs/imagens/apoio-a-decisao.webp) |

<details>
<summary>Ver mais telas</summary>

| Tendências e Previsões | Alertas |
| --- | --- |
| [![Série histórica dos gastos e tabela com a estimativa e a faixa de previsão para cada mês](docs/imagens/tendencias.webp)](docs/imagens/tendencias.webp) | [![Lista de alertas e motivo, impacto estimado e empenhos relacionados à ocorrência selecionada](docs/imagens/alertas.webp)](docs/imagens/alertas.webp) |

| Sobre | Login |
| --- | --- |
| [![Apresentação do Erário e guia de uso dos módulos](docs/imagens/sobre.webp)](docs/imagens/sobre.webp) | [![Tela de login com o formulário e a conta de demonstração para avaliação](docs/imagens/login.webp)](docs/imagens/login.webp) |

</details>

## Módulos

| Módulo | O que faz | Métodos |
| --- | --- | --- |
| Painel | Filtra por ano, trimestre ou mês. A evolução mensal compara os meses equivalentes do ano anterior e mostra até três meses previstos quando o recorte termina no último mês da base e há histórico suficiente | Business Intelligence e visão resumida da previsão |
| Despesas | Filtra, agrupa e detalha os empenhos. Mostra 30 registros por página e exporta o recorte em CSV | OLAP, esquema estrela e drill-down |
| Tendências e Previsões | Analisa o histórico por categoria ou unidade e detalha a estimativa, a faixa de previsão e o erro do teste retroativo | Regressão linear, séries temporais e sazonalidade |
| Alertas | Aponta empenhos atípicos, possíveis duplicidades e meses acima do esperado | Mineração de dados e regras de conferência |
| Apoio à Decisão | Compara alternativas em grupo, calcula o ranking e simula mudanças nos pesos | AHP, consistência e análise de sensibilidade |
| Sobre | Apresenta a ferramenta e reúne o guia de uso, os métodos, as fontes e os contatos da equipe | — |

O acesso exige login. O perfil gestor atualiza os dados oficiais, cadastra estudos e registra avaliações. Gestor e controle interno podem marcar alertas como conferidos. O perfil leitura consulta os módulos. A interface se adapta a celular e desktop, com temas claro e escuro.

## Instalação e execução

Use Node.js 20 ou superior, PostgreSQL e conexão à internet para as cargas oficiais. No Linux, o Docker Compose da raiz prepara um PostgreSQL local na porta `5441`.

```bash
docker compose up -d
cd app
[ -f .env ] || cp .env.example .env
openssl rand -base64 32
```

Copie o valor gerado para `ERARIO_SEGREDO` no arquivo `app/.env`. Se já tiver um PostgreSQL, configure `DATABASE_URL` nesse arquivo e use o banco existente. No Docker Desktop para macOS ou Windows, para publicar a porta pelo Compose, retire `network_mode: host` e `command` do serviço `db` e defina `ports: ["127.0.0.1:5441:5432"]`.

Continue no diretório `app` e substitua a senha do exemplo ao cadastrar o gestor.

```bash
npm ci
npx prisma migrate deploy
npm run dados:caico
npm run usuarios:criar -- gestor@exemplo.local "Gestor" gestor "escolha-uma-senha-forte"
npm run dev -- --hostname 127.0.0.1
```

Abra o Erário e entre com o e-mail e a senha que acabou de cadastrar. [Aplicação local](http://127.0.0.1:3000)

## Hospedagem

O Erário precisa de um servidor Node.js e de um PostgreSQL. Uma opção gratuita é a Vercel com um banco Neon:

1. Crie o banco na mesma região das funções e aplique as migrações com `npx prisma migrate deploy`, usando o endereço direto (sem *pooler*).
2. Carregue os dados com `npm run dados:caico` e crie os usuários com `npm run usuarios:criar`.
3. Crie o projeto na Vercel com `app` como diretório raiz.
4. Defina `DATABASE_URL` (endereço com *pooler*) e `ERARIO_SEGREDO` nas variáveis de ambiente. Para mostrar uma conta de demonstração na tela de login, defina também `ERARIO_DEMO_EMAIL` e `ERARIO_DEMO_SENHA`.

O botão **Atualizar dados oficiais** funciona na hospedagem quando a base vem do Portal da Transparência. A carga do TCE-RN grava arquivos em disco e deve ser executada em um computador. [Implementação da atualização](app/src/app/despesas/carga.ts)

O GitHub Pages hospeda arquivos estáticos. Ele serve para publicar uma página de apresentação ou os materiais acadêmicos. O login, as consultas ao banco, as avaliações e a atualização da base dependem do servidor do Erário. [Documentação do GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site)

## Demonstração acadêmica

Com o banco configurado, execute `npm run dados:estudo-demo` no diretório `app` para cadastrar o estudo fictício de atendimento itinerante com duas avaliações. Abra **Apoio à Decisão → Demonstração AHP — Local para atendimento itinerante**. Na análise de sensibilidade, selecione **Custo operacional** e simule o peso de 35% para ver a mudança na liderança. É possível repetir o comando sem duplicar o estudo.

O relatório e o vídeo documentam o fluxo dos seis módulos e mostram o estudo de demonstração. O vídeo foi gravado antes da revisão visual de dezembro de 2026, por isso mostra as mesmas telas com outra aparência. [Relatório de funcionalidades](relatorio/funcionalidades.pdf) · [Vídeo de demonstração](video/erario-demonstracao.webm)

## Dados

A carga `npm run dados:caico` lê a execução da despesa publicada no Portal da Transparência de Caicó, desde 2024 até o último mês encerrado. Como gestor, você pode iniciar a atualização pelo botão **Atualizar dados oficiais**, em **Despesas → Importar dados oficiais**. A seção mostra o status da carga, e o Painel informa a última atualização e a cobertura da base.

A carga `npm run dados:importar` continua disponível para os dados oficiais do TCE-RN. Use `npm run dados:atualizar` para consultar novamente o exercício corrente. Use bancos separados para as duas cargas oficiais, pois elas podem conter os mesmos empenhos. Para usar outro município do RN, troque os dados de `app/src/lib/municipio.ts` e execute `npm run dados:importar` em um banco novo. A carga `dados:caico` só funciona com Caicó. Empenhos antigos de planilha permanecem consultáveis.

Os dados públicos são não auditados. A cobertura depende do que os órgãos publicam. Os alertas servem para orientar uma conferência. Consulte as fontes oficiais nos links a seguir. [Portal da Transparência de Caicó](https://transparencia.e-publica.net/epublica-portal/#/caico/portal?entidade=1540) · [Dados Abertos do TCE-RN](https://apidadosabertos.tce.rn.gov.br/)

## Código e validação

- `app/src/app/` contém as rotas e ações dos módulos. `app/src/components/` reúne formulários, gráficos e navegação.
- `app/src/lib/` concentra as consultas OLAP, autenticação, classificação, alertas e previsão. `app/src/lib/motores/` contém os motores de análise e AHP.
- `app/prisma/` mantém o esquema dimensional e as migrações. `app/scripts/` contém as cargas oficiais e o cadastro local de usuários.
- `app/test/` reúne testes de regressão, previsão, classificação, privacidade, autenticação e AHP.

Comandos em `app`

```bash
npm run lint
npx tsc --noEmit
npm test
npm run build
```

A plataforma usa Next.js, React, TypeScript, Prisma e PostgreSQL. [Documentação técnica](app/README.md)
