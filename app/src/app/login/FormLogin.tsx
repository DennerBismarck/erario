'use client';
import { useActionState } from 'react';
import { entrar } from './acoes';

export function FormLogin({ volta }: { volta: string }) {
  const [erro, acao, enviando] = useActionState(entrar, '');
  return (
    <form action={acao} className="campos">
      <input type="hidden" name="volta" value={volta} />
      <label htmlFor="email" className="peq muted" >E-mail<input id="email" name="email" type="email" autoComplete="username" required /></label>
      <label htmlFor="senha" className="peq muted" >Senha<input id="senha" name="senha" type="password" autoComplete="current-password" required /></label>
      <button className="bt pri" type="submit" disabled={enviando}>{enviando ? 'Entrando...' : 'Entrar'}</button>
      {erro && <p className="badge bad" role="alert">{erro}</p>}
    </form>
  );
}
