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
  // the guide video (practice-guide-video) streams from the network: the app's worker doesn't keep it
  const vc = await p.evaluate(async () => { const r = await fetch('/videos/my-game.mp4'); await r.arrayBuffer(); await new Promise(x => setTimeout(x, 800));
    let hit = false; for (const k of await caches.keys()) for (const q of await (await caches.open(k)).keys()) if (q.url.includes('/videos/')) hit = true; return r.ok && !hit; });
  log(`practice sw: video not cached ${vc}`);
  // no signal: the app still opens, in its own layout
  await c.setOffline(true); await p.reload(); await w(2500);
  log(`practice offline: opens ${await p.evaluate(() => !!document.querySelector('.pr-page') && document.querySelector('.brand-name .mg-name')?.textContent === 'My game')}`);
  await p.screenshot({ path: 'test-results/practice-app-offline-390.png' });
  await c.setOffline(false);
  // My game opens fast (practice-fast-start), in a fresh browser without the workers so every request shows
  {
    const c2 = await b.newContext({ viewport: { width: 390, height: 844 } });
    // the page's main script marks itself (it sets window.__carreau on the built site); kept across the redirect
    await c2.addInitScript(() => { window.__CARREAU_EMULATOR = true; let v;
      Object.defineProperty(window, '__carreau', { configurable: true, get: () => v, set: x => { v = x; sessionStorage.setItem('ran', (sessionStorage.getItem('ran') || '') + ' ' + location.pathname); } }); });
    const q = await c2.newPage(); q.on('pageerror', e => errs.push(e.message));
    const reqs = []; q.on('request', r => reqs.push({ url: r.url(), body: (() => { try { return decodeURIComponent((r.postData() || '').replace(/\+/g, ' ')); } catch { return r.postData() || ''; } })() }));
    const google = () => reqs.filter(r => /apis\.google\.com/.test(r.url)).length, iframe = () => reqs.filter(r => /\/__\/auth\/iframe|\/emulator\/auth\/iframe/.test(r.url)).length;
    const comps = () => reqs.some(r => /firestore/i.test(r.url) && /"tournaments"/.test(r.body));
    // an old link: the full site's page jumps before its main script runs
    await q.goto(base + '#practice'); await w(3000);
    const ran = (await q.evaluate(() => sessionStorage.getItem('ran') || '')).trim().split(' ');
    log(`full site #practice: redirected before app script ${new URL(q.url()).pathname === '/practice/' && !ran.includes('/')} | at ${new URL(q.url()).pathname}${new URL(q.url()).hash}`);
    log(`app mode: requests to apis.google.com ${google()} | auth iframe ${iframe()} | competitions listener ${comps()}`);
    // the config is asked for from the site's root, never under /practice/ (a browser that ignored <base> there spun for ever)
    log(`app mode: config from /firebase-config.js ${reqs.some(r => new URL(r.url).pathname === '/firebase-config.js')} | under /practice/ ${reqs.some(r => new URL(r.url).pathname === '/practice/firebase-config.js')}`);
    const appUid = await q.evaluate(() => window.__testUid?.());
    // the full site, for comparison: its competitions listener, and the same anonymous user
    reqs.length = 0; await q.goto(base); await w(3500);
    log(`(full site: competitions listener ${comps()})`);
    log(`app mode: same anonymous user as the full site ${!!appUid && appUid === await q.evaluate(() => window.__testUid?.())}`);
    // the admin on the full site still signs in with Google (Auth there keeps the sign-in helper)
    const AD = await (await b.newContext()).newPage(); await AD.addInitScript(() => { window.__CARREAU_EMULATOR = true; });
    await AD.goto(base); await w(2500);
    const g = await AD.evaluate(() => window.__testGoogle('samuelcblakey@gmail.com').then(c => !c.user.isAnonymous && c.user.email === 'samuelcblakey@gmail.com', e => 'failed ' + e.code));
    log(`admin on the full site: Google sign-in still works ${g}`);
    // a linked phone with its hub's copy: its link, the profile and the sessions are asked for together
    const code = 'FAST' + Math.random().toString(36).slice(2, 8).toUpperCase().replace(/[^A-Z0-9]/g, 'X'), pid = 'pfast' + Date.now();
    const wasOn = await AD.evaluate(() => window.__testRaw.get('config/site').then(d => d?.practice === true));
    await AD.evaluate(() => window.__testSetSite({ practice: true }));
    await AD.evaluate(([code, pid]) => window.__testRaw.batch([['set', 'playercodes/' + code, { id: pid, name: 'Fast Player', at: Date.now(), revoked: false }], ['set', 'players/' + pid, { name: 'Fast Player', at: Date.now() }]]), [code, pid]);
    await q.goto(base + 'practice/#practice'); await w(3000);
    await q.evaluate(code => window.__carreau.S.practice.link(code).then(() => window.__carreau.S.practicePaint()), code); await w(2500);
    const kept = await q.evaluate(() => { try { return JSON.parse(localStorage.getItem('mygame-hub')); } catch { return null; } });
    await q.reload(); await w(3500);
    const rd = await q.evaluate(() => window.__mgReads || []), firstEnd = Math.min(...rd.filter(x => x[1] === 'end').map(x => x[2]));
    const started = k => rd.some(x => x[0] === k && x[1] === 'start' && x[2] < firstEnd);
    log(`linked with cache: playerdev, players and sessions requested together ${!!kept && kept.pid === pid && started('playerdev') && started('players') && started('sessions') && !rd.some(x => x[0] === 'playercodes')}`);
    log(`(reads: ${rd.map(x => x[0] + ' ' + x[1]).join(', ')} | hub ${await q.evaluate(() => document.querySelector('.pr-hello')?.textContent.trim())})`);
    await q.screenshot({ path: 'test-results/practice-fast-web-hub.png' });
    // practice-offline-open: Firestore can't be reached (the emulator's port refused) when the linked phone opens My game again:
    // the hub from its copy, marked Offline, and the copy kept; back online, it checks again and the label goes
    const hello = () => q.evaluate(() => document.querySelector('.pr-hello')?.textContent.replace(/\s+/g, ' ').trim() || document.querySelector('#pr-get .panel')?.textContent.replace(/\s+/g, ' ').trim());
    await c2.route(/127\.0\.0\.1:8080/, r => r.abort()); await q.reload(); await w(4000);
    log(`linked, Firestore unreachable: ${await hello()} | copy kept ${await q.evaluate(() => !!localStorage.getItem('mygame-hub'))}`);
    await c2.unroute(/127\.0\.0\.1:8080/); await q.evaluate(() => dispatchEvent(new Event('online'))); await w(5000);
    log(`linked, back online: ${await hello()}`);
    // the hub's video link (practice-guide-video), beside How My game works
    { const l = await q.evaluate(() => { const b = document.querySelector('#pr-linked .pr-howrow #pr-vid'); return !!b && b.textContent.replace(/\s+/g, ' ').trim() === '▶Watch the video (2 min)'; });
      await q.evaluate(() => scrollTo(0, 0)); await q.screenshot({ path: 'test-results/practice-guide-hub.png' });
      await q.click('#pr-vid'); await w(800);
      log(`hub: watch link ${l} | opens player ${await q.evaluate(() => new URL(document.querySelector('#guide-modal video')?.src || 'http://x/none').pathname === '/videos/my-game.mp4')}`);
      await q.click('#guide-modal [data-act="guide-close"]'); await w(300); }
    // a phone that isn't linked, Firestore unreachable: it couldn't connect (not "My game opens soon.")
    { const c4 = await b.newContext({ viewport: { width: 390, height: 844 } }); await c4.addInitScript(() => { window.__CARREAU_EMULATOR = true; });
      await c4.route(/127\.0\.0\.1:8080/, r => r.abort()); const o = await c4.newPage(); o.on('pageerror', e => errs.push(e.message));
      await o.goto(base + 'practice/'); await w(4000);
      log(`not linked, Firestore unreachable: ${await o.evaluate(() => document.querySelector('#pr-get .panel')?.textContent.replace(/\s+/g, ' ').trim().replace(/\s*offline: .*$/, ' | offline: …'))}`);
      await c4.close(); }
    // the video guide on a phone that isn't linked (practice-guide-video): the card in the hero, #practice.guide, and the old link
    { const c5 = await b.newContext({ viewport: { width: 390, height: 844 } }); await c5.addInitScript(() => { window.__CARREAU_EMULATOR = true; });
      const v = await c5.newPage(); v.on('pageerror', e => errs.push(e.message));
      const src = () => v.evaluate(() => new URL(document.querySelector('#guide-modal video')?.src || 'http://x/none').pathname);
      await v.goto(base + 'practice/'); await w(3000);
      const card = await v.evaluate(() => !!document.querySelector('#pr-landing #pr-hero .pr-hero-t #pr-watch[data-act="guide-play"][data-id="mygame"]'));
      await v.click('#pr-watch'); await w(800); const open = await v.evaluate(() => !!document.querySelector('#guide-modal video'));
      log(`landing: watch card ${card} | opens player ${open} | video src /videos/my-game.mp4 ${await src() === '/videos/my-game.mp4'}`);
      await v.screenshot({ path: 'test-results/practice-guide-player.png' });
      await v.click('#guide-modal [data-act="guide-close"]'); await w(300);
      await v.goto(base + 'practice/#practice.guide'); await w(2500);
      const o2 = await v.evaluate(() => !!document.querySelector('#guide-modal video') && !!document.querySelector('#pr-landing'));
      await v.click('#guide-modal [data-act="guide-close"]'); await w(400);
      log(`#practice.guide: player open ${o2} | closing -> #practice ${await v.evaluate(() => location.hash === '#practice' && !document.getElementById('guide-modal'))}`);
      await v.reload(); await w(2500); log(`(after a reload: player ${await v.evaluate(() => !!document.getElementById('guide-modal'))})`);
      await v.goto(base + '#practice.guide'); await w(3500);
      log(`old link /#practice.guide -> ${new URL(v.url()).pathname}${new URL(v.url()).hash} with the player ${await src() === '/videos/my-game.mp4'}`);
      await c5.close(); }
    await AD.evaluate(on => window.__testSetSite({ practice: on }), wasOn); // the switch back as it was (web tests share the emulators)
    await c2.close();
    // Firebase held back 4 s: My game's landing page is drawn without it (Get started waits), the full site waits as before
    const c3 = await b.newContext({ viewport: { width: 390, height: 844 } }); await c3.addInitScript(() => { window.__CARREAU_EMULATOR = true; });
    await c3.route(/\/fb\/firebase-|gstatic\.com\/firebasejs\//, async r => { await w(4000); await r.continue(); });
    const h = await c3.newPage(); h.on('pageerror', e => errs.push(e.message));
    await h.goto(base + 'practice/'); await w(1500);
    const early = await h.evaluate(() => [!!document.querySelector('#pr-landing .pr-h1'), document.querySelector('#pr-get .panel')?.textContent.trim(), /Loading competitions/.test(document.querySelector('main').textContent)]);
    await w(5000); const late = await h.evaluate(() => !!document.querySelector('#pr-entry, #pr-off'));
    log(`before Firebase: landing ${early[0]} | Get started ${early[1]} | loading competitions ${early[2]} | then filled ${late}`);
    await h.goto(base); await w(1500);
    log(`(full site before Firebase: ${await h.evaluate(() => document.querySelector('main .start-hero') ? 'start screen' : document.querySelector('main').textContent.trim())})`); // start-up-faster
    await c3.close();
  }
  log('errs', JSON.stringify(errs.filter(e => !/net::|Failed to fetch|offline|Could not reach/i.test(e))));
  await b.close();
})();
