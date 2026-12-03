import { notFound } from 'next/navigation';
import { Votacao } from '@/components/Votacao';
import { prisma } from '@/lib/db';
import { ComoLer, Serve } from '@/components/ComoLer';

export default async function Votar({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const p = await prisma.participante.findUnique({ where: { token }, include: { estudo: true } });
  if (!p) notFound();
  const criterios = (p.estudo.criterios as { nome: string }[]).map((c) => c.nome);
  return (
    <>
      <div className="cab"><h2>{p.estudo.titulo}</h2><p className="muted">Votação de {p.nome}{p.estudo.ficticio ? ' (exemplo fictício)' : ''}</p><Serve p="votar" /></div>
      <Votacao token={token} criterios={criterios} inicial={(p.julgamentos as Record<string, number> | null) ?? null} estudoId={p.estudoId} />
      <ComoLer p="votar" />
    </>
  );
}
