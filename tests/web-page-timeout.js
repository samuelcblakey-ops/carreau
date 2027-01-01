// Weak signal (page-timeout): a phone that has the site saved opens its saved copy when the newest page hasn't arrived in
// 2 s, and keeps the newest for next time. On a good connection it opens the newest. dist/ is served through a small server
// that can hold the page back (Playwright can't slow down a service worker's own requests).
const http = require('http'), { chromium } = require('playwright');
const w = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  let wait = 0, mark = 'one', pages = 0; const up = new URL(process.env.WEB_URL), errs = [];
  const srv = http.createServer((req, rsp) => http.get({ host: up.hostname, port: up.port, path: req.url }, r => {
    const page = /text\/html/.test(r.headers['content-type'] || '') && /^\/(practice\/)?(index\.html)?(\?|$)/.test(req.url), parts = [];
    r.on('data', d => parts.push(d)); r.on('end', async () => {
      let body = Buffer.concat(parts); if (page) { pages++; body = Buffer.from(body.toString('utf8').replace('<html ', `<html data-copy="${mark}" `)); if (wait) await w(wait); }
      delete r.headers['content-length']; rsp.writeHead(r.statusCode, r.headers); rsp.end(body);
    });
  }).on('error', () => { rsp.writeHead(502); rsp.end(); }));
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const base = `http://127.0.0.1:${srv.address().port}/`;
  const b = await chromium.launch();
  for (const [name, path] of [['site', ''], ['my game', 'practice/']]) {
    const c = await b.newContext({ viewport: { width: 390, height: 844 } }); await c.addInitScript(() => { window.__CARREAU_EMULATOR = true; window.__CARREAU_TEST_SW = true; });
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message));
    const open = async () => { const t0 = Date.now(); await p.goto(base + path, { waitUntil: 'commit' }); const ms = Date.now() - t0; await p.waitForLoadState(); return { ms, copy: await p.evaluate(() => document.documentElement.dataset.copy) }; };
    wait = 0; mark = 'one'; await open(); await p.evaluate(() => navigator.serviceWorker.ready); await w(3000); await open(); await w(500);
    mark = 'two'; const good = await open(); await w(500);
    mark = 'three'; wait = 6000; const slow = await open();
    console.log(`${name}: good connection opens the newest ${good.copy === 'two'} | slow one opens the saved copy ${slow.copy === 'two'} in under 3 s ${slow.ms < 3000}`);
    await w(6000); wait = 0; await c.setOffline(true); const off = await open(); console.log(`${name}: newest kept for next time ${off.copy === 'three'}`);
    await c.close();
  }
  console.log('errs', JSON.stringify(errs)); await b.close(); srv.close();
})().catch(e => { console.log('FAILED', e.message); process.exit(1); });
