// My game's landing page (practice-landing) in the local build, with a fake website layer for each case: not linked and
// switched on, not linked and switched off, and linked. Checks the sections, the sample chart (now, 4 weeks ago and the
// three level lines), its areas list, the scrolling buttons, the guides when not linked, the page in French, phone width,
// and the built dist/practice/index.html with its own link preview.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(process.env.APP_URL); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(300);
  // a fake website layer: st is what state() returns; link() links the device to "Test Player"
  const fake = (st, hash = '#practice') => p.evaluate(async ([st, hash]) => {
    const C = window.__carreau; let cur = st;
    C.S.practice = { state: () => cur, sessions: () => [], save: async () => ({}), del: async () => {}, async link() { cur = { name: 'Test Player', on: true, pid: 'pTEST' }; }, unlink() {}, stopSessions() {} };
    C.S.prArea = undefined; location.hash = '#'; await new Promise(r => setTimeout(r, 80)); location.hash = hash; await new Promise(r => setTimeout(r, 300));
  }, [st, hash]);
  const step = f => p.evaluate(f).then(L => { L.forEach(l => console.log(l)); }, e => console.log('ERROR ' + e.message));
  const shot = async name => { for (const t of ['light', 'dark']) { await p.evaluate(t => { document.documentElement.dataset.theme = t; }, t); await p.waitForTimeout(80); await p.screenshot({ path: `test-results/${name}-${t}.png`, fullPage: true }); }
    await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; }); };
  // the smooth scroll takes longer the further it goes: wait until the page stops moving (at most 4 s)
  const settle = () => p.evaluate(async () => { let y = -1; for (let i = 0; i < 40 && scrollY !== y; i++) { y = scrollY; await new Promise(r => setTimeout(r, 100)); } });
  const inView = id => p.evaluate(id => { const r = document.getElementById(id).getBoundingClientRect(); return r.top >= -2 && r.top < innerHeight / 2; }, id);

  // not linked, switched on
  await fake({ on: true });
  await step(() => { const q = s => document.querySelector(s), qa = s => [...document.querySelectorAll(s)], txt = e => e ? e.textContent.replace(/\s+/g, ' ').trim() : null, L = [], C = window.__carreau;
    L.push(`landing: sections ${qa('#pr-landing .pr-h1, #pr-landing .pr-h2').map(txt).join(',')}`);
    const sm = q('#pr-sample');
    L.push(`sample chart: now ${!!sm.querySelector('[data-shape="now"]')} | 4 weeks ago ${!!sm.querySelector('[data-shape="old"]')} | levels ${[...sm.querySelectorAll('.pr-c-lv')].map(e => C.PRACTICE_LEVELS.find(l => l.key === e.dataset.lv).v.pointing).join(',')} | note ${txt(sm.querySelector('.pr-muted'))}`);
    L.push(`level colours: ${C.PRACTICE_LEVELS.map(l => l.key + ' ' + l.colour).join(', ')}`);
    return L; });
  await shot('practice-landing-390');
  await p.click('#pr-sample .pr-lg[data-k="national"]'); await p.waitForTimeout(150);
  await step(() => { const L = [], sm = document.querySelector('#pr-sample');
    L.push(`sample legend: ${[...sm.querySelectorAll('.pr-lg')].map(e => e.textContent.trim()).join(',')} | hide national: outline ${!!sm.querySelector('.pr-c-lv[data-lv="national"]')}`); return L; });
  await p.click('#pr-sample .pr-lg[data-k="national"]'); await p.waitForTimeout(150);
  await step(() => { const L = [], qa = s => [...document.querySelectorAll(s)], row = n => qa('#pr-sample .pr-area-row').find(r => r.querySelector('.pr-area-n').textContent.trim() === n);
    L.push(`sample areas: rows ${qa('#pr-sample .pr-area').length} | Pointing ${row('Pointing').querySelector('.pr-area-v').textContent} | change ${row('Pointing').querySelector('.pr-area-d').textContent} | Pressure change ${row('Pressure').querySelector('.pr-area-d').textContent}`);
    L.push(`opens on phone: ${qa('#pr-sample .pr-area.open').length}`); return L; });
  await p.click('#pr-sample .pr-area-row[data-k="carreau"]'); await p.waitForTimeout(150);
  await step(() => { const L = [], d = document.querySelector('#pr-area-carreau'), txt = e => e ? e.textContent.replace(/\s+/g, ' ').trim() : null;
    const yours = [...d.querySelectorAll('.pr-ao')].find(x => x.querySelector('h4').textContent === 'Yours');
    L.push(`open Carreau: ${txt(yours.querySelector('p'))} | ${txt(d.querySelector('.pr-next-lv'))} | buttons ${[...d.querySelectorAll('a.btn')].map(txt).join(',')}`); return L; });
  await p.evaluate(() => scrollTo(0, 0)); await p.click('#pr-hero [data-to="pr-get"]'); await p.waitForTimeout(150); await settle();
  console.log(`enter your player code: scrolled ${await inView('pr-get')} | focused ${await p.evaluate(() => document.activeElement?.id)}`);
  await p.evaluate(() => scrollTo(0, 0)); await p.click('#pr-hero [data-to="pr-sessions"]'); await p.waitForTimeout(150); await settle();
  console.log(`see the sessions: scrolled ${await inView('pr-sessions')} | cards ${await p.evaluate(() => document.querySelectorAll('#pr-sessions a.pr-card').length)}`);
  console.log(await p.evaluate(() => { const n = window.__carreau.PRACTICE.length, l = document.querySelector('#pr-how li p').textContent.trim(); return `step 1: ${l.split(',')[0]}, most of them 30 boules | count from the data ${l.startsWith(n + ' sessions')} | cards ${document.querySelectorAll('#pr-sessions a.pr-card').length === n}`; }));
  console.log(await p.evaluate(() => { const ps = [...document.querySelectorAll("#pr-how li p")].map(e => e.textContent.trim()), t = [...document.querySelectorAll(".pr-tip p")].map(e => e.textContent).find(x => x.includes("check-up")) || ""; return `step 2: ${(ps[1] || "").split(". ")[0]}.\ncheck-up: ${(t.match(/its score out of \d+/) || [""])[0]}`; })); // pass or fail (practice-pass-fail)
  await step(() => { const L = [], qa = s => [...document.querySelectorAll(s)];
    L.push(`phone 390: no sideways scroll ${document.documentElement.scrollWidth <= 390} | buttons 44px ${qa('#pr-landing button, #pr-landing a.btn, #pr-landing input').filter(e => e.offsetParent).every(e => e.getBoundingClientRect().height >= 44)}`); return L; });
  // the video guide (practice-guide-video): the artifact version has no player, so no card; on the website it sits in the hero and fits 390 px
  console.log(`artifact version: no watch card ${await p.evaluate(() => !document.querySelector('#pr-watch, [data-act="guide-play"]'))}`);
  await p.evaluate(() => { const C = window.__carreau; C.S.guideLink = () => ''; C.render(); }); await p.waitForTimeout(150);
  await step(() => { const L = [], w = document.querySelector('#pr-hero .pr-hero-t #pr-watch');
    L.push(`390 px: no sideways scroll ${document.documentElement.scrollWidth <= 390} | watch card ${!!w && w.textContent.replace(/\s+/g, ' ').trim()} | 44px ${!!w && w.getBoundingClientRect().height >= 44} | inside ${!!w && w.getBoundingClientRect().right <= 390}`); return L; });
  await p.evaluate(() => scrollTo(0, 0)); await shot('practice-landing-watch');
  await p.evaluate(() => { const C = window.__carreau; delete C.S.guideLink; C.render(); }); await p.waitForTimeout(150);
  // a guide when not linked: its Start button goes to the code box, then back to the guide once linked
  await p.evaluate(() => { location.hash = '#practice.point-ladder'; }); await p.waitForTimeout(300);
  await step(() => { const L = [], b = document.querySelector('#pr-start'); L.push(`guide not linked: ${b.textContent.trim()}`); return L; });
  await shot('practice-landing-guide');
  await p.click('#pr-start'); await p.waitForTimeout(300); await settle();
  console.log(`  goes to code box ${await p.evaluate(() => location.hash === '#practice' && !!document.querySelector('#pr-code'))} ${await inView('pr-get')}`);
  await p.fill('#pr-code', 'ABCD1234'); await p.click('[data-act="pr-link"]'); await p.waitForTimeout(500);
  await step(() => { const L = [], b = document.querySelector('#pr-start'); L.push(`link then back to guide: hash ${location.hash} | Start session ${!!b && b.textContent.trim() === 'Start session'}`); return L; });

  // not linked, switched off
  await fake({ on: false });
  await step(() => { const q = s => document.querySelector(s), L = [];
    L.push(`switched off: ${q('#pr-off')?.textContent.trim()} | code box ${!!q('#pr-code')} | sessions ${document.querySelectorAll('#pr-sessions a.pr-card').length} | enter code button ${!!q('#pr-hero [data-to="pr-get"]')}`); return L; });

  // linked
  await fake({ name: 'Test Player', on: true, pid: 'pTEST' });
  await step(async () => { const q = s => document.querySelector(s), L = [];
    const link = q('#pr-linked a[href="#practice.how"]'); L.push(`linked: How My game works link ${!!link && link.textContent.trim() === 'How My game works'}`);
    location.hash = '#practice.how'; await new Promise(r => setTimeout(r, 300));
    const back = q('#pr-hero a.btn.primary');
    L.push(`  #practice.how code box ${!!q('#pr-code')} | Back to My game ${!!back && back.textContent.trim() === 'Back to My game' && back.getAttribute('href') === '#practice'} | sections ${document.querySelectorAll('#pr-landing .pr-h2').length}`); return L; });

  // French
  await fake({ on: true });
  await p.click('[data-act="lang-menu"]'); await p.waitForTimeout(60); await p.click('[data-lang="fr"]'); await p.waitForTimeout(300);
  await step(() => { const L = [], q = s => document.querySelector(s); L.push(`French: ${q('#pr-landing .pr-h1').textContent.trim()} | ${q('#pr-get .pr-h2').textContent.trim()}`); return L; });
  await shot('practice-landing-fr');
  await p.click('[data-act="lang-menu"]'); await p.waitForTimeout(60); await p.click('[data-lang="en"]'); await p.waitForTimeout(300);

  // desktop: Pressure opens by default, as an example of a drop
  const d = await b.newPage({ viewport: { width: 1280, height: 900 } }); d.on('pageerror', e => errs.push(e.message));
  await d.goto(process.env.APP_URL); await d.waitForTimeout(300);
  await d.evaluate(async () => { const C = window.__carreau; C.S.guideLink = () => ''; /* as on the website: the video card shows */ C.S.practice = { state: () => ({ on: true }), sessions: () => [], link() {}, unlink() {}, stopSessions() {} }; location.hash = '#practice'; await new Promise(r => setTimeout(r, 300)); });
  console.log(await d.evaluate(() => { const o = document.querySelector('#pr-sample .pr-area.open'), y = o && [...o.querySelectorAll('.pr-ao')].find(x => x.querySelector('h4').textContent === 'Yours');
    return `desktop: open ${o?.querySelector('.pr-area-row').dataset.k} | ${y?.querySelector('p').textContent.trim()} | width ${Math.round(document.querySelector('.pr-land-page').getBoundingClientRect().width)}`; }));
  for (const t of ['light', 'dark']) { await d.evaluate(t => { document.documentElement.dataset.theme = t; }, t); await d.waitForTimeout(80); await d.screenshot({ path: `test-results/practice-landing-desktop-${t}.png`, fullPage: true }); }

  // the built page at snpetanque.com/practice, with its own link preview
  const f = path.join(__dirname, '..', 'dist', 'practice', 'index.html');
  if (fs.existsSync(f)) { const h = fs.readFileSync(f, 'utf8'), og = (h.match(/<meta property="og:title" content="([^"]*)">/) || [])[1];
    console.log(`practice page: base ${h.includes('<base href="/">')} | og:title ${og} | og:image ${h.includes('content="https://snpetanque.com/practice-share.png"')} | marker ${h.includes('window.SN_PRACTICE=true')}`); }
  else console.log('practice page: not built');
  // the page itself: no hash opens #practice
  const m = await b.newPage({ viewport: { width: 390, height: 844 } }); m.on('pageerror', e => errs.push(e.message));
  await m.addInitScript(() => { window.SN_PRACTICE = true; }); await m.goto(process.env.APP_URL.split('#')[0]); await m.waitForTimeout(300);
  console.log(`marker opens: ${await m.evaluate(() => location.hash)}`);
  console.log(`errs ${JSON.stringify(errs)}`);
  await b.close();
})();
