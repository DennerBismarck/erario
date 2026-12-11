import type { Metadata } from 'next';
import { prisma } from '@/lib/db';
import { FormLogin } from './FormLogin';
import { MUNICIPIO } from '@/lib/municipio';

export const metadata: Metadata = { title: 'Entrar' };

export default async function Login({ searchParams }: { searchParams: Promise<{ volta?: string }> }) {
  const { volta } = await searchParams;
  const n = await prisma.usuario.count();
  return (
    <div className="login">
      <section aria-labelledby="titulo-login">
        <h1 id="titulo-login">Entrar</h1>
        {n === 0 ? <p className="aviso">Nenhum usuário cadastrado. Solicite acesso à equipe responsável.</p> : <FormLogin volta={volta ?? '/'} />}
      </section>
      <section className="login-texto" aria-labelledby="sobre-login">
        <h2 id="sobre-login">Para onde vai o dinheiro de {MUNICIPIO.nome}</h2>
        <p>O Erário lê os empenhos publicados pela Prefeitura e pelos fundos municipais, mostra o que subiu e o que caiu e separa os lançamentos que pedem conferência.</p>
        <p>Quando há uma escolha difícil pela frente, ele também ajuda a comparar as opções.</p>
      </section>
    </div>
  );
}
