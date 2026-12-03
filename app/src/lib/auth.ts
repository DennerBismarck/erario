/* Autenticação simples: senha com scrypt e sessão em cookie assinado (HMAC-SHA256). */
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';

export const COOKIE = 'erario_sessao';
export type Perfil = 'gestor' | 'controle' | 'leitura';
export type Sessao = { uid: number; nome: string; perfil: Perfil; exp: number };
export const NOME_PERFIL: Record<Perfil, string> = { gestor: 'Gestor', controle: 'Controle interno', leitura: 'Leitura' };

function segredo() {
  const s = process.env.ERARIO_SEGREDO;
  if (!s || s.length < 32) throw new Error('Defina ERARIO_SEGREDO (32+ caracteres) no .env');
  return s;
}

export function hashSenha(senha: string) {
  const sal = randomBytes(16);
  return `${sal.toString('hex')}:${scryptSync(senha, sal, 64).toString('hex')}`;
}

export function conferirSenha(senha: string, hash: string) {
  const [sal, hex] = hash.split(':');
  if (!sal || !hex) return false;
  const a = scryptSync(senha, Buffer.from(sal, 'hex'), 64);
  const b = Buffer.from(hex, 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}

export function assinar(s: Sessao) {
  const corpo = Buffer.from(JSON.stringify(s)).toString('base64url');
  return `${corpo}.${createHmac('sha256', segredo()).update(corpo).digest('base64url')}`;
}

export function lerToken(token?: string | null): Sessao | null {
  if (!token) return null;
  const [corpo, sig] = token.split('.');
  if (!corpo || !sig) return null;
  const esperado = createHmac('sha256', segredo()).update(corpo).digest('base64url');
  if (sig.length !== esperado.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(esperado))) return null;
  try {
    const s = JSON.parse(Buffer.from(corpo, 'base64url').toString('utf-8')) as Sessao;
    return s.exp > Date.now() ? s : null;
  } catch {
    return null;
  }
}

export async function sessao() {
  return lerToken((await cookies()).get(COOKIE)?.value);
}

/** Usado em toda server action que grava algo. */
export async function exigirPerfil(perfis: Perfil[]) {
  const s = await sessao();
  if (!s || !perfis.includes(s.perfil)) throw new Error('Seu perfil não permite esta ação.');
  return s;
}
