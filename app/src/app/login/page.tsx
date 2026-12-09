import { MarcaErario } from '@/components/MarcaErario';
import { prisma } from '@/lib/db';
import { FormLogin } from './FormLogin';
import { LOCAL } from '@/lib/municipio';

export default async function Login({ searchParams }: { searchParams: Promise<{ volta?: string }> }) {
  const { volta } = await searchParams;
  const n = await prisma.usuario.count();
  return (
    <div className="login">
      <section className="login-identidade" aria-label="Sobre o Erário">
        <MarcaErario />
        <div className="login-apresentacao">
          <p className="login-local">{LOCAL}</p>
          <p className="login-titulo">Análise dos gastos públicos</p>
          <p>Acompanhe despesas, investigue alertas e compare alternativas para orientar decisões.</p>
        </div>
      </section>
      <section className="login-acesso" aria-labelledby="titulo-login">
        <div className="cab">
          <h1 id="titulo-login">Entrar</h1>
          {n > 0 && <p className="muted">Use o e-mail e a senha da sua conta no Erário.</p>}
        </div>
        {n === 0 ? <p className="indicio">Nenhum usuário cadastrado. Solicite acesso à equipe responsável.</p> : <FormLogin volta={volta ?? '/'} />}
      </section>
    </div>
  );
}
