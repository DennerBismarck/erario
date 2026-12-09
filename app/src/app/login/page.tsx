import { prisma } from '@/lib/db';
import { FormLogin } from './FormLogin';
import { LOCAL } from '@/lib/municipio';

export default async function Login({ searchParams }: { searchParams: Promise<{ volta?: string }> }) {
  const { volta } = await searchParams;
  const n = await prisma.usuario.count();
  return (
    <section className="painel" style={{ maxWidth: 420, justifySelf: 'center', width: '100%' }}>
      <div className="cab"><h2>Entrar</h2><p className="serve">O Erário organiza os gastos da Prefeitura de {LOCAL} para apoiar a análise dos gastos públicos e a comparação de alternativas.</p></div>
      {n === 0 ? <p className="indicio">Nenhum usuário cadastrado. Solicite acesso à equipe responsável.</p> : <FormLogin volta={volta ?? '/'} />}
    </section>
  );
}
