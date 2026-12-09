import type { Metadata } from 'next';
import { Bricolage_Grotesque, IBM_Plex_Mono, Inter } from 'next/font/google';
import { Dicas } from '@/components/Graficos';
import { Menu } from '@/components/Menu';
import { DISCIPLINA } from '@/lib/equipe';
import { NOME_PERFIL, sessao } from '@/lib/auth';
import { sair } from './login/acoes';
import { LOCAL } from '@/lib/municipio';
import './globals.css';

const display = Bricolage_Grotesque({ subsets: ['latin'], weight: ['600'], variable: '--f-display' });
const corpo = Inter({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--f-body' });
const mono = IBM_Plex_Mono({ subsets: ['latin'], weight: ['400', '500'], variable: '--f-mono' });

export const metadata: Metadata = {
  title: 'Erário',
  description: `Apoio à decisão sobre os gastos públicos de ${LOCAL} com dados abertos`,
};

export const dynamic = 'force-dynamic';

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const s = await sessao();
  return (
    <html lang="pt-BR" className={`${display.variable} ${corpo.variable} ${mono.variable}`}>
      <body>
        <header className="topo">
          <div className="wrap">
            <div className="marca">
              <span className="selo-marca" aria-hidden="true">E</span>
              <div><b>Erário</b><span>Sistema de Apoio à Decisão</span></div>
            </div>
            <span className="aviso">{LOCAL} · UFRN/CERES</span>
            {s && <form action={sair} className="sessao lin peq muted"><span>{s.nome}, {NOME_PERFIL[s.perfil].toLowerCase()}</span><button className="bt" type="submit">Sair</button></form>}
            {s && <Menu />}
          </div>
        </header>
        <main className="wrap">{children}</main>
        <Dicas />
        <footer className="wrap">
          Projeto acadêmico · {DISCIPLINA.codigo} {DISCIPLINA.nome} · UFRN/CERES
        </footer>
      </body>
    </html>
  );
}
