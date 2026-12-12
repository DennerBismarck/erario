'use client';
import { useActionState, useRef, useState } from 'react';
import { entrar } from './acoes';

export type AcessoDemo = { email: string; senha: string };

export function FormLogin({ volta, demo }: { volta: string; demo?: AcessoDemo }) {
  const [erro, acao, enviando] = useActionState(entrar, '');
  const [senhaVisivel, setSenhaVisivel] = useState(false);
  const email = useRef<HTMLInputElement>(null);
  const senha = useRef<HTMLInputElement>(null);
  const entrarBotao = useRef<HTMLButtonElement>(null);
  const preencher = () => {
    if (!demo || !email.current || !senha.current) return;
    email.current.value = demo.email;
    senha.current.value = demo.senha;
    entrarBotao.current?.focus();
  };
  return (
    <>
    <form action={acao} className="campos" aria-busy={enviando}>
      <input type="hidden" name="volta" value={volta} />
      <div className="login-campo">
        <label htmlFor="email">E-mail</label>
        <input ref={email} id="email" name="email" type="email" autoComplete="username" autoCapitalize="none" spellCheck={false} required />
      </div>
      <div className="login-campo">
        <label htmlFor="senha">Senha</label>
        <div className="login-senha">
          <input ref={senha} id="senha" name="senha" type={senhaVisivel ? 'text' : 'password'} autoComplete="current-password" autoCapitalize="none" spellCheck={false} required />
          <button type="button" aria-label={senhaVisivel ? 'Ocultar senha' : 'Mostrar senha'} aria-controls="senha" onClick={() => setSenhaVisivel(!senhaVisivel)}>
            {senhaVisivel ? 'Ocultar' : 'Mostrar'}
          </button>
        </div>
      </div>
      {erro && <p className="aviso erro" role="alert">{erro}</p>}
      <button ref={entrarBotao} className="bt pri" type="submit" disabled={enviando}>{enviando ? 'Entrando…' : 'Entrar'}</button>
    </form>
    {demo && (
      <section className="login-demo" aria-labelledby="titulo-demo">
        <h2 id="titulo-demo">Acesso para avaliação</h2>
        <p>Entre como gestor para usar todos os módulos.</p>
        <dl>
          <div><dt>E-mail</dt><dd>{demo.email}</dd></div>
          <div><dt>Senha</dt><dd>{demo.senha}</dd></div>
        </dl>
        <button type="button" className="bt" onClick={preencher}>Preencher o formulário</button>
      </section>
    )}
    </>
  );
}
