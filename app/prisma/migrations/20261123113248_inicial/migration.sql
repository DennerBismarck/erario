-- CreateTable
CREATE TABLE "public"."Jurisdicionado" (
    "id" INTEGER NOT NULL,
    "codigo" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "cnpj" TEXT,
    "municipio" TEXT NOT NULL,

    CONSTRAINT "Jurisdicionado_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."UnidadeOrcamentaria" (
    "id" SERIAL NOT NULL,
    "jurisdicionadoId" INTEGER NOT NULL,
    "codigo" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "nomeInferido" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "UnidadeOrcamentaria_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Subfuncao" (
    "codigo" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "funcao" TEXT NOT NULL,
    "funcaoNome" TEXT NOT NULL,

    CONSTRAINT "Subfuncao_pkey" PRIMARY KEY ("codigo")
);

-- CreateTable
CREATE TABLE "public"."Credor" (
    "id" SERIAL NOT NULL,
    "chave" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "documento" TEXT NOT NULL,
    "nome" TEXT,
    "nomeFonte" TEXT,

    CONSTRAINT "Credor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Empenho" (
    "id" SERIAL NOT NULL,
    "jurisdicionadoId" INTEGER NOT NULL,
    "numero" TEXT NOT NULL,
    "data" DATE NOT NULL,
    "ano" INTEGER NOT NULL,
    "mes" TEXT NOT NULL,
    "valor" DECIMAL(16,2) NOT NULL,
    "processo" TEXT,
    "justificativa" TEXT NOT NULL,
    "programatica" TEXT,
    "grupo" TEXT NOT NULL,
    "categoria" TEXT NOT NULL,
    "unidadeId" INTEGER NOT NULL,
    "subfuncaoCodigo" TEXT NOT NULL,
    "credorId" INTEGER NOT NULL,

    CONSTRAINT "Empenho_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Dotacao" (
    "id" SERIAL NOT NULL,
    "jurisdicionadoId" INTEGER NOT NULL,
    "ano" INTEGER NOT NULL,
    "bimestre" INTEGER NOT NULL,
    "grupo" TEXT NOT NULL,
    "elemento" TEXT NOT NULL,
    "dotacaoAtualizada" DECIMAL(16,2) NOT NULL,
    "empenhadoAte" DECIMAL(16,2) NOT NULL,
    "liquidadoAte" DECIMAL(16,2) NOT NULL,
    "pagoAte" DECIMAL(16,2) NOT NULL,

    CONSTRAINT "Dotacao_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Dispensa" (
    "id" SERIAL NOT NULL,
    "jurisdicionadoId" INTEGER NOT NULL,
    "processo" TEXT NOT NULL,
    "termo" TEXT NOT NULL,
    "data" DATE,
    "ano" INTEGER NOT NULL,
    "tipoObjeto" TEXT NOT NULL,
    "objeto" TEXT NOT NULL,
    "valor" DECIMAL(16,2) NOT NULL,
    "link" TEXT,
    "credorId" INTEGER,

    CONSTRAINT "Dispensa_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."AlertaConferencia" (
    "chave" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "nota" TEXT,
    "atualizado" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AlertaConferencia_pkey" PRIMARY KEY ("chave")
);

-- CreateTable
CREATE TABLE "public"."Estudo" (
    "id" SERIAL NOT NULL,
    "titulo" TEXT NOT NULL,
    "objetivo" TEXT NOT NULL,
    "contexto" TEXT NOT NULL,
    "ficticio" BOOLEAN NOT NULL DEFAULT false,
    "criterios" JSONB NOT NULL,
    "alternativas" JSONB NOT NULL,
    "avaliacao" JSONB NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Estudo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Participante" (
    "id" SERIAL NOT NULL,
    "estudoId" INTEGER NOT NULL,
    "nome" TEXT NOT NULL,
    "papel" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "julgamentos" JSONB,
    "respondidoEm" TIMESTAMP(3),

    CONSTRAINT "Participante_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "UnidadeOrcamentaria_jurisdicionadoId_codigo_key" ON "public"."UnidadeOrcamentaria"("jurisdicionadoId", "codigo");

-- CreateIndex
CREATE UNIQUE INDEX "Credor_chave_key" ON "public"."Credor"("chave");

-- CreateIndex
CREATE INDEX "Empenho_mes_idx" ON "public"."Empenho"("mes");

-- CreateIndex
CREATE INDEX "Empenho_grupo_categoria_idx" ON "public"."Empenho"("grupo", "categoria");

-- CreateIndex
CREATE UNIQUE INDEX "Empenho_jurisdicionadoId_numero_data_key" ON "public"."Empenho"("jurisdicionadoId", "numero", "data");

-- CreateIndex
CREATE INDEX "Dotacao_jurisdicionadoId_ano_bimestre_idx" ON "public"."Dotacao"("jurisdicionadoId", "ano", "bimestre");

-- CreateIndex
CREATE UNIQUE INDEX "Dispensa_jurisdicionadoId_processo_termo_ano_key" ON "public"."Dispensa"("jurisdicionadoId", "processo", "termo", "ano");

-- CreateIndex
CREATE UNIQUE INDEX "Participante_token_key" ON "public"."Participante"("token");

-- AddForeignKey
ALTER TABLE "public"."UnidadeOrcamentaria" ADD CONSTRAINT "UnidadeOrcamentaria_jurisdicionadoId_fkey" FOREIGN KEY ("jurisdicionadoId") REFERENCES "public"."Jurisdicionado"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Empenho" ADD CONSTRAINT "Empenho_jurisdicionadoId_fkey" FOREIGN KEY ("jurisdicionadoId") REFERENCES "public"."Jurisdicionado"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Empenho" ADD CONSTRAINT "Empenho_unidadeId_fkey" FOREIGN KEY ("unidadeId") REFERENCES "public"."UnidadeOrcamentaria"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Empenho" ADD CONSTRAINT "Empenho_subfuncaoCodigo_fkey" FOREIGN KEY ("subfuncaoCodigo") REFERENCES "public"."Subfuncao"("codigo") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Empenho" ADD CONSTRAINT "Empenho_credorId_fkey" FOREIGN KEY ("credorId") REFERENCES "public"."Credor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Dotacao" ADD CONSTRAINT "Dotacao_jurisdicionadoId_fkey" FOREIGN KEY ("jurisdicionadoId") REFERENCES "public"."Jurisdicionado"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Dispensa" ADD CONSTRAINT "Dispensa_jurisdicionadoId_fkey" FOREIGN KEY ("jurisdicionadoId") REFERENCES "public"."Jurisdicionado"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Dispensa" ADD CONSTRAINT "Dispensa_credorId_fkey" FOREIGN KEY ("credorId") REFERENCES "public"."Credor"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Participante" ADD CONSTRAINT "Participante_estudoId_fkey" FOREIGN KEY ("estudoId") REFERENCES "public"."Estudo"("id") ON DELETE CASCADE ON UPDATE CASCADE;
