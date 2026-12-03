import type { Metadata } from 'next';
import { Bricolage_Grotesque, IBM_Plex_Mono, Inter } from 'next/font/google';
import { Dicas } from '@/components/Graficos';
import Link from 'next/link';
import { Menu } from '@/components/Menu';
import { DISCIPLINA, EQUIPE } from '@/lib/equipe';
import { contarAlertasAbertos } from '@/lib/alertas';
import { NOME_PERFIL, sessao } from '@/lib/auth';
import { sair } from './login/acoes';
import { periodo } from '@/lib/consultas';
import { rotMes } from '@/lib/formato';
import { LOCAL, MUNICIPIO } from '@/lib/municipio';
import './globals.css';

const display = Bricolage_Grotesque({ subsets: ['latin'], weight: ['600'], variable: '--f-display' });
const corpo = Inter({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--f-body' });
const mono = IBM_Plex_Mono({ subsets: ['latin'], weight: ['400', '500'], variable: '--f-mono' });

export const metadata: Metadata = {
  title: 'Erário',
  description: `Apoio à decisão sobre os gastos públicos de ${LOCAL} com dados abertos do TCE-RN`,
};

export const dynamic = 'force-dynamic';

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [alertas, p, s] = await Promise.all([contarAlertasAbertos(), periodo(), sessao()]);
  return (
    <html lang="pt-BR" className={`${display.variable} ${corpo.variable} ${mono.variable}`}>
      <body>
        <header className="topo">
          <div className="wrap">
            <div className="marca">
              <span className="selo-marca" aria-hidden="true">E</span>
              <div><b>Erário</b><span>{LOCAL}, dados de {rotMes(p.inicio)} a {rotMes(p.fim)}</span></div>
            </div>
            <span className="aviso">Análise acadêmica de dados públicos do TCE-RN, não auditados</span>
            {s && <form action={sair} className="lin peq muted"><span>{s.nome}, {NOME_PERFIL[s.perfil].toLowerCase()}</span><button className="bt" type="submit">Sair</button></form>}
            {s && <Menu alertas={alertas} perfil={s.perfil} />}
          </div>
        </header>
        <main className="wrap">{children}</main>
        <Dicas />
        <footer className="wrap">
          Protótipo acadêmico da disciplina {DISCIPLINA.codigo} {DISCIPLINA.nome} (UFRN/CERES), de {EQUIPE.map((p) => p.nome).join(' e ')}. Fonte: API de Dados Abertos do TCE-RN (SIAI). Não é um sistema oficial da Prefeitura de {MUNICIPIO.nome}. Alertas são pontos de atenção para conferência, não conclusões.
          {s && <> <Link href="/sobre">Sobre e instruções de uso</Link> · <Link href="/contato">Contato da equipe</Link></>}
        </footer>
      </body>
    </html>
  );
}
