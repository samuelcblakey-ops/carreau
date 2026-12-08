// login-need-a-code: with organiser login on, the Organiser login page tells a newcomer how to get a code (WhatsApp), in
// their language, on a phone. Logged-in organisers don't see it.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
(async () => {
  const b = await chromium.launch(); const errs = []; const W = process.env.WEB_URL;
  const w = ms => new Promise(r => setTimeout(r, ms)); const log = (...a) => console.log(...a);
  const mk = async (n, width = 390, lang) => { const c = await b.newContext({ viewport: { width, height: 844 } });
    await c.addInitScript(l => { window.__CARREAU_EMULATOR = true; if (l) try { localStorage.setItem('carreau-lang', l); } catch {} }, lang);
    const p = await c.newPage(); p.on('pageerror', e => errs.push(n + ': ' + e.message)); return p; };
  const ADMIN = fs.readFileSync(path.join(__dirname, '..', 'firestore.rules'), 'utf8').match(/token\.email in \['([^']+)'/)[1];
  const AD = await mk('admin', 1100); await AD.goto(W + '#admin'); await AD.waitForFunction(() => !!window.__testGoogle, null, { timeout: 30000 }); await w(1500);
  await AD.evaluate(e => window.__testGoogle(e), ADMIN); await w(3500);
  await AD.evaluate(() => window.__testSetSite({ organiserLogin: true })); await w(1500);
  const look = p => p.evaluate(() => { const box = document.querySelector('.org-need'), a = box?.querySelector('a');
    return { text: (box?.innerText || '').replace(/\s+/g, ' ').trim(), href: a?.getAttribute('href') || '', blank: a?.target === '_blank', h: a ? Math.round(a.getBoundingClientRect().height) : 0,
      wide: document.scrollingElement.scrollWidth > innerWidth + 1 }; });
  const N = await mk('newcomer'); await N.goto(W + '#login'); await N.waitForSelector('#org-code', { timeout: 15000 }); await w(1500);
  const en = await look(N);
  log('need a code:', en.text, '| link', en.href, en.blank, '| button 40+ px', en.h >= 40, '| sideways scroll', en.wide);
  await N.locator('.org-need').scrollIntoViewIfNeeded(); await N.screenshot({ path: process.env.OUT + '/login-need-a-code-390.png' });
  const F = await mk('french', 390, 'fr'); await F.goto(W + '#login'); await F.waitForSelector('#org-code', { timeout: 15000 }); await w(2000);
  log('french:', (await look(F)).text);
  // a logged-in organiser doesn't see it
  const code = 'HELP' + String(Date.now()).slice(-4);
  await AD.evaluate(c => window.__testDoc('orgcodes/' + c, { label: 'help test', id: 'ohelphelphelp', createdAt: new Date(), expiresAt: new Date(Date.now() + 3 * 864e5), revoked: false }), code); await w(800);
  await N.fill('#org-code', code); await N.click('[data-act="org-login"]'); await w(2500);
  log('logged in: shown', !!(await N.$('.org-need')));
  await AD.evaluate(() => window.__testSetSite({ organiserLogin: false })); await w(800); // leave the site as the other tests expect it
  log('errs', errs); await b.close();
})();
