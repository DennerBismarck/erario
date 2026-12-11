import type { Metadata } from 'next';
import { Bricolage_Grotesque, IBM_Plex_Mono, Inter } from 'next/font/google';
import Link from 'next/link';
import { Dicas } from '@/components/Graficos';
import { MarcaErario } from '@/components/MarcaErario';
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
      <body className={s ? undefined : 'pagina-publica'}>
        {s && <>
          <a className="atalho-conteudo" href="#conteudo">Ir para o conteúdo</a>
          <header className="topo">
            <div className="wrap topo-barra">
              <div className="topo-identidade">
                <Link className="topo-marca" href="/" aria-label="Erário · Painel"><MarcaErario /></Link>
                <span className="topo-municipio">{LOCAL}</span>
              </div>
              <form action={sair} className="sessao">
                <div className="sessao-usuario">
                  <strong>{s.nome}</strong>
                  <span>{NOME_PERFIL[s.perfil]}</span>
                </div>
                <button className="bt" type="submit">Sair</button>
              </form>
            </div>
            <div className="topo-navegacao"><div className="wrap"><Menu /></div></div>
          </header>
        </>}
        <main id="conteudo" className="wrap" tabIndex={-1}>{children}</main>
        <Dicas />
        <footer className="wrap">
          Projeto acadêmico · {DISCIPLINA.codigo} {DISCIPLINA.nome} · UFRN/CERES
        </footer>
      </body>
    </html>
  );
}
