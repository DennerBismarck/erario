-- AlterTable
ALTER TABLE "public"."Empenho" ADD COLUMN     "pagamentoEm" TIMESTAMP(3),
ADD COLUMN     "valorLiquidado" DECIMAL(16,2),
ADD COLUMN     "valorPago" DECIMAL(16,2);

-- AlterTable
ALTER TABLE "public"."Estudo" ADD COLUMN     "campoCusto" TEXT,
ADD COLUMN     "orcamento" DOUBLE PRECISION,
ADD COLUMN     "tipo" TEXT NOT NULL DEFAULT 'solucao';

-- CreateTable
CREATE TABLE "public"."ClassificacaoConferida" (
    "chave" TEXT NOT NULL,
    "categoriaSistema" TEXT NOT NULL,
    "categoriaCorreta" TEXT NOT NULL,
    "conferidoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClassificacaoConferida_pkey" PRIMARY KEY ("chave")
);

-- CreateTable
CREATE TABLE "public"."Carga" (
    "id" SERIAL NOT NULL,
    "inicio" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fim" TIMESTAMP(3),
    "status" TEXT NOT NULL,
    "resumo" TEXT,

    CONSTRAINT "Carga_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Municipio" (
    "codigoIbge" INTEGER NOT NULL,
    "nome" TEXT NOT NULL,
    "populacao" INTEGER NOT NULL,
    "anoPop" INTEGER NOT NULL,

    CONSTRAINT "Municipio_pkey" PRIMARY KEY ("codigoIbge")
);

-- CreateTable
CREATE TABLE "public"."ComparativoMunicipal" (
    "id" SERIAL NOT NULL,
    "codigoIbge" INTEGER NOT NULL,
    "ano" INTEGER NOT NULL,
    "grupo" TEXT NOT NULL,
    "categoria" TEXT NOT NULL,
    "valor" DECIMAL(16,2) NOT NULL,

    CONSTRAINT "ComparativoMunicipal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."Usuario" (
    "id" SERIAL NOT NULL,
    "email" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "perfil" TEXT NOT NULL,
    "senhaHash" TEXT NOT NULL,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Usuario_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ComparativoMunicipal_codigoIbge_ano_grupo_categoria_key" ON "public"."ComparativoMunicipal"("codigoIbge", "ano", "grupo", "categoria");

-- CreateIndex
CREATE UNIQUE INDEX "Usuario_email_key" ON "public"."Usuario"("email");

-- AddForeignKey
ALTER TABLE "public"."ComparativoMunicipal" ADD CONSTRAINT "ComparativoMunicipal_codigoIbge_fkey" FOREIGN KEY ("codigoIbge") REFERENCES "public"."Municipio"("codigoIbge") ON DELETE CASCADE ON UPDATE CASCADE;
