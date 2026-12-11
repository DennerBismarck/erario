import type { Metadata } from 'next';
import Link from 'next/link';
import { DISCIPLINA, EQUIPE, REPOSITORIO } from '@/lib/equipe';
import { LINK_PORTAL_CAICO, PORTAL_CAICO } from '@/lib/fontes';
import { LOCAL } from '@/lib/municipio';

export const metadata: Metadata = { title: 'Sobre' };

const MODULOS = [
  {
    nome: 'Painel',
    href: '/',
    objetivo: 'Mostra quanto foi empenhado no ano e onde os gastos mais cresceram.',
    passos: [
      'Compare o total empenhado com os mesmos meses do ano anterior.',
      'Selecione uma categoria na legenda da pizza para ver seu detalhamento em Despesas.',
    ],
  },
  {
    nome: 'Despesas',
    href: '/despesas',
    objetivo: 'Abre os empenhos por período, categoria, unidade ou credor.',
    passos: [
      'Escolha o período, os filtros e a opção em Agrupar por. Depois clique em Aplicar.',
      'Use os links da legenda para detalhar a seleção ou Exportar CSV para baixá-la.',
    ],
  },
  {
    nome: 'Tendências e Previsões',
    href: '/tendencias',
    objetivo: 'Mostra o gasto ao longo do tempo e, quando o histórico permite, estima os próximos meses.',
    passos: [
      'Selecione uma categoria ou unidade e aplique o filtro para ver o histórico.',
      'Quando houver previsão, leia a faixa estimada e o erro do teste retroativo junto com o valor projetado.',
    ],
  },
  {
    nome: 'Alertas',
    href: '/alertas',
    objetivo: 'Lista os empenhos e os meses que merecem conferência.',
    passos: [
      'Escolha o período e abra um alerta para ver o motivo e os empenhos relacionados.',
      'Depois de conferir os documentos, use Marcar como conferido se seu perfil permitir.',
    ],
  },
  {
    nome: 'Apoio à Decisão',
    href: '/apoio-a-decisao',
    objetivo: 'Compara alternativas por critérios, com o método AHP.',
    passos: [
      'Abra o exemplo de transporte escolar para conhecer o ranking. Varie um peso para ver como a recomendação muda.',
      'Como gestor, crie um estudo com critérios e alternativas. Registre as avaliações para gerar o ranking.',
    ],
  },
];

export default function Sobre() {
  return (
    <>
      <div className="prosa">
        <h1>Sobre o Erário</h1>
        <p>O Erário ajuda gestores e equipes de controle interno a acompanhar as despesas de um município. Ele reúne os empenhos, mostra onde os gastos crescem e permite comparar alternativas para uma decisão. Os dados de exemplo são de {LOCAL}.</p>
        <p>É um projeto da disciplina {DISCIPLINA.codigo} {DISCIPLINA.nome}, do curso de Sistemas de Informação da UFRN.</p>
        <nav className="janelas" aria-label="Nesta página">
          <a href="#como-usar">Como usar</a>
          <a href="#dados-e-metodos">Dados e métodos</a>
          <a href="#contato">Equipe e contato</a>
        </nav>
      </div>
      <section className="secao" aria-labelledby="como-usar">
        <div className="secao-topo"><h2 id="como-usar">Como usar o Erário</h2></div>
        <dl className="guia">
          {MODULOS.map(({ nome, href, objetivo, passos }) => (
            <div key={href}>
              <dt><Link href={href}>{nome}</Link></dt>
              <dd>
                <p>{objetivo}</p>
                <ol>{passos.map((passo) => <li key={passo}>{passo}</li>)}</ol>
              </dd>
            </div>
          ))}
          <div>
            <dt>Atualizar os dados</dt>
            <dd><p>Como gestor, abra <strong>Importar dados oficiais</strong> no fim da tela Despesas, clique em <strong>Atualizar dados oficiais</strong> e aguarde o status <strong>Concluída</strong>.</p></dd>
          </div>
        </dl>
      </section>
      <div id="dados-e-metodos" className="colunas tres">
        <section className="secao">
          <div className="secao-topo"><h2>Métodos utilizados</h2></div>
          <dl className="definicoes">
            <div><dt>BI, Data Warehouse, ETL e OLAP</dt><dd>A carga transforma os dados oficiais em um esquema dimensional, que as telas consultam e detalham.</dd></div>
            <div><dt>Mineração de dados</dt><dd>Regras e medidas estatísticas separam as despesas que pedem conferência.</dd></div>
            <div><dt>Regressão linear e séries temporais</dt><dd>O histórico e a sazonalidade indicam a tendência e a faixa do gasto nos próximos meses.</dd></div>
            <div><dt>AHP e análise de sensibilidade</dt><dd>Comparações par a par viram pesos e um ranking, que dá para testar mudando os pesos.</dd></div>
          </dl>
        </section>
        <section className="secao">
          <div className="secao-topo"><h2>Tecnologias utilizadas</h2></div>
          <dl className="definicoes">
            <div><dt>Next.js, React e TypeScript</dt><dd>Interface, rotas, formulários e gráficos.</dd></div>
            <div><dt>PostgreSQL e Prisma</dt><dd>Armazenamento, consultas e acesso aos dados.</dd></div>
            <div><dt>Node.js</dt><dd>Execução das cargas oficiais e dos testes.</dd></div>
          </dl>
        </section>
        <section className="secao">
          <div className="secao-topo"><h2>Fonte dos dados</h2></div>
          <p>Os dados são da Prefeitura e dos fundos municipais de Saúde e de Assistência Social de {LOCAL}, até onde cada órgão publicou. O empenho é um compromisso de gasto, e a categoria é estimada por regras.</p>
          <p>O Erário é uma análise acadêmica independente, e os dados públicos que usa não foram auditados.</p>
          <p><a href={LINK_PORTAL_CAICO}>{PORTAL_CAICO}</a><br /><a href="https://apidadosabertos.tce.rn.gov.br/">Dados Abertos do TCE-RN</a></p>
        </section>
      </div>
      <section className="secao" aria-labelledby="contato">
        <div className="secao-topo"><h2 id="contato">Equipe e contato</h2></div>
        <ul className="contatos">{EQUIPE.map((p) => (
          <li key={p.nome}>
            <strong>{p.nome}</strong>
            {p.email && <a href={`mailto:${p.email}`}>{p.email}</a>}
            {p.github && <a href={`https://github.com/${p.github}`}>github.com/{p.github}</a>}
          </li>
        ))}
          <li>
            <strong>{DISCIPLINA.professor}</strong>
            <span>Professor da disciplina</span>
          </li>
        </ul>
        <p className="prosa">{DISCIPLINA.instituicao}, {DISCIPLINA.unidade}.</p>
        <p>O <a href={REPOSITORIO}>código-fonte está no GitHub</a>. Dúvidas e sugestões podem ir por e-mail ou <a href={`${REPOSITORIO}/issues`}>numa issue do repositório</a>.</p>
      </section>
    </>
  );
}
