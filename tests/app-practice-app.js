// My game as its own app (practice-app) in the local build: window.SN_APP = "mygame" set before the app starts, as the
// built /practice/ page does. Checks the My game-only header (no competition picker, tabs or New), the footer's link to the
// competitions, My game's own pages (landing without its Back, hub, guide), that any other address goes to the full site,
// that the full site (it has SN_EVENTS) sends #practice addresses to /practice/, the page in French, and phone width.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const errs = [];
  // a page in app mode, or as the full built site; navigations away are caught in window.__navs
  const open = async (init, hash = '') => {
    const c = await b.newContext({ viewport: { width: 390, height: 844 } });
    await c.addInitScript(init); await c.addInitScript(() => { window.__navs = []; window.__appGo = u => window.__navs.push(u); });
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message));
    await p.goto(process.env.APP_URL + hash); await p.waitForTimeout(400); return p;
  };
  const app = await open(() => { window.SN_PRACTICE = true; window.SN_APP = 'mygame'; });
  // a fake website layer: st is what state() returns
  const fake = (st, hash = '#practice') => app.evaluate(async ([st, hash]) => {
    const C = window.__carreau;
    C.S.practice = { state: () => st, sessions: () => [], save: async () => ({}), del: async () => {}, link() {}, unlink() {}, stopSessions() {} };
    location.hash = '#practice.how'; await new Promise(r => setTimeout(r, 80)); location.hash = hash; await new Promise(r => setTimeout(r, 300));
  }, [st, hash]);
  const step = (p, f) => p.evaluate(f).then(L => { L.forEach(l => console.log(l)); }, e => console.log('ERROR ' + e.message));
  const shot = async (name, themes = ['light']) => { for (const t of themes) { await app.evaluate(t => { document.documentElement.dataset.theme = t; }, t); await app.waitForTimeout(80); await app.screenshot({ path: `test-results/${name}-${t}.png`, fullPage: true }); }
    await app.evaluate(() => { document.documentElement.dataset.theme = 'light'; }); };
  const H = () => { window.q = s => document.querySelector(s); window.qa = s => [...document.querySelectorAll(s)]; window.txt = e => e ? e.textContent.replace(/\s+/g, ' ').trim() : null; };
  await app.evaluate(H);

  // no hash: My game's landing (not linked); the header and footer are My game's own
  await step(app, () => [`app mode: no hash opens ${location.hash} | My game page ${!!q(".pr-page")}`]);
  await fake({ on: true });
  await step(app, () => {
    const L = [];
    L.push(`app mode: header ${txt(q('.brand-name .mg-name'))} | competition picker ${!!q('.picker-btn')} | tabs ${q('#tabs').children.length > 0} | new button ${!!q('.new-t')}`);
    L.push(`app mode: header buttons ${qa('#tsel button').filter(x => x.offsetParent).map(x => x.dataset.act).join(',')} | small ${txt(q('.brand-name small'))} | home ${q('.brand .home').getAttribute('href')}`);
    L.push(`app mode: footer link ${txt(q('#foot .foot-app a')).replace(/\s*↗$/, '')} | Steve Noel line ${txt(q('#foot .memorial')) === 'In loving memory of Steve Noel'} | © line ${/^© 2026 Sam Blakey/.test(txt(q('#foot .memorial + div')))}`);
    const back = qa('.pr-page .btn').some(x => /^‹ Back$/.test(txt(x)));
    L.push(`app mode: landing true ${!!q('#pr-landing')} | landing back button ${back}`);
    L.push(`phone 390 landing: no sideways scroll ${document.documentElement.scrollWidth <= 390}`);
    return L; });
  await shot('practice-app-landing');
  // linked: the hub and a guide
  await fake({ name: 'Test Player', on: true, pid: 'pTEST' });
  await step(app, () => [`app mode: #practice hub ${!!q('#pr-linked')} | back button ${qa('.pr-page .btn').some(x => /^‹ Back$/.test(txt(x)))} | phone 390 hub: no sideways scroll ${document.documentElement.scrollWidth <= 390}`]);
  await shot('practice-app-hub', ['light', 'dark']);
  await fake({ name: 'Test Player', on: true, pid: 'pTEST' }, '#practice.point-ladder');
  await step(app, () => [`app mode: #practice.point-ladder guide ${q('#pr-guide')?.dataset.pr === 'point-ladder'} | back to My game ${qa('.pr-page a.btn').some(x => /All sessions/.test(txt(x)))} | navs ${window.__navs.length}`]);
  // any other address opens on the full site
  await step(app, async () => { const L = [];
    for (const h of ['#draw', '#admin', '#calendar']) { window.__navs = []; location.hash = h; await new Promise(r => setTimeout(r, 120)); L.push(`app mode: ${h} goes to ${window.__navs.join(',')}`); }
    location.hash = '#practice'; await new Promise(r => setTimeout(r, 200)); return L; });
  // in French: the header's My game and the footer link
  await app.evaluate(async () => { const btn = document.querySelector('[data-lang="fr"]'); if (btn) { document.querySelector('[data-act="lang-menu"]').click(); await new Promise(r => setTimeout(r, 80)); document.querySelector('[data-lang="fr"]').click(); } await new Promise(r => setTimeout(r, 1200)); });
  await step(app, () => [`app mode fr: header ${txt(q('.brand-name .mg-name'))} | small ${txt(q('.brand-name small'))} | footer link ${txt(q('#foot .foot-app a')).replace(/\s*↗$/, '')}`]);
  await app.evaluate(async () => { document.querySelector('[data-act="lang-menu"]').click(); await new Promise(r => setTimeout(r, 80)); document.querySelector('[data-lang="en"]').click(); await new Promise(r => setTimeout(r, 600)); });

  // the full built site: My game's addresses go to /practice/
  const site = await open(() => { window.SN_EVENTS = []; }, '#practice');
  await step(site, async () => { const a = window.__navs.join(','); window.__navs = []; location.hash = '#practice.point-ladder'; await new Promise(r => setTimeout(r, 150));
    const c = window.__navs.join(','); window.__navs = []; location.hash = '#calendar'; await new Promise(r => setTimeout(r, 150));
    return [`full site: #practice goes to ${a} | #practice.point-ladder goes to ${c} | #calendar stays ${window.__navs.length === 0}`, `full site: header ${document.querySelector('.brand-name').textContent.replace(/\s+/g, ' ').trim()} | footer link ${!!document.querySelector('#foot .foot-app')}`]; });
  // the local build (Claude artifact: no SN_EVENTS, no SN_APP) keeps My game in the page
  const local = await open(() => {}, '#practice');
  await step(local, () => [`local build: #practice stays ${window.__navs.length === 0 && location.hash === '#practice'} | page ${!!document.querySelector('.pr-page')}`]);

  console.log('errs', JSON.stringify(errs));
  await b.close();
})();
