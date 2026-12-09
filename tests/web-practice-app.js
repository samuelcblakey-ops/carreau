// My game as its own app (practice-app) on the built site: /practice/ has its own manifest, home-screen name and icons,
// and its own service worker (scope /practice/, mygame- caches) beside the site's (scope /, carreau- caches); it opens offline;
// and the full site's #practice address goes to /practice/.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const errs = []; const base = process.env.WEB_URL.replace(/\/?$/, '/'); const log = (...a) => console.log(...a);
  const w = ms => new Promise(r => setTimeout(r, ms));
  const c = await b.newContext({ viewport: { width: 390, height: 844 } });
  await c.addInitScript(() => { window.__CARREAU_EMULATOR = true; window.__CARREAU_TEST_SW = true; });
  const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message));
  // the app's manifest
  const m = await (await c.request.get(base + 'practice/manifest.webmanifest')).json();
  log(`manifest: short_name ${m.short_name} | id ${m.id} | start_url ${m.start_url} | scope ${m.scope} | icons ${m.icons.length} ${m.icons.every(i => /^\/mygame-/.test(i.src)) ? 'mygame' : 'other'}`);
  const icons = await Promise.all(['mygame-icon-192.png', 'mygame-icon-512.png', 'mygame-maskable-512.png', 'mygame-apple-touch-icon.png', 'mygame-favicon-32.png'].map(f => c.request.get(base + f).then(r => r.ok() && /image\/png/.test(r.headers()['content-type'] || ''))));
  log(`icons served: ${icons.filter(Boolean).length} of 5`);
  const head = () => p.evaluate(() => [document.querySelector('link[rel="manifest"]')?.getAttribute('href'), document.querySelector('meta[name="apple-mobile-web-app-title"]')?.content, document.querySelector('link[rel="apple-touch-icon"]')?.getAttribute('href')]);
  // the site page first (its worker, scope /), then the app (its own worker, scope /practice/)
  await p.goto(base); await w(2500);
  await p.evaluate(() => Promise.race([navigator.serviceWorker.ready, new Promise(r => setTimeout(r, 8000))]));
  { const [mf, t] = await head(); log(`site page: manifest ${mf} | apple title ${t}`); }
  // the full site's #practice goes to the app
  await p.goto(base + '#practice'); await w(2500);
  log(`full site #practice: goes to ${new URL(p.url()).pathname}${new URL(p.url()).hash} | header ${await p.evaluate(() => document.querySelector('.brand-name .mg-name')?.textContent || 'none')}`);
  { const [mf, t, ic] = await head(); log(`practice page: manifest ${mf} | apple title ${t} | apple icon ${ic}`); }
  await p.evaluate(() => new Promise(r => { const t = setTimeout(r, 10000); (async () => { for (;;) { const g = await navigator.serviceWorker.getRegistration('/practice/'); if (g?.active && new URL(g.scope).pathname === '/practice/') { clearTimeout(t); r(); return; } await new Promise(x => setTimeout(x, 200)); } })(); }));
  await p.reload(); await w(3000);
  const regs = await p.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).map(g => [new URL(g.scope).pathname, new URL((g.active || g.waiting || g.installing).scriptURL).pathname]).sort());
  log(`workers: ${regs.map(([s, u]) => `${u} scope ${s}`).join(' | ')} | controls the app ${await p.evaluate(() => new URL(navigator.serviceWorker.controller?.scriptURL || 'http://x/none').pathname)}`);
  const keys = await p.evaluate(() => caches.keys());
  log(`caches: mygame- ${keys.some(k => k.startsWith('mygame-'))} | carreau- ${keys.some(k => k.startsWith('carreau-'))} | other ${keys.filter(k => !/^(mygame|carreau)-/.test(k)).length}`);
  const shell = await p.evaluate(async () => { const k = (await caches.keys()).find(k => k.startsWith('mygame-')); const ks = (await (await caches.open(k)).keys()).map(r => new URL(r.url).pathname); return ['/practice/', '/practice/index.html', '/practice/manifest.webmanifest', '/mygame-icon-192.png', '/firebase-config.js'].every(x => ks.includes(x)); });
  log(`app cache shell: ${shell}`);
  // no signal: the app still opens, in its own layout
  await c.setOffline(true); await p.reload(); await w(2500);
  log(`practice offline: opens ${await p.evaluate(() => !!document.querySelector('.pr-page') && document.querySelector('.brand-name .mg-name')?.textContent === 'My game')}`);
  await p.screenshot({ path: 'test-results/practice-app-offline-390.png' });
  await c.setOffline(false);
  log('errs', JSON.stringify(errs.filter(e => !/net::|Failed to fetch|offline|Could not reach/i.test(e))));
  await b.close();
})();
