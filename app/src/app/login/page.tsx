import { prisma } from '@/lib/db';
import { FormLogin } from './FormLogin';
import { LOCAL } from '@/lib/municipio';

export default async function Login({ searchParams }: { searchParams: Promise<{ volta?: string }> }) {
  const { volta } = await searchParams;
  const n = await prisma.usuario.count();
  return (
    <section className="painel" style={{ maxWidth: 420, justifySelf: 'center', width: '100%' }}>
      <div className="cab"><h2>Entrar</h2><p className="serve">O Erário organiza os gastos da Prefeitura de {LOCAL} publicados pelo TCE-RN para apoiar três decisões: onde o gasto está crescendo, o que o controle interno deve conferir primeiro e qual solução contratar.</p></div>
      {n === 0 ? <p className="indicio">Nenhum usuário cadastrado. No terminal, rode <span className="mono">npm run usuarios:criar -- email nome perfil senha</span>.</p> : <FormLogin volta={volta ?? '/'} />}
      <p className="fonte">Perfis: gestor faz tudo, inclusive importar planilhas e criar estudos; controle interno também confere alertas e a classificação; leitura só consulta. Depois de entrar, a aba Sobre explica cada parte do sistema e como usar, e a aba Contato traz os dados da equipe.</p>
    </section>
  );
}
