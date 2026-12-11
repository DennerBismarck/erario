'use server';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { assinar, conferirSenha, COOKIE, type Perfil } from '@/lib/auth';
import { prisma } from '@/lib/db';

export async function entrar(_: unknown, form: FormData): Promise<string> {
  const email = String(form.get('email') ?? '').trim().toLowerCase();
  const senha = String(form.get('senha') ?? '');
  const u = await prisma.usuario.findUnique({ where: { email } });
  if (!u || !conferirSenha(senha, u.senhaHash)) return 'E-mail ou senha incorretos.';
  const horas = 12;
  (await cookies()).set(COOKIE, assinar({ uid: u.id, nome: u.nome, perfil: u.perfil as Perfil, exp: Date.now() + horas * 3600e3 }), { httpOnly: true, secure: Boolean(process.env.VERCEL), sameSite: 'lax', path: '/', maxAge: horas * 3600 });
  const volta = String(form.get('volta') ?? '/');
  redirect(volta.startsWith('/') && !volta.startsWith('//') ? volta : '/');
}

export async function sair() {
  (await cookies()).delete(COOKIE);
  redirect('/login');
}
