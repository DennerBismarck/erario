'use client';
import { useActionState, useState } from 'react';
import { entrar } from './acoes';

export function FormLogin({ volta }: { volta: string }) {
  const [erro, acao, enviando] = useActionState(entrar, '');
  const [senhaVisivel, setSenhaVisivel] = useState(false);
  return (
    <form action={acao} className="campos login-formulario" aria-busy={enviando}>
      <input type="hidden" name="volta" value={volta} />
      <div className="login-campo">
        <label htmlFor="email">E-mail</label>
        <input id="email" name="email" type="email" autoComplete="username" autoCapitalize="none" spellCheck={false} required />
      </div>
      <div className="login-campo">
        <label htmlFor="senha">Senha</label>
        <div className="login-senha">
          <input id="senha" name="senha" type={senhaVisivel ? 'text' : 'password'} autoComplete="current-password" autoCapitalize="none" spellCheck={false} required />
          <button type="button" aria-label={senhaVisivel ? 'Ocultar senha' : 'Mostrar senha'} aria-controls="senha" onClick={() => setSenhaVisivel(!senhaVisivel)}>
            {senhaVisivel ? 'Ocultar' : 'Mostrar'}
          </button>
        </div>
      </div>
      {erro && <p className="login-erro" role="alert">{erro}</p>}
      <button className="bt pri" type="submit" disabled={enviando}>{enviando ? 'Entrando…' : 'Entrar'}</button>
    </form>
  );
}
