// login-link-logs-in: the login link the admin gives an organiser (#login.<code>) logs them in by itself, on a phone that has
// never been to the site, without tapping Log in. A device already logged in stays as it is.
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
  await AD.evaluate(() => window.__testSetSite({ organiserLogin: true })); await w(1500);
  const code = 'LINK' + String(Date.now()).slice(-4), code2 = 'LNKB' + String(Date.now()).slice(-4);
  for (const [c, id] of [[code, 'olinklinklink'], [code2, 'olinkbolinkbo']])
    await AD.evaluate(([c, id]) => window.__testDoc('orgcodes/' + c, { label: 'link test', id, createdAt: new Date(), expiresAt: new Date(Date.now() + 3 * 864e5), revoked: false }), [c, id]);
  await w(800);
  // a phone that has never been to the site opens the link
  const O = await mk('organiser'); await O.goto(W + '#login.' + code);
  const t0 = Date.now(); await O.waitForFunction(() => /You're logged in with code/.test(document.querySelector('main')?.innerText || ''), null, { timeout: 15000 }).catch(() => {});
  log('login link: logged in', /You're logged in with code/.test(await text(O, 'main')), '| within 15 s', Date.now() - t0 < 15000, '| address', await O.evaluate(() => location.hash),
    '| org', JSON.stringify(await O.evaluate(() => { const o = window.__testOrg(); return { active: o.active, canCreate: o.canCreate }; })));
  await O.screenshot({ path: process.env.OUT + '/login-link-390.png' });
  // the same phone opens another code's link: it stays logged in with the first (the code is filled in, nothing else)
  await O.goto(W + '#login.' + code2); await w(4000);
  log('second link on a logged-in phone: code kept', await O.evaluate(c => window.__testOrg().code === c, code));
  await AD.evaluate(() => window.__testSetSite({ organiserLogin: false })); await w(800); // leave the site as the other tests expect it
  log('errs', errs); await b.close();
})();
