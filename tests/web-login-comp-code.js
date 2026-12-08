// login-takes-comp-code: with organiser login on, a helper given a competition's organiser code (Sharing shows it as
// "Organiser code: …") types it on the Organiser login page, reached from that competition's header, and becomes one of its
// organisers. A code that's neither still gets the usual message; an organiser login code still logs in.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
(async () => {
  const b = await chromium.launch(); const errs = []; const W = process.env.WEB_URL;
  const w = ms => new Promise(r => setTimeout(r, ms)); const log = (...a) => console.log(...a);
  const mk = async (n, width = 390) => { const c = await b.newContext({ viewport: { width, height: 844 } }); await c.addInitScript(() => { window.__CARREAU_EMULATOR = true; });
    const p = await c.newPage(); p.on('pageerror', e => errs.push(n + ': ' + e.message)); return p; };
  const text = (p, s) => p.evaluate(sel => (document.querySelector(sel)?.innerText || '').replace(/\s+/g, ' ').trim(), s);
  const ADMIN = fs.readFileSync(path.join(__dirname, '..', 'firestore.rules'), 'utf8').match(/token\.email in \['([^']+)'/)[1];
  const AD = await mk('admin', 1100); await AD.goto(W + '#admin'); await AD.waitForFunction(() => !!window.__testGoogle, null, { timeout: 30000 }); await w(1500);
  await AD.evaluate(e => window.__testGoogle(e), ADMIN); await w(3500);
  await AD.evaluate(() => window.__testSetSite({ openTesting: false, organiserLogin: true })); await w(1500);
  // the admin makes a competition (the admin can, with login on); its codes are what Sharing shows
  await AD.goto(W); await w(2500); await AD.click('[data-act="new-t"]'); await w(3000);
  const tid = await AD.evaluate(() => location.hash.slice(1));
  await AD.evaluate(async id => { const S = window.__carreau.S; const t = JSON.parse(JSON.stringify(S.tournaments[id])); t.name = 'Code Club Open'; await S.store.setTournament(t); }, tid); await w(800);
  const codes = await AD.evaluate(id => window.__testRaw.get('tournaments/' + id + '/private/codes'), tid);

  // a helper opens the competition: follow-only, with the Organiser login button in the header
  const H = await mk('helper'); await H.goto(W + '#' + tid); await w(3500);
  log('helper before: edit', await H.evaluate(() => window.__carreau.S.permFn(window.__carreau.T()).edit), '| header login button', !!(await H.$('header [data-act="org-page"]')));
  await H.click('header [data-act="org-page"]'); await w(1500);
  // a wrong code: the usual message, still on the login page
  await H.fill('#org-code', 'ZZZZ9999'); await H.click('[data-act="org-login"]'); await w(2500);
  log('wrong code:', await text(H, 'main .notice'), '| hash', await H.evaluate(() => location.hash));
  // the competition's organiser code, typed in lower case with a space, as people do
  await H.fill('#org-code', codes.edit.slice(0, 4).toLowerCase() + ' ' + codes.edit.slice(4).toLowerCase()); await H.click('[data-act="org-login"]'); await w(3000);
  log('competition code: edit', await H.evaluate(() => window.__carreau.S.permFn(window.__carreau.T()).edit), '| back on', await H.evaluate(id => location.hash === '#' + id, tid),
    '| toast', await text(H, '#toast'), '| setup tab', !!(await H.$('[data-tab="setup"]')));
  await H.screenshot({ path: process.env.OUT + '/login-comp-code-390.png' });
  // its scorer code, on another phone, makes a scorer
  const S2 = await mk('scorer'); await S2.goto(W + '#' + tid); await w(3500); await S2.click('header [data-act="org-page"]'); await w(1500);
  await S2.fill('#org-code', codes.score); await S2.click('[data-act="org-login"]'); await w(3000);
  log('scorer code: score', await S2.evaluate(() => window.__carreau.S.permFn(window.__carreau.T()).score), '| edit', await S2.evaluate(() => window.__carreau.S.permFn(window.__carreau.T()).edit));
  // an organiser login code still logs in as before
  const oc = 'CCODE' + String(Date.now()).slice(-3);
  await AD.evaluate(c => window.__testDoc('orgcodes/' + c, { label: 'comp code test', id: 'occodeccodecc', createdAt: new Date(), expiresAt: new Date(Date.now() + 3 * 864e5), revoked: false }), oc); await w(800);
  const O = await mk('organiser'); await O.goto(W + '#' + tid); await w(3500); await O.click('header [data-act="org-page"]'); await w(1500);
  await O.fill('#org-code', oc); await O.click('[data-act="org-login"]'); await w(2500);
  log('organiser login code: logged in', /You're logged in with code/.test(await text(O, 'main')), '| still not an organiser of this one', !(await O.evaluate(id => window.__carreau.S.permFn(window.__carreau.S.tournaments[id]).edit, tid)));
  await AD.evaluate(() => window.__testSetSite({ organiserLogin: false, openTesting: true })); await w(800); // leave the site as the other tests expect it
  log('errs', errs); await b.close();
})();
