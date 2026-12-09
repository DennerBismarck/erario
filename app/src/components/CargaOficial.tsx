'use client';

import { useActionState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { atualizarDadosOficiais } from '@/app/despesas/carga';

type UltimaCarga = { status: string; resumo: string | null; data: string };

export function CargaOficial({ fonte, carregado, ativa, ultima }: {
  fonte: string; carregado: boolean; ativa: boolean; ultima: UltimaCarga | null;
}) {
  const router = useRouter();
  const [resultado, enviar, pendente] = useActionState(atualizarDadosOficiais, { mensagem: '' });

  useEffect(() => {
    if (!ativa) return;
    const intervalo = setInterval(() => router.refresh(), 4000);
    return () => clearInterval(intervalo);
  }, [ativa, router]);

  useEffect(() => {
    if (resultado.mensagem) router.refresh();
  }, [resultado, router]);

  return (
    <details className="painel modulo-expansivel" open={!carregado || ativa || !!resultado.mensagem || undefined}>
      <summary>Importar dados oficiais</summary>
      <form action={enviar} className="campos">
        <p>Fonte desta base: {fonte}. A carga grava os empenhos exibidos nas telas do Erário.</p>
        <div><button className="bt pri" type="submit" disabled={pendente || ativa}>
          {pendente || ativa ? 'Importando…' : carregado ? 'Atualizar dados oficiais' : 'Importar dados oficiais'}
        </button></div>
        {resultado.mensagem && <p role="status">{resultado.mensagem}</p>}
        {ultima && <p className="fonte">
          Última carga em {ultima.data} · {ativa ? 'Em andamento' : ultima.status === 'concluida' ? 'Concluída' : 'Interrompida ou com erro'}
          {ultima.resumo && <> · {ultima.resumo}</>}
        </p>}
      </form>
    </details>
  );
}
