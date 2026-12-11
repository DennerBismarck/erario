import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Cabecalho } from '@/components/Cabecalho';
import { ComoInterpretar } from '@/components/ComoInterpretar';
import { NovoEstudo } from '@/components/NovoEstudo';
import { sessao } from '@/lib/auth';

export const metadata: Metadata = { title: 'Novo estudo' };

export default async function NovoEstudoPage() {
  const s = await sessao();
  if (s?.perfil !== 'gestor') redirect('/apoio-a-decisao');
  return (
    <>
      <Link className="voltar" href="/apoio-a-decisao">Voltar aos estudos</Link>
      <Cabecalho titulo="Novo estudo" descricao="Defina o problema, os critérios de decisão e as alternativas a comparar." />
      <NovoEstudo />
      <ComoInterpretar topicos={[
        { titulo: 'Critérios', texto: 'São os aspectos usados para julgar as opções, como custo e prazo. Os pesos são calculados a partir das comparações registradas depois de salvar o estudo.' },
        { titulo: 'Alternativas', texto: 'São as opções que podem resolver o problema. Cada alternativa será comparada com as demais em cada critério.' },
      ]} />
    </>
  );
}
