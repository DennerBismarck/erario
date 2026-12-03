/* Cria ou atualiza um usuário:  npm run usuarios:criar -- email nome perfil senha  (perfil: gestor | controle | leitura) */
import { PrismaClient } from '@prisma/client';
import { hashSenha } from '../src/lib/auth';

const [email, nome, perfil, senha] = process.argv.slice(2);
if (!email || !nome || !['gestor', 'controle', 'leitura'].includes(perfil) || !senha || senha.length < 8) {
  console.error('Uso: npm run usuarios:criar -- email "Nome" gestor|controle|leitura senha (mínimo 8 caracteres)');
  process.exit(1);
}
const prisma = new PrismaClient();
prisma.usuario.upsert({ where: { email: email.toLowerCase() }, update: { nome, perfil, senhaHash: hashSenha(senha) }, create: { email: email.toLowerCase(), nome, perfil, senhaHash: hashSenha(senha) } })
  .then((u) => console.log(`usuário ${u.email} (${u.perfil}) salvo`)).finally(() => prisma.$disconnect());
