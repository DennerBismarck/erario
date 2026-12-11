/* Carga do Portal da Transparência de Caicó:  npm run dados:caico */
import { cargaDoProcesso } from '../src/lib/carga';
import { executarCargaPortal } from '../src/lib/carga-portal';
import { prisma } from '../src/lib/db';

async function main() {
  const carga = await cargaDoProcesso(prisma);
  await executarCargaPortal(carga.id);
}

main().catch((erro) => { console.error(erro); process.exitCode = 1; }).finally(() => prisma.$disconnect());
