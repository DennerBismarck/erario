/* eslint-disable @typescript-eslint/no-require-imports */
// Capturas de tela para o relatório e a proposta (relatorio/figuras/). Precisa do sistema rodando e de playwright-core.
// Uso: CH=<chromium> SENHA=<senha do gestor> node scripts/telas.cjs <caminho do playwright-core> ../relatorio/figuras [url]
const { chromium } = require(process.argv[2]);
const OUT = process.argv[3];
const B = process.argv[4] || 'http://127.0.0.1:3107';

(async () => {
  const b = await chromium.launch({ executablePath: process.env.CH });
  const ctx = await b.newContext({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1.5 });
  const p = await ctx.newPage();
  await p.goto(B + '/login', { waitUntil: 'networkidle' });
  await p.fill('#email', 'gestor@erario.local');
  await p.fill('#senha', process.env.SENHA);
  await p.click('button[type=submit]');
  await p.waitForURL((u) => !u.pathname.startsWith('/login'));
  const esconderDicas = () => p.addStyleTag({ content: '[role=tooltip], .dica { display: none !important; }' });

  // recorta da página inteira só a parte de cima até o seletor indicado (inclusive)
  async function tela(nome, url, ate, prep) {
    await p.goto(B + url, { waitUntil: 'networkidle' });
    await esconderDicas();
    if (prep) await prep();
    await p.waitForTimeout(400);
    const alvo = await p.$(ate);
    const caixa = alvo ? await alvo.boundingBox() : null;
    const altura = caixa ? Math.min(caixa.y + caixa.height + 16 + (await p.evaluate(() => window.scrollY)), 2400) : 768;
    await p.screenshot({ path: `${OUT}/${nome}.png`, fullPage: true, clip: { x: 0, y: 0, width: 1366, height: altura } });
    console.log(nome, Math.round(altura));
  }

  await tela('painel', '/', 'section[aria-labelledby="h-exec"]');
  await tela('despesas', '/despesas?g=fornecedores&dim=categoria', 'section[aria-labelledby="h-mm"]');
  await tela('tendencias', '/tendencias', 'section[aria-labelledby="h-serie"]');
  // alertas: prefere um "mês acima do esperado" (não cita credor) e oculta os nomes de credores da lista
  await p.goto(B + '/alertas', { waitUntil: 'networkidle' });
  const hrefMes = await p.$$eval('a.alerta-item', (as) => (as.find((a) => a.textContent.includes('Mês acima')) || as[0])?.getAttribute('href'));
  // recorta até o gráfico do detalhe: a tabela de empenhos abaixo dele pode ser longa
  await tela('alertas', hrefMes || '/alertas', 'section[aria-labelledby="h-alerta"] svg', async () => {
    await p.evaluate(() => {
      document.querySelectorAll('a.alerta-item .peq.muted').forEach((e) => { e.textContent = 'credor omitido na imagem'; });
      document.querySelectorAll('section[aria-labelledby="h-alerta"] > p').forEach((e) => { e.textContent = e.textContent.replace(/, credor .*$/, ', credor omitido na imagem'); });
    });
  });
  await tela('comparativo', '/comparativo', '.grade');
  const estudos = await (async () => { await p.goto(B + '/contratacao', { waitUntil: 'networkidle' }); return p.$$eval('a.pessoa', (x) => x.map((e) => [e.getAttribute('href'), e.querySelector('b').textContent])); })();
  const transp = estudos.find((x) => x[1].includes('Transporte'));
  await tela('resultado', transp[0] + '?aba=resultado', 'section[aria-labelledby="h-sens"]');
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
