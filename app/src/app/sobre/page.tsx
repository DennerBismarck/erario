import Link from 'next/link';
import { Cabecalho } from '@/components/Cabecalho';
import { ComoInterpretar } from '@/components/ComoInterpretar';
import { DISCIPLINA, EQUIPE, REPOSITORIO } from '@/lib/equipe';
import { LINK_PORTAL_CAICO, PORTAL_CAICO } from '@/lib/fontes';
import { LOCAL } from '@/lib/municipio';

const MODULOS = [
  {
    nome: 'Painel',
    href: '/',
    objetivo: 'Identifique quanto foi empenhado no ano e onde os gastos mais cresceram.',
    passos: [
      'Compare o total empenhado com os mesmos meses do ano anterior.',
      'Selecione uma categoria na legenda da pizza para ver seu detalhamento em Despesas.',
    ],
  },
  {
    nome: 'Despesas',
    href: '/despesas',
    objetivo: 'Investigue os empenhos por período, categoria, unidade ou credor.',
    passos: [
      'Escolha o período, os filtros e a opção em Agrupar por. Depois clique em Aplicar.',
      'Use os links da legenda para detalhar a seleção ou Exportar CSV para baixá-la.',
    ],
  },
  {
    nome: 'Tendências e Previsões',
    href: '/tendencias',
    objetivo: 'Acompanhe o gasto ao longo do tempo e consulte estimativas quando houver histórico suficiente.',
    passos: [
      'Selecione uma categoria ou unidade e aplique o filtro para ver o histórico.',
      'Quando houver previsão, leia a faixa estimada e o erro do teste retroativo junto com o valor projetado.',
    ],
  },
  {
    nome: 'Alertas',
    href: '/alertas',
    objetivo: 'Priorize os empenhos e os períodos que merecem conferência.',
    passos: [
      'Escolha o período e abra um alerta para ver o motivo e os empenhos relacionados.',
      'Depois de conferir os documentos, use Marcar como conferido se seu perfil permitir.',
    ],
  },
  {
    nome: 'Apoio à Decisão',
    href: '/apoio-a-decisao',
    objetivo: 'Compare alternativas usando critérios de decisão e o método AHP.',
    passos: [
      'Abra o exemplo de transporte escolar para conhecer o ranking. Varie um peso para ver como a recomendação muda.',
      'Como gestor, crie um estudo com critérios e alternativas. Registre as avaliações para gerar o ranking.',
    ],
  },
];

export default function Sobre() {
  return (
    <>
      <Cabecalho titulo="Sobre o Erário" descricao="Projeto acadêmico de apoio à análise dos gastos públicos de Caicó/RN." />
      <section className="painel sobre-apresentacao" aria-labelledby="apresentacao">
        <h3 id="apresentacao">Apresentação da ferramenta</h3>
        <p>O Erário ajuda gestores e equipes de controle interno a acompanhar as despesas de Caicó/RN. A ferramenta reúne os empenhos municipais, mostra onde os gastos crescem e permite comparar alternativas para uma decisão.</p>
        <p className="muted">Desenvolvido na disciplina {DISCIPLINA.codigo} {DISCIPLINA.nome} do curso de Sistemas de Informação da UFRN.</p>
        <nav className="lin" aria-label="Nesta página">
          <a className="bt pri" href="#como-usar">Como usar</a>
          <a className="bt" href="#dados-e-metodos">Dados e métodos</a>
          <a className="bt" href="#contato">Equipe e contato</a>
        </nav>
      </section>
      <section className="painel" aria-labelledby="como-usar">
        <h3 id="como-usar">Como usar o Erário</h3>
        <div className="guia-modulos">
          {MODULOS.map(({ nome, href, objetivo, passos }) => (
            <article className="guia-modulo" key={href}>
              <h4><Link href={href}>{nome}</Link></h4>
              <p>{objetivo}</p>
              <ol className="passos">
                {passos.map((passo) => <li key={passo}>{passo}</li>)}
              </ol>
            </article>
          ))}
        </div>
        <div className="guia-atualizacao">
          <h4>Atualização da base de despesas</h4>
          <p>Como gestor, abra <strong>Importar dados oficiais</strong> em Despesas, clique em <strong>Atualizar dados oficiais</strong> e aguarde o status <strong>Concluída</strong>.</p>
        </div>
      </section>
      <div id="dados-e-metodos" className="grade">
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
      <section className="painel" aria-labelledby="contato">
        <h3 id="contato">Equipe e contato</h3>
        <p>{DISCIPLINA.professor} · {DISCIPLINA.instituicao}. {DISCIPLINA.unidade}.</p>
        <ul className="contatos">{EQUIPE.map((p) => (
          <li key={p.nome}>
            <strong>{p.nome}</strong>
            {p.email && <a href={`mailto:${p.email}`}>{p.email}</a>}
            {p.github && <a href={`https://github.com/${p.github}`}>GitHub de {p.nome.split(' ')[0]}</a>}
          </li>
        ))}</ul>
        <div className="lin">
          <a className="bt" href={REPOSITORIO}>Código-fonte</a>
          <a className="bt" href={`${REPOSITORIO}/issues`}>Enviar dúvida ou sugestão no GitHub</a>
        </div>
      </section>
      <ComoInterpretar topicos={[
        { titulo: 'Escopo do projeto', texto: 'Os módulos analisam os empenhos dos órgãos de Caicó indicados em Fonte dos dados. A seção Métodos utilizados explica a abordagem de cada análise.' },
        { titulo: 'Origem e cobertura', texto: 'Os links das fontes permitem consultar as publicações originais. A cobertura varia conforme os registros disponibilizados por cada órgão.' },
      ]} />
    </>
  );
}
