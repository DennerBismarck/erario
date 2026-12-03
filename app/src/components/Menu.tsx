'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const ITENS = [
  { href: '/', nome: 'Painel' },
  { href: '/despesas', nome: 'Despesas' },
  { href: '/tendencias', nome: 'Tendências' },
  { href: '/alertas', nome: 'Alertas' },
  { href: '/dispensas', nome: 'Dispensas' },
  { href: '/contratacao', nome: 'Contratação' },
  { href: '/comparativo', nome: 'Comparativo' },
  { href: '/relatorio', nome: 'Relatório' },
  { href: '/importar', nome: 'Importar', perfis: ['gestor'] },
  { href: '/classificacao', nome: 'Classificação', perfis: ['gestor', 'controle'] },
  { href: '/sobre', nome: 'Sobre' },
  { href: '/contato', nome: 'Contato' },
];

export function Menu({ alertas, perfil }: { alertas: number; perfil: string }) {
  const p = usePathname();
  return (
    <nav className="menu" aria-label="Módulos">
      {ITENS.filter((i) => !('perfis' in i) || (i.perfis as string[]).includes(perfil)).map((i) => {
        const ativo = i.href === '/' ? p === '/' : p.startsWith(i.href);
        return (
          <Link key={i.href} href={i.href} aria-current={ativo ? 'page' : undefined}>
            {i.nome}
            {i.href === '/alertas' && alertas > 0 ? <span className="contagem">{alertas}</span> : null}
          </Link>
        );
      })}
    </nav>
  );
}
