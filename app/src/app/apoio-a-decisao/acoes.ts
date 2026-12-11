'use server';
import { randomBytes } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { exigirPerfil } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { lerJulgamentos, type Avaliacao, type Criterio } from '@/lib/estudos';

export type Resposta = { erro?: string; salvo?: boolean };

export async function criarEstudo(_: Resposta, form: FormData): Promise<Resposta> {
  await exigirPerfil(['gestor']);
  const titulo = String(form.get('titulo') ?? '').trim();
  const objetivo = String(form.get('objetivo') ?? '').trim();
  const criterios = form.getAll('criterio').map((v) => String(v).trim());
  const alternativas = form.getAll('alternativa').map((v) => String(v).trim());
  const nomesValidos = (nomes: string[]) =>
    nomes.length >= 2 && nomes.length <= 6 && nomes.every((n) => n.length > 0 && n.length <= 60) &&
    new Set(nomes.map((v) => v.toLocaleLowerCase('pt-BR'))).size === nomes.length;

  if (!titulo || titulo.length > 100 || !objetivo || objetivo.length > 300) return { erro: 'Informe um título e descreva o problema.' };
  if (!nomesValidos(criterios) || !nomesValidos(alternativas)) return { erro: 'Informe entre 2 e 6 critérios e alternativas, com nomes distintos.' };

  const estudo = await prisma.estudo.create({
    data: {
      titulo, objetivo, contexto: '',
      criterios: criterios.map((nome) => ({ nome, tipo: 'par' })),
      alternativas: alternativas.map((nome) => ({ nome })),
      avaliacao: {},
    },
  });
  revalidatePath('/apoio-a-decisao');
  redirect(`/apoio-a-decisao/${estudo.id}`);
}

export async function registrarAvaliacao(id: number, _: Resposta, form: FormData): Promise<Resposta> {
  await exigirPerfil(['gestor']);
  const nome = String(form.get('nome') ?? '').trim();
  if (!nome || nome.length > 80) return { erro: 'Informe o nome de quem fez a avaliação.' };

  try {
    await prisma.$transaction(async (tx) => {
      const estudo = await tx.estudo.findFirst({
        where: { id, tipo: 'solucao', ficticio: false },
        include: { participantes: { select: { id: true, nome: true }, orderBy: { id: 'asc' } } },
      });
      if (!estudo) throw new Error('Estudo indisponível.');
      const criterios = estudo.criterios as Criterio[];
      const alternativas = estudo.alternativas as { nome: string }[];
      const julgamentos: Avaliacao = { criterios: lerJulgamentos(form, 'c', criterios.length), alternativas: {} };
      for (const [i, criterio] of criterios.entries()) {
        if (criterio.tipo === 'par') julgamentos.alternativas[i] = lerJulgamentos(form, `a${i}`, alternativas.length);
      }
      const pessoa = estudo.participantes.find((p) => p.nome.localeCompare(nome, 'pt-BR', { sensitivity: 'base' }) === 0);
      const data = { julgamentos, respondidoEm: new Date() };
      if (pessoa) await tx.participante.update({ where: { id: pessoa.id }, data });
      else await tx.participante.create({
        data: { ...data, estudoId: id, nome, papel: '', token: randomBytes(18).toString('base64url') },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (erro) {
    if (erro instanceof Prisma.PrismaClientKnownRequestError) return { erro: 'A avaliação não pôde ser salva. Tente novamente.' };
    return { erro: erro instanceof Error ? erro.message : 'A avaliação não pôde ser salva.' };
  }

  revalidatePath(`/apoio-a-decisao/${id}`);
  revalidatePath('/apoio-a-decisao');
  return { salvo: true };
}
