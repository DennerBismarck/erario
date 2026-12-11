'use client';
import Link, { useLinkStatus } from 'next/link';
import { usePathname } from 'next/navigation';

const ITENS = [
  { href: '/', nome: 'Painel' },
  { href: '/despesas', nome: 'Despesas' },
  { href: '/tendencias', nome: 'Tendências e Previsões' },
  { href: '/alertas', nome: 'Alertas' },
  { href: '/apoio-a-decisao', nome: 'Apoio à Decisão' },
  { href: '/sobre', nome: 'Sobre' },
];

/** Marca a aba clicada enquanto a página não chega. Um loading.tsx faria isso, mas no Next 15.5 ele trava os formulários que atualizam a tela. */
function Nome({ children }: { children: string }) {
  const { pending } = useLinkStatus();
  return <span className={pending ? 'abrindo' : undefined}>{children}</span>;
}

export function Menu() {
  const caminho = usePathname();
  return (
    <nav className="menu" aria-label="Módulos">
      {ITENS.map(({ href, nome }) => (
        <Link key={href} href={href} aria-current={caminho === href || caminho.startsWith(href + '/') ? 'page' : undefined}>
          <Nome>{nome}</Nome>
        </Link>
      ))}
    </nav>
  );
}
