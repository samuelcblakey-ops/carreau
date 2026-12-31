// Signal but no internet (weak-signal-saves): the phone says it's online (navigator.onLine true) but nothing gets through.
// Check-ins, scores, a knockout win and a draw must all be kept and carry on, also when the app is closed and reopened.
const { chromium } = require('playwright');
const w = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const base = process.env.WEB_URL, errs = [], b = await chromium.launch();
  const c = await b.newContext({ viewport: { width: 390, height: 844 } });
  await c.addInitScript(() => {
    window.__CARREAU_EMULATOR = true; window.__CARREAU_TEST_SW = true;
    Object.defineProperty(Navigator.prototype, 'onLine', { get: () => true });
    ['offline', 'online'].forEach(k => addEventListener(k, e => e.stopImmediatePropagation(), true));
  });
  const A = await c.newPage(); A.on('pageerror', e => errs.push(e.message));
  const cut = async () => { await c.setOffline(true); await w(700); }, back = () => c.setOffline(false);
  const light = () => A.evaluate(() => { const d = document.querySelector('#netdot'); return d && !d.hidden ? d.textContent : 'none'; });
  const until = (fn, arg, ms = 40000) => A.waitForFunction(fn, arg, { timeout: ms }).then(() => true, () => false);
  const live = () => until(() => document.querySelector('#netdot')?.textContent === 'Live');
  const change = o => A.evaluate(async o => { const C = window.__carreau; await C.saveT(Object.assign(JSON.parse(JSON.stringify(C.T())), o)); }, o);

  await A.goto(base); await w(4000); await A.click('[data-act="new-t"]'); await w(2500);
  await A.click('[data-act="wiz-skip"]'); await w(800); await A.click('[data-tab="entries"]'); await w(400);
  await A.fill('#bulk', 'Aa\nBb\nCc\nDd\nEe\nFf\nGg\nHh'); await A.click('#bulk-form button[type=submit]'); await w(1500);
  await change({ system: 'swiss', checkin: true }); await w(1000);
  await A.evaluate(() => Promise.race([navigator.serviceWorker.ready, new Promise(r => setTimeout(r, 8000))])); await A.reload(); await w(5000);

  // 1. three check-ins, the app closed at once and reopened, then the internet comes back
  const inN = () => A.evaluate(() => window.__carreau.T()?.teams.filter(x => x.checkedIn).length);
  const tap = i => A.evaluate(i => { const id = window.__carreau.T().teams[i].id; document.querySelector(`[data-act="checkin"][data-id="${id}"]`).click(); }, i);
  await A.click('[data-tab="entries"]'); await w(400); await cut();
  for (const i of [0, 1, 2]) { await tap(i); await w(300); }
  await A.reload(); await until(() => window.__carreau?.T()?.teams?.length === 8); await w(1000);
  console.log('check-ins after closing the app:', await inN());
  await until(() => /Weak/.test(document.querySelector('#netdot')?.textContent)); console.log('light:', await light());
  await A.screenshot({ path: 'test-results/web-weak-signal.png' });
  // one of them undone before the internet is back: the last tap counts
  await A.click('[data-tab="entries"]'); await w(400); await tap(2); await w(600); console.log('after undoing one:', await inN());
  await back(); console.log('back, light live:', await live()); await w(1000);
  await A.reload(); await w(6000); console.log('check-ins on the server:', await inN(), '| left on the phone', await A.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith('carreau-mq:')).length));

  // 2. scores: the score box closes, and nothing needs the internet
  await change({ checkin: false }); await w(1500); await A.click('[data-tab="draw"]'); await w(500);
  await A.evaluate(() => document.querySelector('[data-act="first-draw"]').click()); await w(4000);
  const g = await A.evaluate(() => window.__carreau.MS().filter(m => m.group === 'R1' && !m.bye).map(m => m.id));
  await cut(); const took = [];
  for (const id of g) {
    await A.evaluate(id => document.querySelector(`[data-match="${id}"]`).click(), id); await w(400);
    const t0 = Date.now(); await A.click('[data-act="qlose"][data-k="sb"][data-n="5"]'); await until(() => !window.__carreau.S.modal, null, 15000); took.push(Date.now() - t0);
  }
  console.log('score box closes: first within 6 s', took[0] < 6000, '| then at once', took.slice(1).every(x => x < 1500));
  // 3. the next round is drawn, and the draw buttons aren't left locked
  await A.evaluate(() => { const C = window.__carreau; C.addDraw(C.drawSwissRound(C.T(), C.MS())); });
  console.log('round 2 drawn:', await until(() => window.__carreau.T().draws.length === 2 && !window.__carreau.S.drawing, null, 10000));
  await w(1000); // the phone's own copy is written a moment after the screen
  await A.reload(); await until(() => window.__carreau?.MS()?.length > 4); await w(1000);
  const seen = () => A.evaluate(() => { const C = window.__carreau; return `${C.MS().filter(m => m.group === 'R1' && m.done).length} scores, ${C.T().draws.length} rounds`; });
  console.log('closed and reopened:', await seen());
  await back(); await live(); await w(1000); await A.reload(); await w(6000); console.log('on the server:', await seen());

  // 4. a knockout win moves on, also when the app is closed before the internet is back
  await A.evaluate(async () => { const C = window.__carreau; await C.addDraw(C.createBracket(C.T(), 'K', 'Cup', C.activeIds(C.T()).slice(0, 4), { random: true })); }); await w(2500);
  const k = await A.evaluate(() => { const m = window.__carreau.MS().find(m => m.bracket === 'K' && m.next && m.a && m.b); return { id: m.id, n: m.next }; });
  const moved = () => A.evaluate(k => { const M = window.__carreau.S.matches, m = M[k.id], n = M[k.n.id]; return `${m.sa}-${m.sb}, winner in the final ${JSON.stringify(n[k.n.side]) === JSON.stringify(m.a)}`; }, k);
  await cut(); await A.evaluate(id => { window.__carreau.recordResult(id, 13, 3, true); }, k.id); await w(6000); console.log('semi-final:', await moved());
  await A.reload(); await until(id => !!window.__carreau?.S.matches[id], k.id); await w(1000); console.log('semi-final reopened:', await moved());
  await back(); await live(); await w(1000); await A.reload(); await w(6000); console.log('semi-final on the server:', await moved());
  console.log('errs', JSON.stringify(errs)); await b.close();
})().catch(e => { console.log('FAILED', e.message); process.exit(1); });
