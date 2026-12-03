import { Serve } from '@/components/ComoLer';
import { DISCIPLINA, EQUIPE, REPOSITORIO } from '@/lib/equipe';

export default function Contato() {
  return (
    <>
      <div className="cab"><h2>Contato</h2><p className="muted">Equipe de desenvolvimento do Erário</p><Serve p="contato" /></div>
      <div className="grade">
        <section className="painel" aria-labelledby="h-equipe">
          <h3 id="h-equipe">Equipe</h3>
          <ul className="contatos">{EQUIPE.map((p) => (
            <li key={p.nome}>
              <b>{p.nome}</b>
              {p.email && <span>E-mail: <a href={`mailto:${p.email}`}>{p.email}</a></span>}
              {p.github && <span>GitHub: <a href={`https://github.com/${p.github}`} rel="noopener noreferrer" target="_blank">github.com/{p.github}</a></span>}
              {!p.email && !p.github && <span className="muted">Contato pela página do projeto no GitHub.</span>}
            </li>
          ))}</ul>
        </section>
        <section className="painel" aria-labelledby="h-projeto">
          <h3 id="h-projeto">Projeto</h3>
          <dl className="ficha">
            <div><dt>Disciplina</dt><dd>{DISCIPLINA.codigo} {DISCIPLINA.nome}, {DISCIPLINA.professor}</dd></div>
            <div><dt>Instituição</dt><dd>{DISCIPLINA.instituicao}, {DISCIPLINA.unidade}</dd></div>
            <div><dt>Código-fonte</dt><dd><a href={REPOSITORIO} rel="noopener noreferrer" target="_blank">{REPOSITORIO.replace('https://', '')}</a></dd></div>
            <div><dt>Dúvidas, erros e sugestões</dt><dd>Por e-mail ou abrindo uma <a href={`${REPOSITORIO}/issues`} rel="noopener noreferrer" target="_blank">issue no GitHub</a>. Ao relatar um erro, diga a página, o que fez e o que esperava ver.</dd></div>
          </dl>
        </section>
      </div>
      <p className="fonte">O Erário é um protótipo acadêmico e não é um sistema oficial da Prefeitura. Os dados vêm da API de Dados Abertos do TCE-RN e não são auditados.</p>
    </>
  );
}
