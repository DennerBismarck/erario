/* eslint-disable @typescript-eslint/no-require-imports */
// Vídeo de demonstração (o Playwright grava a janela). Precisa do sistema rodando e de playwright-core.
// Uso: CH=<chromium> SENHA=<senha do gestor> [BASE=url] [MUN=nome] node scripts/video.cjs <caminho do playwright-core> <pasta do vídeo> <planilha CSV de exemplo>
const { chromium } = require(process.argv[2]);
const B = process.env.BASE || 'http://127.0.0.1:3107';
const DIR = process.argv[3];
const CSV = process.argv[4];
const MUN = process.env.MUN || 'Caicó'; // nome do município nas legendas

async function legenda(p, texto) {
  await p.evaluate((t) => {
    let el = document.getElementById('legenda-video');
    if (!el) {
      el = document.createElement('div');
      el.id = 'legenda-video';
      el.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:9999;background:rgba(18,33,42,.92);color:#fff;font:600 18px Inter,system-ui,sans-serif;padding:12px 20px;border-radius:10px;max-width:80%;text-align:center;box-shadow:0 8px 24px rgba(0,0,0,.25)';
      document.body.appendChild(el);
    }
    el.textContent = t;
  }, texto);
}
const pausa = (p, ms) => p.waitForTimeout(ms);
async function rolar(p, total = 1200, passos = 6) { for (let i = 0; i < passos; i++) { await p.mouse.wheel(0, total / passos); await pausa(p, 450); } }
async function ir(p, url, texto, espera = 2200) { await p.goto(B + url, { waitUntil: 'networkidle' }); await legenda(p, texto); await pausa(p, espera); }
async function comoLer(p, texto) { const s = await p.$('.como-ler'); if (s) { await s.scrollIntoViewIfNeeded(); await legenda(p, texto); await pausa(p, 3200); } }
// nomes de credores não aparecem no vídeo
const ocultarCredores = (p) => p.evaluate(() => {
  document.querySelectorAll('a.alerta-item .peq.muted').forEach((e) => { e.textContent = 'credor omitido no vídeo'; });
  document.querySelectorAll('section[aria-labelledby="h-alerta"] > p').forEach((e) => { e.textContent = e.textContent.replace(/, credor .*$/, ', credor omitido no vídeo'); });
});

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CH });
  const ctx = await b.newContext({ viewport: { width: 1366, height: 768 }, recordVideo: { dir: DIR, size: { width: 1366, height: 768 } } });
  const p = await ctx.newPage();

  await p.goto(B + '/login', { waitUntil: 'networkidle' });
  await legenda(p, `Erário: apoio à decisão sobre os gastos de ${MUN}/RN com dados abertos do TCE-RN`);
  await pausa(p, 3000);
  await p.type('#email', 'gestor@erario.local', { delay: 40 });
  await p.type('#senha', process.env.SENHA, { delay: 40 });
  await legenda(p, 'Login com perfis: gestor, controle interno e leitura');
  await pausa(p, 1200);
  await p.click('button[type=submit]');
  await p.waitForURL((u) => !u.pathname.startsWith('/login'));
  await p.waitForLoadState('networkidle');
  await legenda(p, 'Painel: gasto do ano, comparação com o ano anterior e projeção até dezembro');
  await pausa(p, 4000);
  await rolar(p, 700, 4);
  await legenda(p, 'Balanço com dotação, empenhado, liquidado e pago, e os pontos de maior impacto');
  await pausa(p, 2500);
  await comoLer(p, 'Toda página explica para que serve e o que cada indicador quer dizer');

  await ir(p, '/despesas?g=fornecedores&dim=categoria', 'Despesas: cubo OLAP com filtros e detalhamento (drill-down)', 3000);
  await p.click('.hb >> nth=0');
  await p.waitForLoadState('networkidle');
  await legenda(p, 'Clique numa categoria para ver os credores, depois os meses');
  await pausa(p, 3000);

  await ir(p, '/tendencias', 'Tendências: regressão sobre a soma de 12 meses (sem efeito da sazonalidade)', 4000);
  await comoLer(p, 'R², crescimento por mês e soma de 12 meses explicados na própria tela');

  await ir(p, '/alertas', 'Alertas: duplicidade, empenho atípico e mês acima do esperado', 1500);
  await ocultarCredores(p);
  await pausa(p, 1500);
  const primeiro = await p.$('a.alerta-item');
  if (primeiro) {
    await primeiro.click();
    await p.waitForLoadState('networkidle');
    await ocultarCredores(p);
    await legenda(p, 'Cada ponto mostra o modelo usado e pode ser marcado como verificado');
    await pausa(p, 3500);
  }

  await ir(p, '/dispensas', 'Dispensas de licitação informadas ao TCE-RN (Anexo 38)', 3000);
  await ir(p, '/comparativo', `Comparativo: ${MUN} e os municípios da mesma Região Imediata do IBGE, por habitante`, 3500);
  await rolar(p, 700, 4);
  await pausa(p, 1200);
  await ir(p, '/relatorio', 'Relatório mensal pronto para imprimir ou salvar em PDF', 3500);

  await ir(p, '/contratacao', 'Contratação com AHP: escolha da solução (ETP) e priorização do plano anual', 3000);
  const lista = await p.$$eval('a.pessoa', (x) => x.map((e) => [e.getAttribute('href'), e.querySelector('b').textContent]));
  const prior = lista.find((x) => x[1].includes('Plano'));
  const transp = lista.find((x) => x[1].includes('Transporte'));
  await ir(p, prior[0] + '?aba=resultado', 'Priorização: pesos por AHP e demandas que cabem no orçamento', 3000);
  await rolar(p, 700, 4);
  await pausa(p, 1800);
  await ir(p, transp[0] + '?aba=resultado', 'Resultado do grupo e análise de sensibilidade', 2500);
  await rolar(p, 900, 4);
  const sl = await p.$('#sens-peso');
  if (sl) { for (const v of ['40', '55', '70']) { await sl.fill(v); await pausa(p, 900); } }
  await legenda(p, 'Arraste o peso e veja a partir de quando a recomendação muda');
  await pausa(p, 2500);
  await ir(p, transp[0] + '?aba=calculo', 'Cálculo AHP passo a passo, como nos slides da disciplina', 3500);
  await ir(p, transp[0] + '?aba=estudo', 'Cada participante vota por um link próprio', 2000);
  const voto = await p.$eval('a[href^="/votar/"]', (e) => e.getAttribute('href'));
  await ir(p, voto, 'Votação: comparação par a par na escala de Saaty', 2500);
  const r = await p.$$('input[type=range]');
  await r[0].fill('8'); await pausa(p, 600); await r[1].fill('-8'); await pausa(p, 1200);
  await legenda(p, 'Respostas contraditórias: o sistema aponta a comparação incoerente');
  await pausa(p, 2500);
  for (let k = 0; k < 3 && (await p.$('.caixa.bad button')); k++) { await p.click('.caixa.bad button'); await pausa(p, 900); }
  await legenda(p, 'Com a sugestão aplicada, a consistência volta ao limite (CR ≤ 0,10)');
  await pausa(p, 2500);

  await ir(p, '/importar', 'Importação de planilha (XLSX ou CSV) para o que não está no portal', 2500);
  await p.setInputFiles('#i-arquivo', CSV);
  await p.click('text=Conferir');
  await p.waitForSelector('.kpis .kpi', { timeout: 20000 });
  await legenda(p, 'Prévia com erros por linha: nada é gravado até tudo estar certo');
  await pausa(p, 3500);

  await ir(p, '/classificacao', 'Conferência da classificação: taxa de acerto com intervalo de confiança', 3500);
  await legenda(p, `Erário: BI, regressão, séries temporais, mineração de dados e AHP com dados reais de ${MUN}`);
  await pausa(p, 3500);
  await ctx.close();
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
