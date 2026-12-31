// The site opens fast on a phone (start-up-faster): the start screen shows before any data, nothing jumps, Google's sign-in
// helper is only for #admin, and a device with its own competitions still goes straight to one, without the start screen first.
const { chromium, devices } = require('playwright');
const w = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch(), base = process.env.WEB_URL, errs = [];
  const google = /apis\.google\.com|auth\/iframe/;
  const mk = async (slow = 0) => {
    const c = await b.newContext({ ...devices['iPhone 13'] }); const hits = [];
    await c.addInitScript(() => {
      window.__CARREAU_EMULATOR = true; window.__cls = 0; window.__startSeen = false;
      new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
      new MutationObserver(() => { if (document.querySelector('#main .start-hero')) window.__startSeen = true; }).observe(document, { childList: true, subtree: true });
    });
    if (slow) await c.route(/127\.0\.0\.1:8080\//, async r => { await w(slow); await r.continue().catch(() => {}); });
    const p = await c.newPage(); p.on('request', r => { if (google.test(r.url())) hits.push(r.url()); }); p.on('pageerror', e => errs.push(e.message));
    return { c, p, hits };
  };
  const cls = p => p.evaluate(() => window.__cls.toFixed(2));

  const F = await mk(2500); await F.p.goto(base); await F.p.waitForSelector('.start-hero', { timeout: 8000 }).catch(() => {});
  console.log('fresh start page before any data:', await F.p.evaluate(() => { const S = window.__carreau.S, m = document.querySelector('#main'); return `heading ${!!m.querySelector('.start-hero h1')} | loading ${/Loading/.test(m.textContent)} | examples ${Object.keys(S.tournaments).length}`; }));
  await F.p.screenshot({ path: 'test-results/web-start-fast-first.png' });
  await F.p.waitForFunction(() => window.__testUid?.() && document.querySelector('[data-act="new-t"].start-card'), null, { timeout: 30000 }).catch(() => {}); await w(1500);
  const startCls = await cls(F.p);
  console.log('start page filled in:', await F.p.evaluate(() => `signed in ${!!window.__testUid()} | run a competition ${!!document.querySelector('[data-act="new-t"].start-card')}`));
  await F.p.screenshot({ path: 'test-results/web-start-fast.png', fullPage: true });

  // a competition of this device's own, then a visitor's link to it
  await F.p.click('.start-card[data-act="new-t"]'); await w(6000);
  await F.p.evaluate(async () => { const C = window.__carreau, t = JSON.parse(JSON.stringify(C.T())); t.name = 'My Own Open'; await C.S.store.setTournament(t); }); await w(4000);
  const tid = await F.p.evaluate(() => window.__carreau.S.tid);
  const L = await mk(); await L.p.goto(base + '#' + tid); await L.p.waitForFunction(() => window.__carreau?.T()?.name, null, { timeout: 15000 }).catch(() => {}); await w(3000);
  console.log('google helper on start', F.hits.length > 0, '| on link', L.hits.length > 0);
  console.log('layout shift: start', startCls, '| link', await cls(L.p));

  // the device comes back to the plain address: its own competition, never the start screen first
  await F.p.goto('about:blank'); await F.p.goto(base); await F.p.waitForFunction(() => window.__carreau?.T()?.name, null, { timeout: 30000 }).catch(() => {}); await w(500);
  console.log('own competitions: start screen shown first', await F.p.evaluate(() => window.__startSeen), '| lands on', await F.p.evaluate(() => window.__carreau.T()?.name));

  // "Run a competition" tapped before the site is ready: it goes on by itself once it is
  const R = await mk(1500); await R.p.goto(base); await R.p.waitForSelector('[data-startwait]', { timeout: 8000 }).catch(() => {});
  await R.p.evaluate(() => document.querySelector('[data-startwait]')?.click());
  console.log('early run: new competition', await R.p.waitForFunction(() => /^#t/.test(location.hash), null, { timeout: 30000 }).then(() => true, () => false));

  // a tile tapped while Firebase is still downloading
  const T = await mk(); await T.c.route(/firebase-(firestore|auth)\.js/, async r => { await w(4000); await r.continue().catch(() => {}); });
  await T.p.goto(base, { waitUntil: 'commit' }); await T.p.waitForSelector('a[href="#calendar"].start-card', { timeout: 8000 }).catch(() => {});
  await T.p.evaluate(() => document.querySelector('a[href="#calendar"].start-card')?.click()); await w(10000);
  console.log('tapped before Firebase: calendar opens', await T.p.evaluate(() => /Season Calendar/.test(document.querySelector('#main h1, #main h2')?.textContent || '')));
  console.log('errs', JSON.stringify(errs)); await b.close();
})().catch(e => { console.log('FAILED', e.message); process.exit(1); });
