import Link from 'next/link';
import { Cabecalho } from '@/components/Cabecalho';
import { DISCIPLINA, EQUIPE, REPOSITORIO } from '@/lib/equipe';
import { LINK_PORTAL_CAICO, PORTAL_CAICO } from '@/lib/fontes';
import { LOCAL } from '@/lib/municipio';

const MODULOS = [
  { nome: 'Painel', href: '/', descricao: 'Resume o gasto do ano e compara com o período equivalente.' },
  { nome: 'Despesas', href: '/despesas', descricao: 'Permite filtrar, agrupar, detalhar e exportar empenhos.' },
  { nome: 'Tendências e Previsões', href: '/tendencias', descricao: 'Mostra a direção dos gastos e estima os próximos meses quando há histórico suficiente.' },
  { nome: 'Alertas', href: '/alertas', descricao: 'Sinaliza gastos atípicos para conferência.' },
  { nome: 'Apoio à Decisão', href: '/apoio-a-decisao', descricao: 'Compara alternativas por critérios e mostra o efeito de mudar seus pesos.' },
];

export default function Sobre() {
  return (
    <>
      <Cabecalho titulo="Sobre o Erário" descricao="Projeto acadêmico de apoio à análise dos gastos públicos de Caicó/RN." />
      <section className="painel">
        <p>O Erário organiza registros de despesa para que gestores e equipes de controle interno encontrem onde o gasto cresceu, o que merece conferência e quais alternativas atendem melhor aos critérios de uma decisão.</p>
        <p className="muted">Desenvolvido na disciplina {DISCIPLINA.codigo} {DISCIPLINA.nome} do curso de Sistemas de Informação da UFRN.</p>
      </section>
      <div className="grade">
        <section className="painel">
          <h3>Funcionalidades</h3>
          <dl className="resumo">
            {MODULOS.map((m) => <div key={m.href}><dt><Link href={m.href}>{m.nome}</Link></dt><dd>{m.descricao}</dd></div>)}
          </dl>
        </section>
        <section className="painel">
          <h3>Métodos utilizados</h3>
          <dl className="resumo">
            <div><dt>BI, Data Warehouse, ETL e OLAP</dt><dd>A carga transforma dados oficiais em um esquema dimensional para consulta e detalhamento.</dd></div>
            <div><dt>Mineração de dados</dt><dd>Regras e medidas estatísticas selecionam despesas para conferência.</dd></div>
            <div><dt>Regressão linear e séries temporais</dt><dd>O histórico e a sazonalidade ajudam a explicar a tendência e estimar faixas de gasto futuro.</dd></div>
            <div><dt>AHP e análise de sensibilidade</dt><dd>Comparações par a par geram pesos e um ranking cujo comportamento pode ser simulado.</dd></div>
          </dl>
        </section>
        <section className="painel">
          <h3>Tecnologias utilizadas</h3>
          <dl className="resumo">
            <div><dt>Next.js, React e TypeScript</dt><dd>Interface, rotas, formulários e gráficos.</dd></div>
            <div><dt>PostgreSQL e Prisma</dt><dd>Armazenamento, consultas e acesso aos dados.</dd></div>
            <div><dt>Node.js</dt><dd>Execução das cargas oficiais e dos testes.</dd></div>
          </dl>
        </section>
        <section className="painel">
          <h3>Fonte dos dados</h3>
          <p>O recorte cobre a Prefeitura e os fundos municipais de Saúde e Assistência Social de {LOCAL}. A cobertura acompanha os registros publicados pelos órgãos. Os valores empenhados representam compromissos de gasto e as categorias são estimadas por regras.</p>
          <p>O Erário é uma análise acadêmica independente de dados públicos não auditados.</p>
          <ul className="passos">
            <li><a href={LINK_PORTAL_CAICO}>{PORTAL_CAICO}</a></li>
            <li><a href="https://apidadosabertos.tce.rn.gov.br/">Dados Abertos do TCE-RN</a></li>
          </ul>
        </section>
      </div>
      <section className="painel">
        <h3>Equipe e contato</h3>
        <p>{DISCIPLINA.professor} · {DISCIPLINA.instituicao}. {DISCIPLINA.unidade}.</p>
        <ul className="contatos">{EQUIPE.map((p) => (
          <li key={p.nome}>
            <strong>{p.nome}</strong>
            {p.email && <a href={`mailto:${p.email}`}>{p.email}</a>}
            {p.github && <a href={`https://github.com/${p.github}`}>GitHub de {p.nome.split(' ')[0]}</a>}
          </li>
        ))}</ul>
        <p>Para dúvidas e sugestões, escreva por e-mail ou abra uma issue. <a href={REPOSITORIO}>Código-fonte</a> · <a href={`${REPOSITORIO}/issues`}>Issues do projeto</a></p>
      </section>
    </>
  );
}
