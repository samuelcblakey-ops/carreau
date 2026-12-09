// "Add My game to your home screen" (practice-install) in the local build, in app mode (window.SN_APP = "mygame") on a
// phone with touch: the card after the browser offers installation (its button calls prompt(); accepted, the card goes),
// the iPhone steps (and the player-code line when linked), never when already installed, "Not now" for 30 days, never on a
// desktop with a mouse or on the full site, and phone width. The browser's install event is a stand-in made here.
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const errs = [];
  const IPHONE = devices['iPhone 13'].userAgent;
  // a page with a fake website layer (linked or not); opts: touch (default true), ua, app (default true), init (more set-up)
  const open = async (o = {}) => {
    const touch = o.touch !== false;
    const c = await b.newContext({ viewport: { width: o.width || 390, height: 844 }, hasTouch: touch, isMobile: touch, userAgent: o.ua, colorScheme: o.scheme || 'light' });
    // the built page has width=device-width; the file on disk doesn't, and a mobile browser lays it out 980 px wide without it
    if (touch) await c.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { const m = document.createElement('meta'); m.name = 'viewport'; m.content = 'width=device-width,initial-scale=1'; document.head.prepend(m); }));
    if (o.app !== false) await c.addInitScript(() => { window.SN_PRACTICE = true; window.SN_APP = 'mygame'; window.__appGo = () => {}; });
    if (o.init) await c.addInitScript(o.init);
    const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message));
    await p.goto(process.env.APP_URL + '#practice'); await p.waitForTimeout(300);
    await p.evaluate(async linked => {
      window.__carreau.S.practice = { state: () => linked ? { name: 'Test Player', on: true, pid: 'pTEST' } : { on: true }, sessions: () => [], save: async () => ({}), del: async () => {}, link() {}, unlink() {}, stopSessions() {} };
      location.hash = '#practice.how'; await new Promise(r => setTimeout(r, 80)); location.hash = '#practice'; await new Promise(r => setTimeout(r, 300));
    }, !!o.linked);
    return p;
  };
  // the browser offering installation: a stand-in for beforeinstallprompt whose prompt() is recorded and answers outcome
  const offer = (p, outcome = 'accepted') => p.evaluate(async outcome => {
    const e = new Event('beforeinstallprompt', { cancelable: true }); window.__prompted = false;
    e.prompt = async () => { window.__prompted = true; }; e.userChoice = Promise.resolve({ outcome }); dispatchEvent(e);
    await new Promise(r => setTimeout(r, 200)); return e.defaultPrevented;
  }, outcome);
  const card = p => p.evaluate(() => !!document.querySelector('#mg-install'));
  const rerender = p => p.evaluate(async () => { location.hash = '#practice.how'; await new Promise(r => setTimeout(r, 80)); location.hash = '#practice'; await new Promise(r => setTimeout(r, 300)); });
  const shot = (p, name) => p.evaluate(() => document.querySelector('#mg-install')?.scrollIntoView({ block: 'center' })).then(() => p.waitForTimeout(150)).then(() => p.screenshot({ path: `test-results/${name}.png` }));
  const wide = p => p.evaluate(() => innerWidth === 390 && document.documentElement.scrollWidth <= 390);

  // Android: nothing until the browser offers, then the card with its button; accepting takes the card away
  { const p = await open();
    const before = await card(p), prevented = await offer(p, 'accepted');
    const t = await p.evaluate(() => [document.querySelector('#mg-install .mg-inst-h')?.textContent, document.querySelector('[data-act="mg-install"]')?.textContent, !!document.querySelector('#pr-get #mg-install'), document.querySelectorAll('#mg-install .mg-inst-steps li').length]);
    console.log(`android: card ${before} before the offer | card ${await card(p)} after beforeinstallprompt | kept ${prevented} | heading ${t[0]} | button ${t[1]} | in Get started ${t[2]} | steps ${t[3]}`);
    console.log(`phone 390 android: no sideways scroll ${await wide(p)}`);
    await shot(p, 'practice-install-android-light');
    await p.click('[data-act="mg-install"]'); await p.waitForTimeout(300);
    console.log(`android: click calls prompt ${await p.evaluate(() => window.__prompted)}`);
    console.log(`android accepted: card ${await card(p)}`);
    await p.context().close(); }
  // Android, the player dismisses the browser's box: the card stays; then the browser reports it installed: the card goes
  { const p = await open({ linked: true }); await offer(p, 'dismissed');
    const hub = await p.evaluate(() => !!document.querySelector('#pr-linked #mg-install') && document.querySelector('.pr-hello').parentElement.nextElementSibling?.id === 'mg-install');
    await p.click('[data-act="mg-install"]'); await p.waitForTimeout(300);
    const kept = await card(p); await p.evaluate(() => dispatchEvent(new Event('appinstalled'))); await p.waitForTimeout(300);
    console.log(`android dismissed: card ${kept} | hub under greeting ${hub} | after appinstalled ${await card(p)}`);
    await p.context().close(); }
  // iPhone: the Share steps, no button; the player-code line only when linked
  { const p = await open({ ua: IPHONE, linked: true });
    const t = await p.evaluate(() => [document.querySelectorAll('#mg-install .mg-inst-steps li').length, [...document.querySelectorAll('#mg-install .mg-inst-steps li')].map(x => x.textContent).join(' '), !!document.querySelector('#mg-inst-code'), !!document.querySelector('[data-act="mg-install"]')]);
    console.log(`iphone: card ${await card(p)} | steps ${t[0]} | ${t[1]} | code line ${t[2]} (linked) | button ${t[3]}`);
    console.log(`phone 390 iphone: no sideways scroll ${await wide(p)}`);
    await shot(p, 'practice-install-iphone-light');
    await p.context().close(); }
  { const p = await open({ ua: IPHONE, scheme: 'dark' }); await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
    console.log(`iphone: code line ${await p.evaluate(() => !!document.querySelector('#mg-inst-code'))} (not linked) | in Get started ${await p.evaluate(() => !!document.querySelector('#pr-get #mg-install'))}`);
    await shot(p, 'practice-install-iphone-dark');
    // in French
    await p.evaluate(async () => { document.querySelector('[data-act="lang-menu"]').click(); await new Promise(r => setTimeout(r, 80)); document.querySelector('[data-lang="fr"]').click(); await new Promise(r => setTimeout(r, 1200)); });
    console.log(`iphone fr: ${await p.evaluate(() => [document.querySelector('#mg-install .mg-inst-h')?.textContent, ...[...document.querySelectorAll('#mg-install .mg-inst-steps li')].map(x => x.textContent), document.querySelector('[data-act="mg-later"]')?.textContent].join(' | '))}`);
    await p.context().close(); }
  // already running as the installed app
  { const p = await open({ ua: IPHONE, init: () => Object.defineProperty(navigator, 'standalone', { get: () => true }) });
    const p2 = await open({ init: () => { const mm = window.matchMedia.bind(window); window.matchMedia = q => /display-mode: standalone/.test(q) ? { matches: true, media: q, addEventListener() {}, removeEventListener() {} } : mm(q); } });
    await offer(p2);
    console.log(`installed (standalone): card ${await card(p)} | ${await card(p2)}`);
    await p.context().close(); await p2.context().close(); }
  // Not now: hidden for 30 days on this device
  { const p = await open({ ua: IPHONE }); await p.click('[data-act="mg-later"]'); await p.waitForTimeout(200);
    const gone = await card(p), saved = await p.evaluate(() => Math.abs(Date.now() - +localStorage.getItem('mygame-install-later')) < 5000);
    await p.reload(); await p.waitForTimeout(300); await p.evaluate(() => { window.__carreau.S.practice = { state: () => ({ on: true }), sessions: () => [], stopSessions() {} }; }); await rerender(p);
    const after = await card(p);
    await p.evaluate(() => localStorage.setItem('mygame-install-later', String(Date.now() - 31 * 864e5))); await rerender(p);
    console.log(`not now: card ${gone} | saved ${saved} | after reload ${after} | after 31 days ${await card(p)}`);
    await p.context().close(); }
  // a desktop with a mouse, even when the browser offers
  { const p = await open({ touch: false, width: 1100 }); await offer(p);
    console.log(`desktop (fine pointer): card ${await card(p)}`); await p.context().close(); }
  // the full site (no SN_APP), on a phone that's been offered
  { const p = await open({ app: false, ua: IPHONE }); await offer(p);
    console.log(`full site: card ${await card(p)}`); await p.context().close(); }

  console.log('errs', JSON.stringify(errs));
  await b.close();
})();
