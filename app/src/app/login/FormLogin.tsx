'use client';
import { useActionState } from 'react';
import { entrar } from './acoes';

const campo = { background: 'var(--surface-2)', border: '1px solid var(--line)', borderRadius: 8, padding: '8px 10px', width: '100%' } as const;

export function FormLogin({ volta }: { volta: string }) {
  const [erro, acao, enviando] = useActionState(entrar, '');
  return (
    <form action={acao} style={{ display: 'grid', gap: 12 }}>
      <input type="hidden" name="volta" value={volta} />
      <label htmlFor="email" className="peq muted" style={{ display: 'grid', gap: 4 }}>E-mail<input id="email" name="email" type="email" autoComplete="username" required style={campo} /></label>
      <label htmlFor="senha" className="peq muted" style={{ display: 'grid', gap: 4 }}>Senha<input id="senha" name="senha" type="password" autoComplete="current-password" required style={campo} /></label>
      <button className="bt pri" type="submit" disabled={enviando}>{enviando ? 'Entrando...' : 'Entrar'}</button>
      {erro && <p className="badge bad" role="alert">{erro}</p>}
    </form>
  );
}
