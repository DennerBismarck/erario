import Image from 'next/image';
import simbolo from '@/assets/marca-erario.png';

export function MarcaErario() {
  return (
    <div className="marca">
      <Image className="marca-simbolo" src={simbolo} alt="" width={80} height={80} />
      <div className="marca-texto">
        <strong>Erário</strong>
        <span>Sistema de Apoio à Decisão</span>
      </div>
    </div>
  );
}
