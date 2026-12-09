import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Cabecalho } from '@/components/Cabecalho';
import { NovoEstudo } from '@/components/NovoEstudo';
import { sessao } from '@/lib/auth';

export default async function NovoEstudoPage() {
  const s = await sessao();
  if (s?.perfil !== 'gestor') redirect('/apoio-a-decisao');
  return (
    <>
      <Link href="/apoio-a-decisao">Voltar aos estudos</Link>
      <Cabecalho titulo="Novo estudo" descricao="Defina o problema, os critérios de decisão e as alternativas a comparar." />
      <NovoEstudo />
    </>
  );
}
