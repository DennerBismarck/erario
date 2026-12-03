/* Interface do Erário. Toda conta vem dos motores testados: analise.js (despesas) e ahp.js (contratação). */
(function () {
  'use strict';
  const AHP = window.AHP;
  const AN = window.ANALISE;
  const MD = window.MUNICIPIO_DADOS;
  const ES = window.ESTUDOS;
  const app = document.getElementById('app');

  /* ------------------------------------------------------------ formatação */
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const f = (x, d = 3) => x.toFixed(d).replace('.', ',');
  const pct = (x, d = 1) => (x * 100).toFixed(d).replace('.', ',') + '%';
  const sinal = (x, d = 1) => (x >= 0 ? '+' : '−') + Math.abs(x * 100).toFixed(d).replace('.', ',') + '%';
  const brl = (v) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const brlc = (v) => {
    const a = Math.abs(v);
    if (a >= 1e6) return 'R$ ' + (v / 1e6).toFixed(2).replace('.', ',') + ' mi';
    if (a >= 1e3) return 'R$ ' + (v / 1e3).toFixed(1).replace('.', ',') + ' mil';
    return brl(v);
  };
  const eixo = (v) => (v >= 1e6 ? (v / 1e6).toFixed(1).replace('.', ',') + ' mi' : v >= 1e3 ? Math.round(v / 1e3) + ' mil' : String(Math.round(v)));
  const MES_LONGO = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const rotMes = (m) => MES[+m.slice(5) - 1] + '/' + m.slice(2, 4);
  const dataBR = (d) => d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4);
  const minus = (s) => s.charAt(0).toLowerCase() + s.slice(1);
  const corS = (k) => `var(--s${(k % 5) + 1})`;

  /* ------------------------------------------------------------ dados (fictícios, semente fixa) */
  const { listaMeses, empenhos } = MD.gerar(AN);
  const ANO = MD.ANO;
  const mesFim = listaMeses[listaMeses.length - 1];
  const nMesesAno = +mesFim.slice(5);
  const ritmo = nMesesAno / 12;
  const ALERTAS = AN.gerarAlertas(empenhos, { listaMeses, ano: ANO, limiteDispensa: MD.LIMITE_DISPENSA_2026 });
  ALERTAS.forEach((a, i) => { a.id = i; a.verificado = false; });
  const celulas = new Map();
  for (const e of empenhos) {
    const k = `${e.unidade}|${e.natureza}`;
    (celulas.get(k) || celulas.set(k, []).get(k)).push(e);
  }
  const SERIES = [...celulas]
    .map(([chave, lista]) => {
      const serie = AN.serieMensal(lista, listaMeses);
      return { chave, unidade: lista[0].unidade, natureza: lista[0].natureza, serie, t: AN.tendencia(serie) };
    })
    .filter((s) => s.t.anterior > 0 && s.serie.slice(0, 12).filter((v) => v > 0).length >= 10)
    .sort((a, b) => b.t.variacao - a.t.variacao);
  const UNIDADES = [...new Set(empenhos.map((e) => e.unidade))].sort();
  const NATUREZAS = [...new Set(empenhos.map((e) => e.natureza))].sort();
  const FORNECEDORES = [...new Set(empenhos.map((e) => e.fornecedor))].sort();
  const DIM = { unidade: 'Secretaria', natureza: 'Natureza', fornecedor: 'Fornecedor', mes: 'Mês', modalidade: 'Modalidade' };
  const PROXIMA = { unidade: 'natureza', natureza: 'fornecedor', fornecedor: 'mes', modalidade: 'unidade' };
  const TIPO = { fracionamento: 'Possível fracionamento', duplicidade: 'Possível duplicidade', atipico: 'Despesa atípica', mes: 'Mês acima do esperado' };
  const CONFERIR = {
    fracionamento: 'Conferir se as compras poderiam ter sido planejadas numa única contratação.',
    duplicidade: 'Conferir as notas fiscais e se houve dois fornecimentos distintos.',
    atipico: 'Conferir a nota de empenho e a justificativa da quantidade comprada.',
    mes: 'Conferir os empenhos do mês e a causa do aumento.',
  };

  /* ------------------------------------------------------------ estado */
  const st = {
    desp: { filtro: { unidade: '', natureza: '', fornecedor: '', de: `${ANO}-01`, ate: mesFim }, grupo: 'unidade' },
    serieSel: SERIES[0].chave,
    alertaSel: 0,
    ahp: null,
  };

  /* ------------------------------------------------------------ gráficos */
  function teto(v) {
    const e = Math.pow(10, Math.floor(Math.log10(v)));
    for (const m of [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (v <= m * e) return m * e;
    return 10 * e;
  }

  // cada gráfico vira um marcador; depois do render ele é desenhado na largura real do seu espaço
  let GRAFS = [];
  const marcador = (fn, spec) => `<div class="graf" data-g="${GRAFS.push({ fn, spec }) - 1}"></div>`;
  const graficoLinhas = (spec) => marcador(svgLinhas, spec);
  const graficoColunas = (spec) => marcador(svgColunas, spec);
  function desenharGraficos() {
    document.querySelectorAll('[data-g]').forEach((el) => {
      const g = GRAFS[+el.dataset.g];
      if (g) el.innerHTML = g.fn(g.spec, Math.max(320, el.clientWidth));
    });
  }

  /** Linhas de uma mesma medida (um eixo só), com rótulo direto no fim e coluna de dica por ponto. */
  function svgLinhas({ series, rotulos, altura = 240, ymin = 0, dica = brl }, larg) {
    const W = larg, H = altura, m = { l: 52, r: 128, t: 12, b: 28 };
    const n = rotulos.length;
    const vals = series.flatMap((s) => s.valores.filter((v) => v != null));
    const ymax = teto(Math.max(...vals));
    const X = (i) => m.l + (n === 1 ? 0 : (i * (W - m.l - m.r)) / (n - 1));
    const Y = (v) => H - m.b - ((v - ymin) / (ymax - ymin)) * (H - m.t - m.b);
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(series.map((x) => x.nome).join(' e '))}">`;
    for (let k = 0; k <= 4; k++) {
      const v = ymin + (k * (ymax - ymin)) / 4;
      s += `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--grid)" stroke-width="1"/><text x="${m.l - 8}" y="${Y(v) + 4}" text-anchor="end">${eixo(v)}</text>`;
    }
    const passo = Math.max(1, Math.ceil(n / Math.max(2, Math.floor((W - m.l - m.r) / 52))));
    rotulos.forEach((r, i) => { if ((i % passo === 0 && n - 1 - i >= passo) || i === n - 1) s += `<text x="${X(i)}" y="${H - 8}" text-anchor="middle">${esc(r)}</text>`; });
    const fins = [];
    series.forEach((se) => {
      let d = '', abre = true, ult = -1;
      se.valores.forEach((v, i) => {
        if (v == null) { abre = true; return; }
        d += `${abre ? 'M' : 'L'}${X(i).toFixed(1)},${Y(v).toFixed(1)}`;
        abre = false; ult = i;
      });
      s += `<path d="${d}" fill="none" stroke="${se.cor}" stroke-width="2" ${se.tracejado ? 'stroke-dasharray="6 5"' : ''} stroke-linejoin="round" stroke-linecap="round"/>`;
      if (ult >= 0) {
        s += `<circle cx="${X(ult)}" cy="${Y(se.valores[ult])}" r="4" fill="${se.cor}" stroke="var(--surface)" stroke-width="2"/>`;
        fins.push({ y: Y(se.valores[ult]), x: X(ult), nome: se.nome });
      }
    });
    fins.sort((a, b) => a.y - b.y);
    for (let i = 1; i < fins.length; i++) if (fins[i].y - fins[i - 1].y < 15) fins[i].y = fins[i - 1].y + 15;
    fins.forEach((r) => { s += `<text class="rot-serie" x="${r.x + 10}" y="${r.y + 4}">${esc(r.nome)}</text>`; });
    const col = (W - m.l - m.r) / Math.max(1, n - 1);
    rotulos.forEach((r, i) => {
      const txt = `${r}\n` + series.map((se) => `${se.nome}: ${se.valores[i] == null ? 'sem dado' : dica(se.valores[i])}`).join('\n');
      s += `<rect class="hit" x="${X(i) - col / 2}" y="${m.t}" width="${col}" height="${H - m.t - m.b}" data-dica="${esc(txt)}"/>`;
    });
    return s + '</svg>';
  }

  /** Colunas mensais de uma série, com destaque de estado e marcas de previsto e limite. */
  function svgColunas({ valores, rotulos, altura = 190, destaque = -1, marcas = [] }, largura) {
    const W = largura, H = altura, m = { l: 52, r: 16, t: 12, b: 28 };
    const n = valores.length;
    const ymax = teto(Math.max(...valores, ...marcas.map((x) => x.valor)));
    const larg = (W - m.l - m.r) / n;
    const X = (i) => m.l + i * larg;
    const Y = (v) => H - m.b - (v / ymax) * (H - m.t - m.b);
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Gasto mês a mês">`;
    for (let k = 0; k <= 4; k++) {
      const v = (k * ymax) / 4;
      s += `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--grid)" stroke-width="1"/><text x="${m.l - 8}" y="${Y(v) + 4}" text-anchor="end">${eixo(v)}</text>`;
    }
    const passo = Math.max(1, Math.ceil(n / Math.max(2, Math.floor((W - m.l - m.r) / 52))));
    valores.forEach((v, i) => {
      const h = Math.max(0, Y(0) - Y(v));
      s += `<rect x="${X(i) + 1}" y="${Y(v)}" width="${Math.max(1, larg - 2)}" height="${h}" rx="2" fill="${i === destaque ? 'var(--bad)' : 'var(--s1)'}"/>`;
      if ((i % passo === 0 && n - 1 - i >= passo) || i === n - 1) s += `<text x="${X(i) + larg / 2}" y="${H - 8}" text-anchor="middle">${esc(rotulos[i])}</text>`;
      s += `<rect class="hit" x="${X(i)}" y="${m.t}" width="${larg}" height="${H - m.t - m.b}" data-dica="${esc(rotulos[i] + '\n' + brl(v))}"/>`;
    });
    marcas.forEach((mk) => {
      s += `<line x1="${X(mk.i) - 4}" x2="${X(mk.i) + larg + 4}" y1="${Y(mk.valor)}" y2="${Y(mk.valor)}" stroke="var(--fg)" stroke-width="2" ${mk.tracejado ? 'stroke-dasharray="4 3"' : ''}/>`;
    });
    return s + '</svg>';
  }

  const legenda = (itens) => `<div class="legenda">${itens.map((x) => `<span>${x.traco ? `<i class="traco${x.solido ? ' solido' : ''}"></i>` : `<i class="ponto" style="background:${x.cor}"></i>`}${esc(x.nome)}</span>`).join('')}</div>`;

  /* ------------------------------------------------------------ Painel */
  function vPainel() {
    const soma = (l) => AN.soma(l.map((e) => e.valor));
    const atual = AN.filtrar(empenhos, { de: `${ANO}-01`, ate: mesFim });
    const anterior = AN.filtrar(empenhos, { de: `${ANO - 1}-01`, ate: `${ANO - 1}-${mesFim.slice(5)}` });
    const tA = soma(atual), tP = soma(anterior);
    const dot = Object.values(MD.DOTACAO_2026).reduce((s, v) => s + v, 0);
    const abertos = ALERTAS.filter((a) => !a.verificado);
    const top = SERIES[0];
    const mesesAno = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'));
    const porMes = (ano) => mesesAno.map((mm) => { const k = `${ano}-${mm}`; return k > mesFim ? null : soma(AN.filtrar(empenhos, { de: k, ate: k })); });
    const exec = AN.agregar(atual, 'unidade').map((r) => ({ ...r, dot: MD.DOTACAO_2026[r.chave], p: r.valor / MD.DOTACAO_2026[r.chave] }));
    return `
      <div class="cab"><h2>Painel de gastos</h2><p class="muted">Despesas com fornecedores de janeiro a ${MES_LONGO[nMesesAno - 1]} de ${ANO}</p></div>
      <div class="kpis">
        <div class="kpi"><span class="rot">Gasto em ${ANO}</span><span class="v">${brlc(tA)}</span><span class="d ${tA > tP ? 'sobe' : 'desce'}">${sinal(tA / tP - 1)} sobre o mesmo período de ${ANO - 1}</span></div>
        <div class="kpi"><span class="rot">Execução da dotação</span><span class="v">${pct(tA / dot, 0)}</span><span class="d muted">${pct(ritmo, 0)} do ano decorrido</span></div>
        <a class="kpi" href="#tendencias"><span class="rot">Maior aumento em 12 meses</span><span class="v">${sinal(top.t.variacao)}</span><span class="d muted">${esc(top.natureza)}, ${esc(top.unidade)}</span></a>
        <a class="kpi" href="#alertas"><span class="rot">Alertas a verificar</span><span class="v">${abertos.length}</span><span class="d muted">${brlc(AN.soma(abertos.filter((a) => !a.relacionado).map((a) => a.impacto)))} de impacto somado</span></a>
      </div>
      <div class="grade">
        <section class="painel" aria-labelledby="h-mensal">
          <h3 id="h-mensal">Gasto mensal (R$)</h3>
          ${graficoLinhas({ series: [{ nome: String(ANO - 1), valores: porMes(ANO - 1), cor: 'var(--s1)' }, { nome: String(ANO), valores: porMes(ANO), cor: 'var(--s2)' }], rotulos: MES })}
        </section>
        <section class="painel" aria-labelledby="h-exec">
          <div class="entre"><h3 id="h-exec">Execução por secretaria</h3><span class="muted peq">Traço: ${pct(ritmo, 0)} do ano</span></div>
          <div class="rolagem"><table>
            <thead><tr><th>Secretaria</th><th style="width:34%"></th><th class="n">Executado</th><th class="n">%</th><th></th></tr></thead>
            <tbody>${exec.map((r) => `<tr data-dica="${esc(`${r.chave}\n${brl(r.valor)} de ${brl(r.dot)}`)}">
              <td>${esc(r.chave)}</td>
              <td><span class="trilho"><i style="width:${Math.min(100, r.p * 100).toFixed(1)}%"></i><span class="marco" style="left:${(ritmo * 100).toFixed(1)}%"></span></span></td>
              <td class="n">${brlc(r.valor)}</td><td class="n">${pct(r.p, 0)}</td>
              <td>${r.p > ritmo + 0.04 ? '<span class="badge warn">Acima do ritmo</span>' : ''}</td></tr>`).join('')}
            </tbody></table></div>
        </section>
      </div>
      <div class="grade">
        <section class="painel" aria-labelledby="h-aum">
          <div class="entre"><h3 id="h-aum">Maiores aumentos</h3><a href="#tendencias" class="peq">Ver tendências</a></div>
          <div class="rolagem"><table><thead><tr><th>Natureza</th><th>Secretaria</th><th class="n">12 meses</th><th class="n">Variação</th></tr></thead>
          <tbody>${SERIES.slice(0, 4).map((x) => `<tr class="clicavel" data-acao="ir-serie" data-chave="${esc(x.chave)}"><td>${esc(x.natureza)}</td><td>${esc(x.unidade)}</td><td class="n">${brlc(x.t.atual)}</td><td class="n sobe">${sinal(x.t.variacao)}</td></tr>`).join('')}</tbody></table></div>
        </section>
        <section class="painel" aria-labelledby="h-alp">
          <div class="entre"><h3 id="h-alp">Alertas de maior impacto</h3><a href="#alertas" class="peq">Ver todos</a></div>
          <div class="rolagem"><table><thead><tr><th>Indício</th><th>Onde</th><th class="n">Impacto</th></tr></thead>
          <tbody>${abertos.slice(0, 3).map((a) => `<tr class="clicavel" data-acao="ir-alerta" data-i="${a.id}"><td>${TIPO[a.tipo]}</td><td>${esc(a.natureza)}, ${esc(a.unidade)}</td><td class="n">${brlc(a.impacto)}</td></tr>`).join('')}</tbody></table></div>
        </section>
      </div>`;
  }

  /* ------------------------------------------------------------ Despesas (cubo OLAP) */
  function vDespesas() {
    const d = st.desp;
    const fatia = AN.filtrar(empenhos, d.filtro);
    const total = AN.soma(fatia.map((e) => e.valor));
    const grupos = AN.agregar(fatia, d.grupo);
    if (d.grupo === 'mes') grupos.sort((a, b) => a.chave.localeCompare(b.chave));
    const max = Math.max(...grupos.map((g) => g.valor), 1);
    const ativos = ['unidade', 'natureza', 'fornecedor'].filter((k) => d.filtro[k]);
    const sel = (id, rot, opcoes, valor, vazio) => `<label for="${id}">${rot}<select id="${id}">${vazio ? `<option value="">${vazio}</option>` : ''}${opcoes.map((o) => `<option value="${esc(o.v ?? o)}" ${(o.v ?? o) === valor ? 'selected' : ''}>${esc(o.t ?? o)}</option>`).join('')}</select></label>`;
    const optMes = listaMeses.map((m) => ({ v: m, t: rotMes(m) }));
    const mesesFatia = AN.meses(d.filtro.de, d.filtro.ate);
    const serie = AN.serieMensal(fatia, mesesFatia);
    const recentes = [...fatia].sort((a, b) => b.data.localeCompare(a.data)).slice(0, 30);
    const drill = d.grupo !== 'mes';
    return `
      <div class="cab"><h2>Despesas</h2></div>
      <section class="painel" aria-label="Filtros">
        <div class="filtros">
          ${sel('f-unidade', 'Secretaria', UNIDADES, d.filtro.unidade, 'Todas')}
          ${sel('f-natureza', 'Natureza', NATUREZAS, d.filtro.natureza, 'Todas')}
          ${sel('f-fornecedor', 'Fornecedor', FORNECEDORES, d.filtro.fornecedor, 'Todos')}
          ${sel('f-de', 'De', optMes, d.filtro.de)}
          ${sel('f-ate', 'Até', optMes, d.filtro.ate)}
          ${sel('f-grupo', 'Agrupar por', Object.entries(DIM).map(([v, t]) => ({ v, t })), d.grupo)}
        </div>
        ${ativos.length ? `<div class="lin">${ativos.map((k) => `<span class="chip">${DIM[k]}: ${esc(d.filtro[k])}<button data-acao="tirar-filtro" data-dim="${k}" aria-label="Remover filtro ${DIM[k]}">×</button></span>`).join('')}</div>` : ''}
      </section>
      <div class="grade">
        <section class="painel" aria-labelledby="h-grupo">
          <div class="entre"><h3 id="h-grupo">Por ${minus(DIM[d.grupo])}</h3><span class="num">${brlc(total)}</span></div>
          <div class="hbarras">${grupos.slice(0, 14).map((g) => {
            const rot = d.grupo === 'mes' ? rotMes(g.chave) : g.chave;
            const tag = drill ? 'button' : 'div';
            return `<${tag} class="hb" ${drill ? `data-acao="drill" data-dim="${d.grupo}" data-chave="${esc(g.chave)}" title="Detalhar ${esc(rot)}"` : ''} data-dica="${esc(`${rot}\n${brl(g.valor)}\n${g.qtd} empenhos`)}">
              <span class="r">${esc(rot)}</span><span class="trilho"><i style="width:${((g.valor / max) * 100).toFixed(1)}%"></i></span><span class="num">${brlc(g.valor)}</span></${tag}>`;
          }).join('')}
          </div>
          ${grupos.length > 14 ? `<p class="muted peq">Outros ${grupos.length - 14} itens somam ${brlc(AN.soma(grupos.slice(14).map((g) => g.valor)))}.</p>` : ''}
        </section>
        <section class="painel" aria-labelledby="h-mm">
          <h3 id="h-mm">Mês a mês (R$)</h3>
          ${graficoColunas({ valores: serie, rotulos: mesesFatia.map(rotMes) })}
        </section>
      </div>
      <section class="painel" aria-labelledby="h-emp">
        <div class="entre"><h3 id="h-emp">Empenhos</h3><span class="muted peq">${recentes.length} mais recentes de ${fatia.length.toLocaleString('pt-BR')}</span></div>
        <div class="rolagem"><table>
          <thead><tr><th>Data</th><th>Empenho</th><th>Secretaria</th><th>Natureza</th><th>Fornecedor</th><th>Modalidade</th><th class="n">Valor</th></tr></thead>
          <tbody>${recentes.map((e) => `<tr><td class="n">${dataBR(e.data)}</td><td class="mono">${e.id}</td><td>${esc(e.unidade)}</td><td>${esc(e.natureza)}</td><td>${esc(e.fornecedor)}</td><td>${esc(e.modalidade)}</td><td class="n">${brl(e.valor)}</td></tr>`).join('')}</tbody>
        </table></div>
      </section>`;
  }

  /* ------------------------------------------------------------ Tendências */
  function vTendencias() {
    const s = SERIES.find((x) => x.chave === st.serieSel) || SERIES[0];
    const r = s.t.reg;
    const rot12 = listaMeses.slice(11).map(rotMes);
    const ajustada = s.t.acum.map((_, i) => r.prever(i));
    const lim = Math.min(...s.t.acum, ...ajustada);
    return `
      <div class="cab"><h2>Tendências</h2><p class="muted">Últimos 12 meses (${rotMes(listaMeses[12])} a ${rotMes(mesFim)}) contra os 12 anteriores</p></div>
      <div class="grade">
        <section class="painel" aria-labelledby="h-lista">
          <h3 id="h-lista">Séries por variação</h3>
          <div class="rolagem"><table>
            <thead><tr><th>Natureza</th><th>Secretaria</th><th class="n">12 meses</th><th class="n">Variação</th></tr></thead>
            <tbody>${SERIES.map((x) => `<tr class="clicavel" data-acao="serie" data-chave="${esc(x.chave)}" aria-selected="${x.chave === s.chave}">
              <td>${esc(x.natureza)}</td><td>${esc(x.unidade)}</td><td class="n">${brlc(x.t.atual)}</td>
              <td class="n ${x.t.variacao > 0.05 ? 'sobe' : x.t.variacao < -0.05 ? 'desce' : ''}">${sinal(x.t.variacao)}</td></tr>`).join('')}
            </tbody></table></div>
        </section>
        <section class="painel" aria-labelledby="h-serie">
          <div class="cab"><h3 id="h-serie">${esc(s.natureza)}, ${esc(s.unidade)}</h3></div>
          <div class="kpis">
            <div class="kpi"><span class="rot">Últimos 12 meses</span><span class="v">${brlc(s.t.atual)}</span><span class="d ${s.t.variacao > 0 ? 'sobe' : 'desce'}">${sinal(s.t.variacao)} sobre os 12 anteriores</span></div>
            <div class="kpi"><span class="rot">Crescimento por mês</span><span class="v">${brlc(r.b1)}</span><span class="d muted">R² ${f(r.r2, 2)}</span></div>
          </div>
          <div>
            <p class="peq muted">Soma de 12 meses (R$) e reta de regressão</p>
            ${graficoLinhas({ series: [{ nome: 'Soma de 12 meses', valores: s.t.acum, cor: 'var(--s1)' }, { nome: 'Reta ajustada', valores: ajustada, cor: 'var(--muted)', tracejado: true }], rotulos: rot12, ymin: Math.floor((lim * 0.9) / 1e4) * 1e4, altura: 220 })}
          </div>
          <div>
            <p class="peq muted">Gasto mês a mês (R$)</p>
            ${graficoColunas({ valores: s.serie, rotulos: listaMeses.map(rotMes) })}
          </div>
          <p class="peq muted">Regressão linear por mínimos quadrados sobre a soma móvel de 12 meses: Ŷ = ${brlc(r.b0)} + ${brlc(r.b1)}·t.</p>
          ${s.natureza === 'Transporte escolar' ? '<div><button class="bt pri" data-acao="abrir-estudo">Abrir estudo de contratação</button></div>' : ''}
        </section>
      </div>`;
  }

  /* ------------------------------------------------------------ Alertas */
  function vAlertas() {
    const abertos = ALERTAS.filter((a) => !a.verificado).length;
    const a = ALERTAS[st.alertaSel] || ALERTAS[0];
    return `
      <div class="cab"><h2>Alertas</h2><p class="muted">${abertos} de ${ALERTAS.length} a verificar, do maior para o menor impacto</p></div>
      <div class="grade">
        <div class="alertas" role="list">${ALERTAS.map((x) => `
          <button class="alerta-item ${x.verificado ? 'verificado' : ''}" role="listitem" data-acao="alerta" data-i="${x.id}" aria-pressed="${x.id === a.id}">
            <span class="faixa" aria-hidden="true"></span>
            <span><span class="t">${TIPO[x.tipo]}</span><br><span class="peq">${esc(x.natureza)}, ${esc(x.unidade)}</span>${x.relacionado ? '<br><span class="peq muted">Ligado à duplicidade</span>' : ''}</span>
            <span class="num">${brlc(x.impacto)}${x.verificado ? '<br><span class="badge ok">Verificado</span>' : ''}</span>
          </button>`).join('')}
        </div>
        <section class="painel" aria-labelledby="h-alerta">${a ? detalheAlerta(a) : '<p>Nenhum alerta.</p>'}</section>
      </div>`;
  }

  function detalheAlerta(a) {
    let corpo = '';
    if (a.tipo === 'fracionamento') {
      corpo = `
        <div class="rolagem"><table><thead><tr><th>Data</th><th>Empenho</th><th>Fornecedor</th><th class="n">Valor</th></tr></thead><tbody>
          ${a.itens.map((e) => `<tr><td class="n">${dataBR(e.data)}</td><td class="mono">${e.id}</td><td>${esc(e.fornecedor)}</td><td class="n">${brl(e.valor)}</td></tr>`).join('')}
          <tr class="total"><td colspan="3">Soma das dispensas em ${ANO}</td><td class="n">${brl(a.total)}</td></tr>
          <tr><td colspan="3">Limite de dispensa em ${ANO} (Decreto nº 12.807/2025)</td><td class="n">${brl(a.limite)}</td></tr>
        </tbody></table></div>
        <p class="peq muted">Cada dispensa ficou abaixo do limite, mas a soma no exercício, para a mesma secretaria e objetos de mesma natureza, passou dele (Lei 14.133/2021, art. 75, II e §1º).</p>`;
    } else if (a.tipo === 'duplicidade') {
      corpo = `
        <div class="rolagem"><table><thead><tr><th>Data</th><th>Empenho</th><th>Descrição</th><th class="n">Valor</th></tr></thead><tbody>
          ${a.itens.map((e) => `<tr><td class="n">${dataBR(e.data)}</td><td class="mono">${e.id}</td><td>${esc(e.descricao)}</td><td class="n">${brl(e.valor)}</td></tr>`).join('')}
        </tbody></table></div>
        <p class="peq muted">Mesmo fornecedor (${esc(a.itens[0].fornecedor)}), mesmo valor até o centavo, com ${Math.round(a.dias)} dias de diferença.</p>`;
    } else if (a.tipo === 'atipico') {
      const e = a.itens[0];
      corpo = `
        <div class="kpis">
          <div class="kpi"><span class="rot">Empenho ${e.id}</span><span class="v">${brlc(e.valor)}</span><span class="d muted">${dataBR(e.data)}, ${esc(e.fornecedor)}</span></div>
          <div class="kpi"><span class="rot">Valor típico no mês</span><span class="v">${brlc(a.mediana)}</span><span class="d muted">${f(e.valor / a.mediana, 1)} vezes o típico</span></div>
        </div>
        <p class="peq muted">Escore z modificado: ${f(a.z, 1)} (limite 3,5).</p>`;
    } else if (a.tipo === 'mes') {
      const i = listaMeses.indexOf(a.mes);
      corpo = `
        <div class="kpis">
          <div class="kpi"><span class="rot">Gasto em ${rotMes(a.mes)}</span><span class="v">${brlc(a.real)}</span><span class="d sobe">${sinal(a.real / a.previsto - 1)} sobre o previsto</span></div>
          <div class="kpi"><span class="rot">Previsto pelo modelo</span><span class="v">${brlc(a.previsto)}</span><span class="d muted">limite superior ${brlc(a.limiteSuperior)}</span></div>
        </div>
        <div>
          ${legenda([{ nome: rotMes(a.mes), cor: 'var(--bad)' }, { nome: 'Outros meses', cor: 'var(--s1)' }, { nome: 'Previsto', traco: true, solido: true }, { nome: 'Limite superior', traco: true }])}
          ${graficoColunas({ valores: a.serie, rotulos: listaMeses.map(rotMes), destaque: i, marcas: [{ i, valor: a.previsto }, { i, valor: a.limiteSuperior, tracejado: true }] })}
        </div>
        ${a.relacionado ? `<p>O aumento deste mês inclui o possível pagamento em duplicidade de ${brl(a.relacionado.valor ?? a.relacionado.impacto)}. <button class="bt" data-acao="alerta" data-i="${a.relacionado.id}">Ver alerta de duplicidade</button></p>` : ''}`;
    }
    return `
      <div class="entre"><h3 id="h-alerta">${TIPO[a.tipo]}</h3><span class="num">${brlc(a.impacto)}</span></div>
      <p>${esc(a.natureza)}, ${esc(a.unidade)}</p>
      <p class="indicio">Indício a verificar. ${CONFERIR[a.tipo]}</p>
      ${corpo}
      <p class="peq muted">Método: ${esc(a.metodo)}</p>
      <div class="lin">
        <button class="bt ${a.verificado ? '' : 'pri'}" data-acao="verificar" data-i="${a.id}">${a.verificado ? 'Reabrir' : 'Marcar como verificado'}</button>
        ${a.natureza === 'Transporte escolar' ? '<button class="bt" data-acao="abrir-estudo">Abrir estudo de contratação</button>' : ''}
      </div>`;
  }

  /* ------------------------------------------------------------ Contratação (AHP) */
  const AHP_VIEWS = ['contratacao', 'votacao', 'resultado', 'calculo', 'justificativa'];
  const AHP_NOMES = ['Estudo', 'Votação', 'Resultado', 'Cálculo AHP', 'Justificativa'];
  const DESC = { 1: 'igual importância', 2: 'entre igual e moderada', 3: 'moderadamente mais importante', 4: 'entre moderada e forte', 5: 'mais importante', 6: 'entre forte e muito forte', 7: 'muito mais importante', 8: 'entre muito forte e extrema', 9: 'extremamente mais importante' };
  const curto = (n) => { const p = n.split(' '); return p[0] === 'Dona' ? p.slice(0, 2).join(' ') : p[0]; };

  function iniciarEstudo(id) {
    const cen = JSON.parse(JSON.stringify(ES.CENARIOS[id]));
    st.ahp = { id, cen, ativos: cen.decisores.map(() => true), votante: 0, sensK: null, sensPeso: null, calcSel: 'grupo' };
    const r = calc();
    let melhor = { k: 0, d: Infinity };
    cen.criterios.forEach((_, k) => {
      AHP.sensibilidade(r.grupo.pesos, r.prioridades, k, 200).viradas.forEach((v) => {
        const d = Math.abs(v.x - r.grupo.pesos[k]);
        if (d < melhor.d) melhor = { k, d };
      });
    });
    st.ahp.sensK = melhor.k;
  }
  const calc = () => ES.resolverCenario(AHP, st.ahp.cen, { decisoresAtivos: st.ahp.ativos });
  const nomesC = () => st.ahp.cen.criterios.map((c) => c.nome);
  const nomesA = () => st.ahp.cen.alternativas.map((a) => a.nome);
  const sliderParaValor = (s) => (s < 0 ? 1 - s : 1 / (1 + s));
  const valorParaSlider = (v) => (v >= 1 ? -(Math.round(v) - 1) : Math.round(1 / v) - 1);
  function leitura(i, j, v) {
    const C = nomesC();
    if (Math.abs(v - 1) < 1e-9) return `<b>${esc(C[i])}</b> e <b>${esc(C[j])}</b> têm igual importância`;
    const [fav, outro, n] = v > 1 ? [C[i], C[j], Math.round(v)] : [C[j], C[i], Math.round(1 / v)];
    return `<b>${esc(fav)}</b> é ${DESC[n]} que ${esc(outro)} <span class="mono">(${n})</span>`;
  }
  const badgeCR = (cr) => `<span class="badge ${cr <= 0.1 ? 'ok' : 'bad'}">${cr <= 0.1 ? '' : 'Revisar: '}CR ${f(cr)}</span>`;

  function cabAHP(v) {
    const c = st.ahp.cen;
    return `
      <div class="entre">
        <div class="cab"><h2>Estudo de contratação</h2><p class="muted">${esc(c.titulo)}</p></div>
        <label for="estudo-sel" class="lin peq muted">Estudo
          <select id="estudo-sel">
            <option value="transporte" ${st.ahp.id === 'transporte' ? 'selected' : ''}>Transporte escolar rural</option>
            <option value="aula" ${st.ahp.id === 'aula' ? 'selected' : ''}>Exemplo da aula (validação)</option>
          </select></label>
      </div>
      <nav class="subnav" aria-label="Etapas do estudo">${AHP_VIEWS.map((h, i) => `<a href="#${h}" ${h === v ? 'aria-current="page"' : ''}><span>${i + 1}</span>${AHP_NOMES[i]}</a>`).join('')}</nav>`;
  }

  function vEstudo() {
    const c = st.ahp.cen;
    const r = calc();
    const temDados = c.alternativas.some((a) => a.custo != null);
    return `
      <section class="painel">
        <div class="cab"><h3>${esc(c.objetivo)}</h3><p class="muted">${esc(c.condominio)}, ${esc(minus(c.assembleia))}</p></div>
        <div class="hier">
          <div class="nivel"><span class="rot">Objetivo</span><div class="chips"><span class="tag obj">${esc(c.titulo)}</span></div></div>
          <div class="nivel"><span class="rot">Critérios</span><div class="chips">${c.criterios.map((cr, k) => `<span class="tag" title="${esc(cr.descricao)}"><span class="ponto" style="background:${corS(k)}"></span>${esc(cr.nome)} <span class="tipo">${cr.tipo === 'dado' ? 'dado da proposta' : 'par a par'}</span></span>`).join('')}</div></div>
          <div class="nivel"><span class="rot">Alternativas</span><div class="chips">${c.alternativas.map((a) => `<span class="tag">${esc(a.nome)}</span>`).join('')}</div></div>
        </div>
        <p class="muted peq">${AHP.pares(c.criterios.length).length} comparações por participante: (n² − n)/2, com n = ${c.criterios.length}.</p>
      </section>
      <div class="grade">
        <section class="painel"><h3>Critérios</h3>
          <div class="rolagem"><table><tbody>${c.criterios.map((cr, k) => `<tr><td><span class="lin"><span class="ponto" style="background:${corS(k)}"></span><b>${esc(cr.nome)}</b></span></td><td>${esc(cr.descricao)}</td></tr>`).join('')}</tbody></table></div>
        </section>
        ${temDados ? `<section class="painel"><h3>Alternativas</h3>
          <div class="rolagem"><table><thead><tr><th>Solução</th><th class="n">Custo em 5 anos</th><th class="n">Início</th></tr></thead>
          <tbody>${c.alternativas.map((a) => `<tr><td><b>${esc(a.nome)}</b><br><span class="peq muted">${esc(a.nota)}</span></td><td class="n">R$ ${f(a.custo, 2)} mi</td><td class="n">${a.prazo} dias</td></tr>`).join('')}</tbody></table></div>
        </section>` : ''}
      </div>
      <section class="painel"><h3>Participantes</h3>
        <div class="pessoas">${c.decisores.map((d, i) => `
          <div class="pessoa"><b>${esc(d.nome)}</b><span class="muted">${esc(d.papel)}</span>
            <div class="lin">${badgeCR(r.individuais[i].cr)}</div>
            <div><button class="bt" data-acao="ver-voto" data-i="${i}">Ver votação</button></div></div>`).join('')}
        </div>
      </section>`;
  }

  function vVotacao() {
    const c = st.ahp.cen;
    const d = c.decisores[st.ahp.votante];
    return `
      <div class="lin" role="group" aria-label="Escolher participante">${c.decisores.map((p, i) => `
        <button class="bt" data-acao="votante" data-i="${i}" aria-pressed="${i === st.ahp.votante}">${esc(curto(p.nome))} (${esc(minus(p.papel))})</button>`).join('')}
      </div>
      <div class="grade">
        <div class="celular" aria-label="Votação de ${esc(d.nome)}">
          <span class="barra" aria-hidden="true"></span>
          <div><b>${esc(c.titulo)}</b><p class="muted">O que pesa mais para você?</p></div>
          ${AHP.pares(c.criterios.length).map(([i, j]) => {
            const v = d.julgamentos[`${i}-${j}`];
            return `<div class="q">
              <div class="lados"><span>${esc(c.criterios[i].nome)}</span><span>${esc(c.criterios[j].nome)}</span></div>
              <input type="range" min="-8" max="8" step="1" id="q-${i}-${j}" data-par="${i}-${j}" value="${valorParaSlider(v)}" aria-label="${esc(c.criterios[i].nome)} contra ${esc(c.criterios[j].nome)}">
              <div class="leitura" id="l-${i}-${j}">${leitura(i, j, v)}</div>
            </div>`;
          }).join('')}
        </div>
        <section class="painel" id="voto-lado" aria-live="polite"></section>
      </div>`;
  }
  function ladoVoto() {
    const el = document.getElementById('voto-lado');
    if (!el) return;
    const c = st.ahp.cen;
    const r = calc();
    const a = r.individuais[st.ahp.votante];
    const s = r.sintesesIndividuais[st.ahp.votante];
    const nome = curto(c.decisores[st.ahp.votante].nome);
    const diag = a.consistente ? [] : AHP.diagnosticarInconsistencia(a, 2);
    const C = nomesC();
    el.innerHTML = `
      <h3>Pesos de ${esc(nome)}</h3>
      <div class="barras">${a.pesos.map((w, k) => `<div class="barra-l"><span>${esc(C[k])}</span><span class="trilho"><i style="width:${(w * 100).toFixed(1)}%;background:${corS(k)}"></i></span><span class="num">${pct(w)}</span></div>`).join('')}</div>
      <div class="lin">${badgeCR(a.cr)}</div>
      ${a.consistente
        ? `<div class="caixa ok"><span>Preferida de ${esc(nome)}: <b>${esc(nomesA()[s.ranking[0].indice])}</b> (${pct(s.ranking[0].valor)})</span></div>`
        : `<div class="caixa bad"><b>As respostas se contradizem (CR acima de 0,10).</b>
            ${diag.map((p) => `<span>Em <b>${esc(C[p.i])} × ${esc(C[p.j])}</b> a resposta foi <span class="mono">${AHP.formatarJulgamento(p.atual)}</span>, mas as outras respostas indicam algo perto de <span class="mono">${AHP.formatarJulgamento(p.sugerido)}</span>.
              <button class="bt" data-acao="sugestao" data-par="${p.i}-${p.j}" data-v="${p.sugerido}">Usar ${AHP.formatarJulgamento(p.sugerido)}</button></span>`).join('')}
          </div>`}
      <div class="lin"><button class="bt" data-acao="incoerente">Simular uma resposta contraditória</button><button class="bt" data-acao="restaurar">Restaurar votos</button></div>`;
  }

  const celula = (w, k, forte) => `<td class="n celbar"><i style="width:${(w * 100).toFixed(1)}%;background:${corS(k)}"></i><span${forte ? ' style="font-weight:600"' : ''}>${pct(w)}</span></td>`;
  function vResultado() {
    const c = st.ahp.cen;
    const r = calc();
    const A = nomesA();
    const C = nomesC();
    const [p1, p2] = r.sintese.ranking;
    const grupo = c.decisores.length > 1;
    return `
      <section class="painel">
        <div class="vencedor">
          <div class="cab"><span class="muted peq">Solução recomendada pelo grupo</span><span class="grande">${esc(A[p1.indice])}</span></div>
          <div class="cab"><span class="muted peq">Pontuação</span><span class="num">${pct(p1.valor)}</span></div>
          <div class="cab"><span class="muted peq">Vantagem sobre ${esc(A[p2.indice])}</span><span class="num">${f((p1.valor - p2.valor) * 100, 1)} p.p.</span></div>
          <div class="cab"><span class="muted peq">Consistência do grupo</span><span>${badgeCR(r.grupo.cr)}</span></div>
        </div>
        ${grupo ? `<div class="lin" role="group" aria-label="Quem entra na média do grupo"><span class="muted">Média geométrica de:</span>${c.decisores.map((d, i) => `<button class="bt" data-acao="ativo" data-i="${i}" aria-pressed="${st.ahp.ativos[i]}">${esc(curto(d.nome))} (${esc(minus(d.papel))})</button>`).join('')}</div>` : ''}
      </section>
      <div class="grade">
        <section class="painel" aria-labelledby="h-rank">
          <h3 id="h-rank">Ranking</h3>
          <div class="barras">${r.sintese.ranking.map(({ indice, valor }) => `
            <div class="rk"><span>${esc(A[indice])}</span>
              <span class="pilha" data-dica="${esc(A[indice] + '\n' + C.map((n, k) => `${n}: ${pct(r.sintese.contribuicoes[indice][k])}`).join('\n'))}">${r.sintese.contribuicoes[indice].map((v, k) => `<i style="width:${((v / p1.valor) * 100).toFixed(2)}%;background:${corS(k)}"></i>`).join('')}</span>
              <span class="num">${pct(valor)}</span></div>`).join('')}
          </div>
          ${legenda(C.map((n, k) => ({ nome: `${n} ${pct(r.grupo.pesos[k], 0)}`, cor: corS(k) })))}
        </section>
        <section class="painel" aria-labelledby="h-pesos">
          <h3 id="h-pesos">Pesos por participante</h3>
          <div class="rolagem"><table>
            <thead><tr><th>Critério</th>${c.decisores.map((d) => `<th class="n">${esc(curto(d.nome))}</th>`).join('')}${grupo ? '<th class="n">Grupo</th>' : ''}</tr></thead>
            <tbody>${C.map((n, k) => `<tr><td>${esc(n)}</td>${r.individuais.map((a) => celula(a.pesos[k], k)).join('')}${grupo ? celula(r.grupo.pesos[k], k, true) : ''}</tr>`).join('')}
              <tr class="total"><td>Preferida</td>${r.sintesesIndividuais.map((s) => `<td class="n">${esc(A[s.ranking[0].indice])}</td>`).join('')}${grupo ? `<td class="n">${esc(A[p1.indice])}</td>` : ''}</tr>
            </tbody></table></div>
        </section>
      </div>
      <section class="painel" aria-labelledby="h-sens">
        <h3 id="h-sens">Análise de sensibilidade</h3>
        <div class="sens-ctl">
          <label for="sens-crit">Critério
            <select id="sens-crit">${C.map((n, k) => `<option value="${k}" ${k === st.ahp.sensK ? 'selected' : ''}>${esc(n)} (hoje ${pct(r.grupo.pesos[k], 1)})</option>`).join('')}</select></label>
          <label for="sens-peso">Peso simulado: <b id="sens-val"></b><input type="range" id="sens-peso" min="0" max="100" step="1"></label>
        </div>
        <div id="sens-graf" class="rolagem"></div>
        <ul class="conclusoes" id="sens-txt"></ul>
      </section>`;
  }
  function desenharSens() {
    const el = document.getElementById('sens-graf');
    if (!el) return;
    const r = calc();
    const A = nomesA();
    const C = nomesC();
    const k = st.ahp.sensK;
    const atual = r.grupo.pesos[k];
    if (st.ahp.sensPeso == null) st.ahp.sensPeso = atual;
    const { curvas, viradas } = AHP.sensibilidade(r.grupo.pesos, r.prioridades, k, 100);
    const W = Math.max(560, el.clientWidth), H = 280, m = { l: 44, r: 150, t: 16, b: 40 };
    const ymax = Math.ceil(Math.max(...curvas.flatMap((c) => c.pontuacoes)) * 10) / 10;
    const X = (x) => m.l + x * (W - m.l - m.r);
    const Y = (y) => H - m.b - (y / ymax) * (H - m.t - m.b);
    let s = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Pontuação de cada alternativa conforme o peso de ${esc(C[k])}">`;
    for (let y = 0; y <= ymax + 1e-9; y += 0.1) s += `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(y)}" y2="${Y(y)}" stroke="var(--grid)"/><text x="${m.l - 6}" y="${Y(y) + 4}" text-anchor="end">${Math.round(y * 100)}%</text>`;
    for (let x = 0; x <= 1.0001; x += 0.2) s += `<text x="${X(x)}" y="${H - m.b + 16}" text-anchor="middle">${Math.round(x * 100)}%</text>`;
    s += `<text x="${(m.l + W - m.r) / 2}" y="${H - 6}" text-anchor="middle">peso de ${esc(C[k])}</text>`;
    A.forEach((_, a) => { s += `<polyline points="${curvas.map((c) => `${X(c.x).toFixed(1)},${Y(c.pontuacoes[a]).toFixed(1)}`).join(' ')}" fill="none" stroke="${corS(a)}" stroke-width="2"/>`; });
    const fim = curvas[curvas.length - 1].pontuacoes.map((v, a) => ({ a, y: Y(v) })).sort((p, q) => p.y - q.y);
    for (let i = 1; i < fim.length; i++) if (fim[i].y - fim[i - 1].y < 15) fim[i].y = fim[i - 1].y + 15;
    fim.forEach(({ a, y }) => { s += `<circle cx="${X(1)}" cy="${Y(curvas[curvas.length - 1].pontuacoes[a])}" r="4" fill="${corS(a)}" stroke="var(--surface)" stroke-width="2"/><text class="rot-serie" x="${X(1) + 10}" y="${y + 4}">${esc(A[a])}</text>`; });
    s += `<line x1="${X(atual)}" x2="${X(atual)}" y1="${m.t}" y2="${H - m.b}" stroke="var(--muted)" stroke-dasharray="4 4"/><text x="${X(atual) + 4}" y="${m.t + 10}">hoje</text>`;
    s += `<line x1="${X(st.ahp.sensPeso)}" x2="${X(st.ahp.sensPeso)}" y1="${m.t}" y2="${H - m.b}" stroke="var(--fg)" stroke-width="1.5"/>`;
    viradas.forEach((v) => {
      const y = AHP.sintetizar(AHP.reponderar(r.grupo.pesos, k, v.x), r.prioridades).pontuacoes[v.para];
      s += `<circle cx="${X(v.x)}" cy="${Y(y)}" r="5" fill="var(--surface)" stroke="var(--fg)" stroke-width="2" data-dica="${esc(`Ponto de virada: ${pct(v.x, 1)}`)}"/>`;
    });
    el.innerHTML = s + '</svg>';
    const sim = AHP.sintetizar(AHP.reponderar(r.grupo.pesos, k, st.ahp.sensPeso), r.prioridades);
    document.getElementById('sens-val').textContent = pct(st.ahp.sensPeso, 0);
    const sl = document.getElementById('sens-peso');
    if (document.activeElement !== sl) sl.value = Math.round(st.ahp.sensPeso * 100);
    const frases = viradas.map((v) => (v.x > atual
      ? `Se <b>${esc(C[k])}</b> pesar mais de <b>${pct(v.x, 0)}</b>, <b>${esc(A[v.para])}</b> passa à frente de ${esc(A[v.de])}.`
      : `Se <b>${esc(C[k])}</b> pesar menos de <b>${pct(v.x, 0)}</b>, <b>${esc(A[v.de])}</b> passa à frente de ${esc(A[v.para])}.`));
    if (!frases.length) frases.push(`Nenhum peso de <b>${esc(C[k])}</b> troca a solução líder.`);
    frases.push(`Com ${esc(C[k])} em ${pct(st.ahp.sensPeso, 0)}: ${sim.ranking.map((x) => `${esc(A[x.indice])} ${pct(x.valor)}`).join(', ')}.`);
    document.getElementById('sens-txt').innerHTML = frases.map((t) => `<li>${t}</li>`).join('');
  }

  function vCalculo() {
    const c = st.ahp.cen;
    const opcoes = [['grupo', c.decisores.length > 1 ? 'Critérios: grupo (média geométrica)' : `Critérios: ${c.decisores[0].nome}`]];
    if (c.decisores.length > 1) c.decisores.forEach((d, i) => opcoes.push([`dec-${i}`, `Critérios: ${d.nome} (${minus(d.papel)})`]));
    c.criterios.forEach((cr, k) => opcoes.push([`alt-${k}`, `Alternativas no critério ${cr.nome}`]));
    if (!opcoes.some(([v]) => v === st.ahp.calcSel)) st.ahp.calcSel = 'grupo';
    return `
      <p class="muted">Mesmo procedimento dos slides da Semana 09.</p>
      <label for="calc-sel" class="lin"><span class="muted">Matriz</span>
        <select id="calc-sel" style="flex:1 1 260px">${opcoes.map(([v, t]) => `<option value="${v}" ${v === st.ahp.calcSel ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
      <div id="calc-corpo" style="display:grid;gap:20px"></div>`;
  }
  function corpoCalculo() {
    const el = document.getElementById('calc-corpo');
    if (!el) return;
    const r = calc();
    const c = st.ahp.cen;
    const sel = st.ahp.calcSel;
    let an, rot;
    if (sel === 'grupo') { an = r.grupo; rot = nomesC(); }
    else if (sel.startsWith('dec-')) { an = r.individuais[+sel.slice(4)]; rot = nomesC(); }
    else {
      const k = +sel.slice(4);
      const l = r.locais[k];
      rot = nomesA();
      if (l.tipo === 'dado') {
        const cr = c.criterios[k];
        const inv = l.valores.map((v) => 1 / v);
        el.innerHTML = `<section class="painel passo"><h3><span class="num">dado</span>Critério quantitativo: ${esc(cr.nome)} (${esc(cr.unidade)})</h3>
          <p class="muted">Menor é melhor: a prioridade é 1/valor, normalizada para somar 1.</p>
          <div class="rolagem"><table><thead><tr><th>Alternativa</th><th class="n">Valor</th><th class="n">1 / valor</th><th class="n">Prioridade</th></tr></thead><tbody>
          ${rot.map((n, a) => `<tr><td>${esc(n)}</td><td class="n">${String(l.valores[a]).replace('.', ',')}</td><td class="n">${f(inv[a], 4)}</td><td class="n dest">${f(l.pesos[a])}</td></tr>`).join('')}
          <tr class="total"><td>Total</td><td></td><td class="n">${f(AN.soma(inv), 4)}</td><td class="n">1,000</td></tr></tbody></table></div></section>`;
        return;
      }
      an = l;
    }
    const n = an.n;
    const cab = `<tr><th></th>${rot.map((x) => `<th class="n">${esc(x)}</th>`).join('')}`;
    const inteiros = sel !== 'grupo' || c.decisores.length === 1;
    const cel = (v) => (inteiros ? AHP.formatarJulgamento(v) : f(v));
    const somaR = an.razoes.reduce((s, v) => s + v, 0);
    el.innerHTML = `
      <section class="painel passo"><h3><span class="num">1</span>Matriz de comparação par a par</h3>
        <p class="muted">${inteiros ? 'Escala de Saaty. Abaixo da diagonal ficam as recíprocas.' : 'Média geométrica dos julgamentos dos participantes ativos.'}</p>
        <div class="rolagem"><table><thead>${cab}</tr></thead><tbody>
          ${an.matriz.map((l, i) => `<tr><td><b>${esc(rot[i])}</b></td>${l.map((v) => `<td class="n">${cel(v)}</td>`).join('')}</tr>`).join('')}
          <tr class="total"><td>Soma da coluna</td>${an.somaColunas.map((v) => `<td class="n">${f(v)}</td>`).join('')}</tr></tbody></table></div></section>
      <section class="painel passo"><h3><span class="num">2</span>Normalização e vetor de prioridades</h3>
        <p class="muted">Cada valor dividido pela soma da coluna; o peso é a média da linha.</p>
        <div class="rolagem"><table><thead>${cab}<th class="n">Prioridade</th></tr></thead><tbody>
          ${an.normalizada.map((l, i) => `<tr><td><b>${esc(rot[i])}</b></td>${l.map((v) => `<td class="n">${f(v)}</td>`).join('')}<td class="n dest">${f(an.pesos[i])}</td></tr>`).join('')}
        </tbody></table></div></section>
      <section class="painel passo"><h3><span class="num">3</span>Verificação de consistência</h3>
        <div class="rolagem"><table><thead><tr><th></th><th class="n">Soma ponderada (A·w)</th><th class="n">Prioridade (w)</th><th class="n">Razão</th></tr></thead><tbody>
          ${rot.map((x, i) => `<tr><td><b>${esc(x)}</b></td><td class="n">${f(an.somaPonderada[i])}</td><td class="n">${f(an.pesos[i])}</td><td class="n">${f(an.razoes[i])}</td></tr>`).join('')}
          <tr class="total"><td>Total</td><td></td><td></td><td class="n">${f(somaR)}</td></tr></tbody></table></div>
        <div class="formula">λmax = ${f(somaR)} / ${n} = ${f(an.lambdaMax)}</div>
        <div class="formula">CI = (λmax − n) / (n − 1) = (${f(an.lambdaMax)} − ${n}) / ${n - 1} = ${f(an.ci)}</div>
        <div class="formula">CR = CI / RI = ${f(an.ci)} / ${f(an.ri, 2)} = ${f(an.cr)} ${an.cr <= 0.1 ? '≤ 0,10, consistente' : '> 0,10, revisar julgamentos'}</div>
      </section>`;
  }

  function textoJustificativa() {
    const c = st.ahp.cen;
    const r = calc();
    const A = nomesA();
    const C = nomesC();
    const L = [];
    L.push('Levantamento de mercado e justificativa da solução');
    L.push(`${c.condominio}, ${minus(c.assembleia)}`);
    L.push('');
    L.push(`Problema: ${c.objetivo}.`);
    L.push('Fundamento: Lei 14.133/2021, art. 18, §1º, V.');
    L.push('Alternativas analisadas:');
    c.alternativas.forEach((a) => L.push(a.custo != null ? `- ${a.nome}: custo estimado de R$ ${f(a.custo, 2)} milhões em 5 anos, início em ${a.prazo} dias. ${a.nota}.` : `- ${a.nome}`));
    L.push('Método:');
    L.push('Processo de Análise Hierárquica (AHP), com comparações par a par na escala de Saaty, agregação dos julgamentos por média geométrica e razão de consistência máxima de 0,10.');
    L.push('Participantes:');
    c.decisores.forEach((d, i) => { if (st.ahp.ativos[i]) L.push(`- ${d.nome}, ${minus(d.papel)} (CR ${f(r.individuais[i].cr)})`); });
    L.push(`Pesos dos critérios definidos pelo grupo (CR ${f(r.grupo.cr)}):`);
    C.forEach((n, k) => L.push(`- ${n}: ${pct(r.grupo.pesos[k])}`));
    L.push('Resultado:');
    r.sintese.ranking.forEach((x, p) => L.push(`- ${p + 1}º ${A[x.indice]}, ${pct(x.valor)}`));
    L.push('Análise de sensibilidade:');
    let algum = false;
    C.forEach((n, k) => AHP.sensibilidade(r.grupo.pesos, r.prioridades, k, 200).viradas.forEach((v) => {
      algum = true;
      L.push(v.x > r.grupo.pesos[k] ? `- Se ${n} pesasse mais de ${pct(v.x, 0)}, ${A[v.para]} passaria à frente de ${A[v.de]}.` : `- Se ${n} pesasse menos de ${pct(v.x, 0)}, ${A[v.de]} passaria à frente de ${A[v.para]}.`);
    }));
    if (!algum) L.push('- Nenhuma variação isolada de peso troca a solução líder.');
    L.push('Conclusão:');
    L.push(`Pelos critérios e pesos acima, a solução mais vantajosa é ${A[r.sintese.ranking[0].indice]}. A decisão cabe à autoridade competente.`);
    L.push('Documento gerado pelo protótipo Erário com dados fictícios.');
    return L.join('\n');
  }
  function vJustificativa() {
    const L = textoJustificativa().split('\n');
    let html = '', lista = false;
    L.slice(3).forEach((l) => {
      if (l.startsWith('- ')) { if (!lista) { html += '<ul>'; lista = true; } html += `<li>${esc(l.slice(2))}</li>`; return; }
      if (lista) { html += '</ul>'; lista = false; }
      if (!l) return;
      if (/:$/.test(l)) html += `<h3>${esc(l.slice(0, -1))}</h3>`;
      else if (l.startsWith('Documento gerado')) html += `<p class="nota">${esc(l)}</p>`;
      else html += `<p>${esc(l)}</p>`;
    });
    if (lista) html += '</ul>';
    return `
      <div class="lin"><button class="bt pri" data-acao="copiar">Copiar texto</button><span class="muted" id="copiado" role="status"></span></div>
      <article class="doc" id="doc-texto"><header><h2>${esc(L[0])}</h2><span class="muted">${esc(L[1])}</span></header>${html}</article>`;
  }

  /* ------------------------------------------------------------ rotas */
  const VIEWS = ['painel', 'despesas', 'tendencias', 'alertas', ...AHP_VIEWS];
  const rota = () => { const h = location.hash.slice(1); return VIEWS.includes(h) ? h : 'painel'; };
  function render() {
    GRAFS = [];
    const v = rota();
    const topo = AHP_VIEWS.includes(v) ? 'contratacao' : v;
    document.querySelectorAll('.menu a').forEach((a) => (a.getAttribute('href') === '#' + topo ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
    const n = ALERTAS.filter((a) => !a.verificado).length;
    const cont = document.getElementById('n-alertas');
    cont.textContent = n;
    cont.hidden = n === 0;
    if (AHP_VIEWS.includes(v)) {
      if (!st.ahp) iniciarEstudo('transporte');
      const corpo = { contratacao: vEstudo, votacao: vVotacao, resultado: vResultado, calculo: vCalculo, justificativa: vJustificativa }[v]();
      app.innerHTML = cabAHP(v) + corpo;
      if (v === 'votacao') ladoVoto();
      if (v === 'resultado') desenharSens();
      if (v === 'calculo') corpoCalculo();
    } else {
      app.innerHTML = { painel: vPainel, despesas: vDespesas, tendencias: vTendencias, alertas: vAlertas }[v]();
    }
    desenharGraficos();
    esconderDica();
  }
  let tRes;
  window.addEventListener('resize', () => { clearTimeout(tRes); tRes = setTimeout(() => { desenharGraficos(); if (rota() === 'resultado') desenharSens(); }, 150); });

  /* ------------------------------------------------------------ dicas (hover e foco) */
  const dica = document.getElementById('dica');
  function mostrarDica(alvo, x, y) {
    dica.textContent = alvo.getAttribute('data-dica');
    dica.hidden = false;
    const w = dica.offsetWidth, h = dica.offsetHeight;
    dica.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, x + 14)) + 'px';
    dica.style.top = Math.max(8, y - h - 12 < 8 ? y + 18 : y - h - 12) + 'px';
  }
  function esconderDica() { dica.hidden = true; }
  document.addEventListener('pointermove', (e) => {
    const alvo = e.target.closest && e.target.closest('[data-dica]');
    if (alvo) mostrarDica(alvo, e.clientX, e.clientY); else esconderDica();
  });
  document.addEventListener('focusin', (e) => {
    const alvo = e.target.closest && e.target.closest('[data-dica]');
    if (alvo) { const b = alvo.getBoundingClientRect(); mostrarDica(alvo, b.left, b.top); }
  });
  document.addEventListener('focusout', esconderDica);
  const css = document.createElement('style');
  css.textContent = '.graf .hit{fill:var(--fg);fill-opacity:0}.graf .hit:hover{fill-opacity:.06}';
  document.head.appendChild(css);

  /* ------------------------------------------------------------ eventos */
  app.addEventListener('input', (e) => {
    const t = e.target;
    if (t.dataset.par && t.type === 'range') {
      const v = sliderParaValor(+t.value);
      const [i, j] = t.dataset.par.split('-').map(Number);
      st.ahp.cen.decisores[st.ahp.votante].julgamentos[t.dataset.par] = v;
      document.getElementById(`l-${i}-${j}`).innerHTML = leitura(i, j, v);
      ladoVoto();
    } else if (t.id === 'sens-peso') {
      st.ahp.sensPeso = +t.value / 100;
      desenharSens();
    }
  });
  app.addEventListener('change', (e) => {
    const t = e.target;
    const d = st.desp;
    if (t.id.startsWith('f-')) {
      const k = t.id.slice(2);
      if (k === 'grupo') d.grupo = t.value;
      else d.filtro[k] = t.value;
      if (d.filtro.de > d.filtro.ate) [d.filtro.de, d.filtro.ate] = [d.filtro.ate, d.filtro.de];
      render();
    }
    if (t.id === 'estudo-sel') { iniciarEstudo(t.value); render(); }
    if (t.id === 'sens-crit') { st.ahp.sensK = +t.value; st.ahp.sensPeso = null; desenharSens(); }
    if (t.id === 'calc-sel') { st.ahp.calcSel = t.value; corpoCalculo(); }
  });
  app.addEventListener('click', (e) => {
    const b = e.target.closest('[data-acao]');
    if (!b) return;
    const acao = b.dataset.acao;
    const i = +b.dataset.i;
    const d = st.desp;
    switch (acao) {
      case 'drill': d.filtro[b.dataset.dim] = b.dataset.chave; d.grupo = PROXIMA[b.dataset.dim] || 'mes'; render(); break;
      case 'tirar-filtro': d.filtro[b.dataset.dim] = ''; render(); break;
      case 'serie': st.serieSel = b.dataset.chave; render(); break;
      case 'ir-serie': st.serieSel = b.dataset.chave; location.hash = 'tendencias'; break;
      case 'alerta': st.alertaSel = i; render(); break;
      case 'ir-alerta': st.alertaSel = i; location.hash = 'alertas'; break;
      case 'verificar': ALERTAS[i].verificado = !ALERTAS[i].verificado; render(); break;
      case 'abrir-estudo': iniciarEstudo('transporte'); location.hash = 'contratacao'; break;
      case 'ver-voto': st.ahp.votante = i; location.hash = 'votacao'; break;
      case 'votante': st.ahp.votante = i; render(); break;
      case 'ativo':
        if (st.ahp.ativos[i] && st.ahp.ativos.filter(Boolean).length === 1) return;
        st.ahp.ativos[i] = !st.ahp.ativos[i]; st.ahp.sensPeso = null; render(); break;
      case 'sugestao': st.ahp.cen.decisores[st.ahp.votante].julgamentos[b.dataset.par] = +b.dataset.v; render(); break;
      case 'incoerente': {
        const jj = st.ahp.cen.decisores[st.ahp.votante].julgamentos;
        const par = Object.keys(jj).sort((x, y) => Math.abs(Math.log(jj[y])) - Math.abs(Math.log(jj[x])))[0];
        jj[par] = jj[par] >= 1 ? 1 / 7 : 7; // inverte com força a resposta mais marcada
        render(); break;
      }
      case 'restaurar':
        st.ahp.cen.decisores[st.ahp.votante].julgamentos = JSON.parse(JSON.stringify(ES.CENARIOS[st.ahp.id].decisores[st.ahp.votante].julgamentos));
        render(); break;
      case 'copiar': {
        const aviso = document.getElementById('copiado');
        const selecionar = () => {
          const sel = window.getSelection();
          const rng = document.createRange();
          rng.selectNodeContents(document.getElementById('doc-texto'));
          sel.removeAllRanges(); sel.addRange(rng);
          aviso.textContent = 'Texto selecionado. Use Ctrl+C para copiar.';
        };
        try { navigator.clipboard.writeText(textoJustificativa()).then(() => { aviso.textContent = 'Texto copiado.'; }, selecionar); } catch (_) { selecionar(); }
        break;
      }
    }
  });
  window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });
  render();
})();
