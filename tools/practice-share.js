// Renders My game's link-preview image (1200 × 630 PNG) for snpetanque.com/practice (practice-landing) with Playwright:
//   node tools/practice-share.js        → public/practice-share.png
// It opens src/carreau.html, so the chart is the landing page's own sample chart (now, 4 weeks ago and the three level
// lines) in the site's colours and fonts. The image is static: run it again only if the chart's look changes.
const { chromium } = require('playwright'), path = require('path');
(async () => {
  const root = path.join(__dirname, '..'), out = path.join(root, 'public', 'practice-share.png');
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await p.goto('file://' + path.join(root, 'src', 'carreau.html')); await p.waitForTimeout(300);
  await p.evaluate(async () => {
    const C = window.__carreau, svg = C.prChartSvg(C.prSampleAreas('now'), C.prSampleAreas('old'), {});
    const logo = document.querySelector('header .brand svg')?.outerHTML || '';
    document.documentElement.dataset.theme = 'light';
    document.body.innerHTML = `<style>
      body{margin:0;background:var(--bg)}
      #card{width:1200px;height:630px;box-sizing:border-box;display:grid;grid-template-columns:600px 1fr;align-items:center;gap:24px;padding:28px 64px 28px 24px;background:var(--bg);color:var(--ink);overflow:hidden;position:relative}#card>div:nth-child(2){padding-top:70px}
      #card .pr-chart{width:600px;max-width:none;height:auto}
      #card .pr-c-lab text{font-size:14px}#card .pr-c-lab .pr-c-lv-n{font-size:16px}
      .eb{font-family:var(--display);font-weight:700;font-size:30px;letter-spacing:.14em;text-transform:uppercase;color:var(--accent)}
      h1{font-family:var(--display);font-weight:700;font-size:86px;line-height:.95;margin:12px 0 18px;letter-spacing:.005em}
      .ln{font-size:27px;line-height:1.35;color:var(--ink);margin:0 0 26px;max-width:470px}
      .lv{display:flex;flex-direction:column;gap:8px;font-size:21px;font-weight:600}.lv span{display:flex;align-items:center;gap:12px}.lv i{width:30px;border-top:3px solid}
      .br{position:absolute;right:64px;top:34px;display:flex;align-items:center;gap:12px;font-family:var(--display);font-weight:700;font-size:36px}
      .br svg{width:44px;height:44px}.br small{font-family:var(--body);font-weight:600;font-size:17px;letter-spacing:.14em;text-transform:uppercase;color:var(--muted)}
    </style><div id="card"><div>${svg}</div><div><div class="eb">My game</div><h1>Practise with purpose.</h1>
      <p class="ln">Short practice sessions, one tap per boule, and a chart that shows what to work on.</p>
      <div class="lv">${C.PRACTICE_LEVELS.map(l => `<span><i style="border-color:${l.colour}"></i>${l.name} · ${l.v.pointing}</span>`).join('')}</div></div>
      <div class="br">${logo}SN Pétanque<small>snpetanque.com/practice</small></div></div>`;
    await document.fonts.ready;
  });
  await p.locator('#card').screenshot({ path: out }); await b.close();
  console.log('wrote ' + path.relative(root, out));
})();
