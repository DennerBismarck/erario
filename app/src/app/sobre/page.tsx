import Link from 'next/link';
import { Serve } from '@/components/ComoLer';
import { periodo } from '@/lib/consultas';
import { prisma } from '@/lib/db';
import { FONTES_OFICIAIS, PORTAL_CAICO } from '@/lib/fontes';
import { rotMes } from '@/lib/formato';
import { GLOSSARIO, type ChavePagina } from '@/lib/glossario';
import { JANELA_PADRAO } from '@/lib/janela';
import { LOCAL, MUNICIPIO } from '@/lib/municipio';
import { METODOS, ORGANIZACAO, PILHA, TECNOLOGIAS } from '@/lib/tecnologia';

/** Mostra a_ij, w_i, (A · w)_i e λmax com subscrito, como no relatório. */
function Formula({ s }: { s: string }) {
  return (
    <>
      {s.split(/(\b[aw]_(?:ij|ji|i|j)\b|\)_i\b|λmax)/).map((p, k) => {
        if (p === 'λmax') return <span key={k}>λ<sub>max</sub></span>;
        const m = /^([aw)])_(\w+)$/.exec(p);
        return m ? <span key={k}>{m[1] === ')' ? ')' : <i>{m[1]}</i>}<sub>{m[2]}</sub></span> : p;
      })}
    </>
  );
}

const MODULOS: { p: ChavePagina; href: string; quem?: string }[] = [
  { p: 'painel', href: '/' },
  { p: 'despesas', href: '/despesas' },
  { p: 'tendencias', href: '/tendencias' },
  { p: 'alertas', href: '/alertas' },
  { p: 'dispensas', href: '/dispensas' },
  { p: 'contratacao', href: '/contratacao' },
  { p: 'comparativo', href: '/comparativo' },
  { p: 'relatorio', href: '/relatorio' },
  { p: 'importar', href: '/importar', quem: 'gestor' },
  { p: 'classificacao', href: '/classificacao', quem: 'gestor e controle interno' },
];

