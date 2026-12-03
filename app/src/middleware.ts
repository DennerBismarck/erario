/* Exige sessão válida em todas as páginas, exceto login e votação por link (protegida pelo token). */
import { NextResponse, type NextRequest } from 'next/server';

const PUBLICO = [/^\/login/, /^\/votar\//, /^\/_next\//, /^\/favicon/];

const b64url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));

async function valido(token: string | undefined) {
  const segredo = process.env.ERARIO_SEGREDO;
  if (!token || !segredo) return false;
  const [corpo, sig] = token.split('.');
  if (!corpo || !sig) return false;
  const chave = await crypto.subtle.importKey('raw', new TextEncoder().encode(segredo), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify('HMAC', chave, b64url(sig), new TextEncoder().encode(corpo));
  if (!ok) return false;
  try { return JSON.parse(new TextDecoder().decode(b64url(corpo))).exp > Date.now(); } catch { return false; }
}

export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  if (PUBLICO.some((r) => r.test(pathname))) return NextResponse.next();
  if (await valido(req.cookies.get('erario_sessao')?.value)) return NextResponse.next();
  const url = req.nextUrl.clone();
  url.pathname = '/login';
  url.search = `?volta=${encodeURIComponent(pathname + search)}`;
  return NextResponse.redirect(url);
}

export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'] };
