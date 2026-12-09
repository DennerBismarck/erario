# Erário

Sistema de Apoio à Decisão para explorar os gastos públicos de Caicó/RN. O Erário organiza os empenhos da Prefeitura e dos fundos municipais de Saúde e Assistência Social para apoiar gestores e equipes de controle interno.

Projeto da disciplina DCT2403 Sistemas de Apoio à Decisão do curso de Sistemas de Informação da UFRN/CERES. Desenvolvido por Denner Bismarck de Lucena França e Stênio Éric Barrêto da Costa, com orientação do Prof. Flavius Gorgônio.

## Módulos

| Módulo | O que faz | Métodos |
| --- | --- | --- |
| Painel | Resume o ano, compara períodos equivalentes e mostra a evolução mensal e as maiores categorias | Business Intelligence |
| Despesas | Filtra, agrupa, detalha e pagina os empenhos. Exporta a seleção em CSV | OLAP, esquema estrela e drill-down |
| Tendências e Previsões | Analisa o histórico de uma categoria ou unidade e estima os próximos três meses quando há dados suficientes | Regressão linear, séries temporais, sazonalidade e teste retroativo |
| Alertas | Aponta empenhos atípicos, possíveis duplicidades e meses acima do esperado | Mineração de dados e regras de conferência |
| Apoio à Decisão | Compara alternativas em grupo, calcula o ranking e simula mudanças nos pesos | AHP, consistência e análise de sensibilidade |
| Sobre | Reúne contexto acadêmico, tecnologias, fontes e contatos | — |

O acesso exige login. O perfil gestor cadastra estudos e registra avaliações. Gestor e controle interno podem marcar alertas como conferidos. O perfil leitura consulta os módulos.

## Instalação e execução

Requisitos locais: Node.js 20 ou superior, Docker com Compose e acesso à internet para as cargas oficiais. A partir da raiz de um checkout desta versão, execute:

```bash
docker compose up -d
cd app
cp .env.example .env
openssl rand -base64 32                    # copie o valor gerado para ERARIO_SEGREDO no .env
npm ci
npx prisma migrate deploy
npm run dados:caico
npm run usuarios:criar -- gestor@exemplo.local "Gestor" gestor "escolha-uma-senha-forte"
npm run dev -- --hostname 127.0.0.1
```

Abra [http://127.0.0.1:3000](http://127.0.0.1:3000). Para rodar em produção, execute `npm run build` e depois `npm start` no diretório `app`. O Compose usa PostgreSQL na porta local 5441. Configure `DATABASE_URL` no `.env` caso o banco esteja em outro endereço.

## Demonstração acadêmica

Com o banco configurado, execute `npm run dados:estudo-demo` no diretório `app` para cadastrar o estudo fictício de atendimento itinerante com duas avaliações. Abra **Apoio à Decisão → Demonstração AHP — Local para atendimento itinerante**. Na análise de sensibilidade, selecione **Custo operacional** e simule o peso de 35% para ver a mudança na liderança. É possível repetir o comando sem duplicar o estudo.

O [relatório de funcionalidades](relatorio/funcionalidades.pdf) documenta o fluxo e os métodos. O [vídeo de demonstração](video/erario-demonstracao.webm) percorre os seis módulos com legendas.

## Dados

A carga `npm run dados:caico` lê a execução da despesa publicada no Portal da Transparência de Caicó, desde 2024 até o último mês encerrado. Repita o comando para atualizar. Como gestor, também é possível iniciar ou atualizar a carga em **Despesas → Importar dados oficiais**.

A carga `npm run dados:importar` continua disponível para os dados oficiais do TCE-RN. Use `npm run dados:atualizar` para consultar novamente o exercício corrente. Use bancos separados para as duas cargas oficiais, pois elas podem conter os mesmos empenhos. Empenhos antigos de planilha permanecem consultáveis.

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

A plataforma usa Next.js, React, TypeScript, Prisma e PostgreSQL. [Documentação técnica e revisão dos materiais acadêmicos](app/README.md)