export default async function Sobre() {
  const [per, nEmp, nCred, nJur] = await Promise.all([
    periodo(),
    prisma.empenho.count({ where: { fonte: { in: FONTES_OFICIAIS } } }),
    prisma.credor.count(),
    prisma.jurisdicionado.count(),
  ]);
  return (
    <>
      <div className="cab"><h2>Sobre o Erário</h2><p className="muted">Apresentação da ferramenta e instruções de uso</p><Serve p="sobre" /></div>

      <section className="painel" aria-labelledby="h-problema">
        <h3 id="h-problema">Para quem e para quê</h3>
        <p>
          A Prefeitura de {LOCAL} publica dados sobre seus gastos no portal municipal e presta contas ao Tribunal de Contas do Estado (TCE-RN).
          O Erário reúne dados de execução orçamentária e organiza esses
          dados para quem decide sobre o gasto do município: o <b>gestor</b> (prefeito, secretários, finanças), o <b>controle interno</b> e
          a <b>equipe de planejamento e contratação</b>.
        </p>
        <p>Ele apoia três decisões:</p>
        <ul className="passos">
          <li><b>Onde o gasto está crescendo</b> e quanto deve fechar o ano (Painel, Despesas, Tendências, Comparativo).</li>
          <li><b>O que o controle interno deve conferir primeiro</b> (Alertas e Dispensas).</li>
          <li><b>Qual solução contratar e quais demandas cabem no orçamento</b> (Contratação, com o método AHP).</li>
        </ul>
        <div className="kpis">
          <div className="kpi"><span className="rot">Empenhos de fontes oficiais</span><span className="v">{nEmp.toLocaleString('pt-BR')}</span><span className="d muted">de {rotMes(per.inicio)} a {rotMes(per.fim)}</span></div>
          <div className="kpi"><span className="rot">Órgãos</span><span className="v">{nJur}</span><span className="d muted">{MUNICIPIO.orgaos}</span></div>
          <div className="kpi"><span className="rot">Credores</span><span className="v">{nCred.toLocaleString('pt-BR')}</span><span className="d muted">empresas e pessoas que receberam empenhos</span></div>
        </div>
      </section>

      <section className="painel" aria-labelledby="h-modulos">
        <h3 id="h-modulos">O que cada aba responde</h3>
        <div className="rolagem"><table>
          <thead><tr><th>Aba</th><th>Para que serve</th><th>Método da disciplina</th></tr></thead>
          <tbody>{MODULOS.map(({ p, href, quem }) => {
            const g = GLOSSARIO[p];
            return (
              <tr key={p}>
                <td><Link href={href}>{g.titulo}</Link>{quem && <><br /><span className="peq muted">só {quem}</span></>}</td>
                <td className="peq">{g.serve}</td>
                <td className="peq muted">{'metodo' in g ? g.metodo : ''}</td>
              </tr>
            );
          })}</tbody>
        </table></div>
      </section>

      <section className="painel" aria-labelledby="h-uso">
        <h3 id="h-uso">Como usar</h3>
        <ol className="passos">
          <li><b>Entre com seu usuário.</b> O perfil define o que aparece no menu: o gestor faz tudo; o controle interno também confere alertas e a classificação; o perfil de leitura só consulta.</li>
          <li><b>Comece pelo Painel.</b> Ele mostra o gasto do ano contra o ano anterior, a projeção até dezembro e os pontos de atenção. Clique num indicador para ir à aba que o detalha.</li>
          <li><b>Em Despesas, filtre e detalhe.</b> Escolha órgão, unidade, categoria, credor e período nos filtros. Clique numa barra para descer um nível (categoria, depois credor, depois mês) e use a lista de empenhos para ver cada lançamento. O botão de exportar baixa o recorte em CSV.</li>
          <li><b>Em Tendências, veja o que cresce de verdade.</b> Escolha agrupar por categoria, unidade ou credor e clique numa série: a reta sobre a soma de 12 meses mostra a tendência sem o efeito das estações do ano.</li>
          <li><b>Em Alertas, confira do maior para o menor impacto.</b> Escolha a janela (o último mês, 2, 3, 4 ou 6 meses; o padrão é {JANELA_PADRAO}), abra cada ponto, veja os empenhos envolvidos e marque como verificado com uma nota. Um alerta é um ponto a conferir, nunca uma conclusão.</li>
          <li><b>Em Contratação, decida em grupo.</b> Crie um estudo com objetivo, critérios e alternativas (ou demandas e orçamento), envie a cada participante o link de votação dele e acompanhe o resultado, a análise de sensibilidade, o cálculo passo a passo e o texto de justificativa pronto para o estudo técnico preliminar.</li>
          <li><b>No Relatório, leve os números para a reunião.</b> Escolha o mês e imprima ou salve em PDF.</li>
          <li><b>Em Importar (gestor), complete o que falta.</b> Baixe o modelo, preencha com despesas que ainda não estão no portal e envie: a prévia aponta os erros linha a linha e nada é gravado até tudo estar certo.</li>
          <li><b>Na dúvida, role até o fim da página.</b> Toda aba termina com o bloco “Como ler esta página”, que explica o método e cada indicador.</li>
        </ol>
      </section>

      <section className="painel" aria-labelledby="h-dados">
        <h3 id="h-dados">De onde vêm os dados</h3>
        <dl className="ficha">
          <div><dt>Gastos</dt><dd>O {PORTAL_CAICO} fornece empenhos, liquidações, pagamentos e execução orçamentária. A API de Dados Abertos do TCE-RN é usada na carga do SIAI, na aba Dispensas e no Comparativo regional.</dd></div>
          <div><dt>População</dt><dd>IBGE, para o gasto por habitante no Comparativo, com os municípios da {MUNICIPIO.regiao}.</dd></div>
          <div><dt>Período</dt><dd>De {rotMes(per.inicio)} a {rotMes(per.fim)}, o último mês em que todos os órgãos já enviaram dados. A carga pode ser repetida para trazer os meses novos.</dd></div>
          <div><dt>Cuidados</dt><dd>Os dados não são auditados e o Erário não é um sistema oficial da Prefeitura. Pessoas físicas não aparecem em alertas e o CPF fica guardado só mascarado.</dd></div>
        </dl>
      </section>

      <section className="painel" aria-labelledby="h-tec">
        <h3 id="h-tec">Tecnologias usadas</h3>
        <div className="rolagem"><table>
          <thead><tr><th>Camada</th><th>Tecnologia</th><th>Para que é usada</th><th>Por que foi escolhida</th></tr></thead>
          <tbody>{TECNOLOGIAS.map((t) => (
            <tr key={t.camada}><td className="peq muted">{t.camada}</td><td><b>{t.nome}</b></td><td className="peq">{t.uso}</td><td className="peq">{t.porque}</td></tr>
          ))}</tbody>
        </table></div>
        <div className="grade">
          <div><h4>Vantagens dessa escolha</h4><ul className="passos">{PILHA.vantagens.map((v) => <li key={v}>{v}</li>)}</ul></div>
          <div><h4>Desvantagens e limites</h4><ul className="passos">{PILHA.desvantagens.map((v) => <li key={v}>{v}</li>)}</ul></div>
        </div>
      </section>

      <section className="painel" aria-labelledby="h-org">
        <h3 id="h-org">Organização do código</h3>
        <dl className="ficha">{ORGANIZACAO.map((o) => <div key={o.pasta}><dt className="mono">{o.pasta}</dt><dd>{o.conteudo}</dd></div>)}</dl>
      </section>

      <section className="painel" aria-labelledby="h-metodos">
        <h3 id="h-metodos">Como foi feito: métodos, algoritmos e bibliotecas</h3>
        <p className="peq muted">Clique em cada método para ver onde ele aparece, o código, a biblioteca, o algoritmo passo a passo, por que foi feito assim e as vantagens e desvantagens.</p>
        <div className="metodos">{METODOS.map((m) => (
          <details key={m.chave} className="metodo">
            <summary><b>{m.nome}</b><span className="peq muted">{m.disciplina} · {m.onde}</span></summary>
            <dl className="ficha">
              <div><dt>Código</dt><dd className="mono peq">{m.arquivo}</dd></div>
              <div><dt>Biblioteca</dt><dd>{m.biblioteca}</dd></div>
              <div><dt>Algoritmo</dt><dd><ol className="passos">{m.algoritmo.map((a) => <li key={a}><Formula s={a} /></li>)}</ol></dd></div>
              <div><dt>Por que assim</dt><dd>{m.porque}</dd></div>
              <div><dt>Vantagens</dt><dd><ul className="passos">{m.vantagens.map((v) => <li key={v}>{v}</li>)}</ul></dd></div>
              <div><dt>Desvantagens</dt><dd><ul className="passos">{m.desvantagens.map((v) => <li key={v}>{v}</li>)}</ul></dd></div>
            </dl>
          </details>
        ))}</div>
      </section>

      <p className="fonte">Dúvidas ou sugestões: veja a aba <Link href="/contato">Contato</Link>. O relatório completo das funcionalidades, com as fórmulas, está no repositório do projeto.</p>
    </>
  );
}
