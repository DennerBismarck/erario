-- AlterTable
ALTER TABLE "public"."Empenho" ADD COLUMN     "fonte" TEXT NOT NULL DEFAULT 'tce',
ADD COLUMN     "loteId" INTEGER;

-- CreateTable
CREATE TABLE "public"."LoteImportacao" (
    "id" SERIAL NOT NULL,
    "jurisdicionadoId" INTEGER NOT NULL,
    "arquivo" TEXT NOT NULL,
    "linhas" INTEGER NOT NULL,
    "total" DECIMAL(16,2) NOT NULL,
    "observacao" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LoteImportacao_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "public"."Empenho" ADD CONSTRAINT "Empenho_loteId_fkey" FOREIGN KEY ("loteId") REFERENCES "public"."LoteImportacao"("id") ON DELETE CASCADE ON UPDATE CASCADE;
