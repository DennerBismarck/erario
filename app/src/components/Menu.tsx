'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const ITENS = [
  { href: '/', nome: 'Painel' },
  { href: '/despesas', nome: 'Despesas' },
  { href: '/tendencias', nome: 'Tendências e Previsões' },
  { href: '/alertas', nome: 'Alertas' },
  { href: '/apoio-a-decisao', nome: 'Apoio à Decisão' },
  { href: '/sobre', nome: 'Sobre' },
];

export function Menu() {
  const caminho = usePathname();
  return (
    <nav className="menu" aria-label="Módulos">
      {ITENS.map(({ href, nome }) => (
        <Link key={href} href={href} aria-current={caminho === href || caminho.startsWith(href + '/') ? 'page' : undefined}>
          {nome}
        </Link>
      ))}
    </nav>
  );
}
