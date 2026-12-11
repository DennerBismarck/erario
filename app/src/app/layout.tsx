import type { Metadata } from 'next';
import { Bitter, Source_Sans_3 } from 'next/font/google';
import Link from 'next/link';
import { Dicas } from '@/components/Graficos';
import { MarcaErario } from '@/components/MarcaErario';
import { Menu } from '@/components/Menu';
import { DISCIPLINA } from '@/lib/equipe';
import { NOME_PERFIL, sessao } from '@/lib/auth';
import { sair } from './login/acoes';
import { LOCAL } from '@/lib/municipio';
import './globals.css';

const titulos = Bitter({ subsets: ['latin'], weight: ['600', '700'], variable: '--f-display' });
const corpo = Source_Sans_3({ subsets: ['latin'], weight: ['400', '600', '700'], variable: '--f-body' });

export const metadata: Metadata = {
  title: { default: 'Erário', template: '%s | Erário' },
  description: `Apoio à decisão sobre os gastos públicos de ${LOCAL} com dados abertos`,
};

export const dynamic = 'force-dynamic';

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const s = await sessao();
  return (
    <html lang="pt-BR" className={`${titulos.variable} ${corpo.variable}`}>
      <body>
        <header className="topo">
          {s && <a className="atalho-conteudo" href="#conteudo">Ir para o conteúdo</a>}
          <div className="wrap topo-barra">
            <Link className="topo-marca" href="/" aria-label="Erário, ir para o Painel"><MarcaErario legenda={`Gastos públicos de ${LOCAL}`} /></Link>
            {s && <form action={sair} className="sessao">
              <span>{s.nome}, perfil {NOME_PERFIL[s.perfil].toLowerCase()}</span>
              <button type="submit">Sair</button>
            </form>}
          </div>
          {s && <div className="wrap"><Menu /></div>}
        </header>
        <main id="conteudo" className="wrap" tabIndex={-1}>{children}</main>
        <Dicas />
        <footer className="rodape">
          <p className="wrap">
            Projeto da disciplina {DISCIPLINA.codigo} {DISCIPLINA.nome}, UFRN/CERES. Os dados são públicos e não foram auditados.
          </p>
        </footer>
      </body>
    </html>
  );
}
