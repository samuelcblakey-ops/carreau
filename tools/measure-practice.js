// My game start-up speed (practice-fast-start): a fresh phone (like incognito) on slow 4G with 4x CPU, timing what the
// screen shows until My game appears. Run against the live site: node tools/measure-practice.js (SITE=... to point elsewhere).
// Code sessions can't reach snpetanque.com, so the project session runs it after a release.
const { chromium } = require('playwright');
const OUT = process.env.OUT || 'test-results';
const SITE = process.env.SITE || 'https://snpetanque.com';
(async () => {
  const browser = await chromium.launch();
  async function run(label, url, { throttle = true, reuse } = {}) {
    const ctx = reuse || await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1' });
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    if (throttle) {
      await cdp.send('Network.enable');
      await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 750e3 / 8 });
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    }
    const errs = []; page.on('pageerror', e => errs.push(String(e).slice(0, 120)));
    const t0 = Date.now(); const states = []; let last = ''; const shots = [];
    await page.goto(url, { waitUntil: 'commit' });
    let n = 0;
    while (Date.now() - t0 < 25000) {
      const st = await page.evaluate(() => {
        const m = document.querySelector('main'); const t = m ? m.innerText.trim() : '';
        if (/Practise with purpose/i.test(t)) return 'landing';
        if (/Hello,/.test(t)) return 'hub';
        if (/Why it matters/i.test(t)) return 'guide';
        if (/Loading/i.test(t)) return 'loading: ' + t.slice(0, 30);
        return t ? 'other: ' + t.replace(/\s+/g, ' ').slice(0, 40) : (document.body ? 'blank' : 'no page');
      }).catch(() => 'navigating');
      if (st !== last) { states.push(`${((Date.now() - t0) / 1000).toFixed(1)}s ${st}`); last = st; }
      if (n % 4 === 0 && shots.length < 12) { const f = `${OUT}/${label}-${String(shots.length).padStart(2, '0')}.png`; await page.screenshot({ path: f }).catch(() => {}); shots.push(f); }
      n++;
      if (/^(landing|hub|guide)$/.test(st)) { await page.waitForTimeout(300); break; }
      await page.waitForTimeout(250);
    }
    const done = ((Date.now() - t0) / 1000).toFixed(1);
    const res = await page.evaluate(() => performance.getEntriesByType('resource').map(e => ({ n: e.name.replace(/\?.*$/, '').replace(/^https:\/\//, '').slice(0, 64), s: (e.startTime / 1000).toFixed(1), d: (e.duration / 1000).toFixed(1), kb: Math.round((e.transferSize || e.encodedBodySize || 0) / 1024) })));
    const nav = await page.evaluate(() => { const x = performance.getEntriesByType('navigation')[0]; return x ? { ttfb: (x.responseStart / 1000).toFixed(1), dcl: (x.domContentLoadedEventEnd / 1000).toFixed(1), kb: Math.round(x.transferSize / 1024) } : null; });
    await page.screenshot({ path: `${OUT}/${label}-final.png` });
    console.log(`\n== ${label}: shown after ${done}s`); console.log(states.join('\n'));
    console.log('page', JSON.stringify(nav), '| errors', JSON.stringify(errs));
    console.log('biggest/slowest:', res.sort((a, b) => b.d - a.d).slice(0, 12).map(r => `${r.s}+${r.d}s ${r.kb}KB ${r.n}`).join('\n  '));
    return { ctx, page };
  }
  const a = await run('first-visit', SITE + '/practice/');
  // a guide inside the app, same phone (hash change)
  { const p = a.page; const t0 = Date.now(); await p.evaluate(() => { location.hash = '#practice.shoot-ladder'; });
    await p.waitForFunction(() => /Why it matters/i.test(document.querySelector('main')?.innerText || ''), null, { timeout: 15000 }).catch(() => {});
    console.log(`\n== guide (tap inside the app): ${((Date.now() - t0) / 1000).toFixed(1)}s`); await p.screenshot({ path: `${OUT}/guide.png` }); }
  await a.page.close();
  await run('second-visit', SITE + '/practice/', { reuse: a.ctx });
  await run('old-link', SITE + '/#practice');
  await run('competition-site', SITE + '/');
  await browser.close();
})();
