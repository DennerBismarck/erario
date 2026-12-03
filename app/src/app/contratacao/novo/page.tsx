import { ComoLer, Serve } from '@/components/ComoLer';
import { NovoEstudo } from '@/components/NovoEstudo';

export default function Novo() {
  return (
    <>
      <div className="cab"><h2>Novo estudo de contratação</h2><p className="muted">Escolha da solução no estudo técnico preliminar ou priorização do plano anual, com o método AHP</p><Serve p="novo" /></div>
      <NovoEstudo />
      <ComoLer p="novo" />
    </>
  );
}
