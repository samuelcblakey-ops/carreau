// rules-login-gaps: with organiser login on, the device that made a competition before login was switched on can't rewrite its
// private codes (and so can't join with a new organiser code and take it back), nor remove another organiser; with login off
// nothing changes. A Pick the Winner game is the admin's alone from the moment a competition is made, too.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
(async () => {
  const b = await chromium.launch(); const errs = []; const W = process.env.WEB_URL;
  const w = ms => new Promise(r => setTimeout(r, ms)); const log = (...a) => console.log(...a);
  const mk = async n => { const c = await b.newContext({ viewport: { width: 1100, height: 900 } }); await c.addInitScript(() => { window.__CARREAU_EMULATOR = true; });
    const p = await c.newPage(); p.on('pageerror', e => errs.push(n + ': ' + e.message)); return p; };
  const raw = (p, op, pth, data) => p.evaluate(async ([op, pth, data]) => { try { const r = await window.__testRaw[op](pth, data); return op === 'get' ? r : 'allowed'; } catch (e) { return 'denied ' + e.code; } }, [op, pth, data]);
  const ADMIN = fs.readFileSync(path.join(__dirname, '..', 'firestore.rules'), 'utf8').match(/token\.email in \['([^']+)'/)[1];
  const AD = await mk('admin'); await AD.goto(W + '#admin'); await AD.waitForFunction(() => !!window.__testGoogle, null, { timeout: 30000 }); await w(1500);
  await AD.evaluate(e => window.__testGoogle(e), ADMIN); await w(3500);
  const site = d => AD.evaluate(d => window.__testSetSite(d), d);
  await site({ openTesting: false, organiserLogin: false }); await w(1500);

  // login off: a device makes a competition the old way; a helper joins with its organiser link
  const V = await mk('owner'); await V.goto(W); await w(3500);
  await V.click('[data-act="new-t"]'); await w(2500); const tid = await V.evaluate(() => location.hash.slice(1));
  const codes = await raw(V, 'get', `tournaments/${tid}/private/codes`);
  const H = await mk('helper'); await H.goto(W); await w(3000); const hUid = await H.evaluate(() => window.__testUid());
  log('helper joins with the organiser link:', await raw(H, 'set', `tournaments/${tid}/members/${hUid}`, { role: 'edit', code: codes.edit, joinedAt: Date.now() }));
  log('login off: owner rewrites the codes', await raw(V, 'set', `tournaments/${tid}/private/codes`, { edit: 'OFFNEW11', score: 'OFFNEW22' }),
    '| owner removes the helper', await raw(V, 'del', `tournaments/${tid}/members/${hUid}`));
  log('helper joins again:', await raw(H, 'set', `tournaments/${tid}/members/${hUid}`, { role: 'edit', code: 'OFFNEW11', joinedAt: Date.now() }));

  // login on: that device lost control; it can't take it back by rewriting the codes, nor remove the helper
  await site({ organiserLogin: true }); await w(2000);
  const vUid = await V.evaluate(() => window.__testUid());
  log('login on: owner edits', await raw(V, 'update', `tournaments/${tid}`, { venue: 'x' }),
    '| rewrites the codes', await raw(V, 'set', `tournaments/${tid}/private/codes`, { edit: 'TAKEBAC1', score: 'TAKEBAC2' }),
    '| joins with a made-up code', await raw(V, 'set', `tournaments/${tid}/members/${vUid}`, { role: 'edit', code: 'TAKEBAC1', joinedAt: Date.now() }),
    '| removes the helper', await raw(V, 'del', `tournaments/${tid}/members/${hUid}`));
  log('login on: helper edits', await raw(H, 'update', `tournaments/${tid}`, { venue: 'Clifton' }),
    '| leaves', await raw(H, 'del', `tournaments/${tid}/members/${hUid}`),
    '| admin writes the codes', await raw(AD, 'set', `tournaments/${tid}/private/codes`, { edit: 'ADMINNE1', score: 'ADMINNE2' }));

  // a logged-in organiser's new competition still gets its codes (the first write), and its device can read them
  const code = 'GAPS' + String(Date.now()).slice(-4);
  await AD.evaluate(c => window.__testDoc('orgcodes/' + c, { label: 'gaps', id: 'ogapsgapsgaps', createdAt: new Date(), expiresAt: new Date(Date.now() + 3 * 864e5), revoked: false }), code); await w(800);
  const O = await mk('organiser'); await O.goto(W + '#login'); await w(3000);
  await O.fill('#org-code', code); await O.click('[data-act="org-login"]'); await w(2500);
  await O.click('[data-act="org-new"]'); await w(3000); const ot = await O.evaluate(() => location.hash.slice(1));
  const oc = await raw(O, 'get', `tournaments/${ot}/private/codes`);
  log('login on: organiser\'s new competition has codes', !!(oc && /^[A-Z0-9]{8}$/.test(oc.edit)),
    '| organiser rewrites them', await raw(O, 'set', `tournaments/${ot}/private/codes`, { edit: 'ORGNEW11', score: 'ORGNEW22' }));

  // Pick the Winner from the start: refused for anyone but the admin
  const make = (p, extra) => p.evaluate(async extra => { const id = 'tg' + Math.random().toString(36).slice(2, 10);
    try { await window.__testRaw.set('tournaments/' + id, Object.assign({ id, name: 'gaps', ownerUid: window.__testUid(), archived: false, listed: false, featured: false }, extra)); return 'allowed'; } catch (e) { return 'denied ' + e.code; } }, extra);
  const orgId = { orgId: 'ogapsgapsgaps' };
  log('new competition with the pick game on: organiser', await make(O, { ...orgId, pick: { on: true, rounds: [] } }),
    '| with pickClose', await make(O, { ...orgId, pickClose: { p1: Date.now() + 864e5 } }),
    '| without', await make(O, orgId), '| admin', await make(AD, { pick: { on: true, rounds: [] }, pickClose: { p1: Date.now() + 864e5 } }));
  await site({ organiserLogin: false }); await w(1500);
  log('login off: visitor with the pick game on', await make(V, { pick: { on: true, rounds: [] } }), '| without', await make(V, {}));

  await site({ organiserLogin: false, openTesting: true }); await w(800); // leave the site as the other tests expect it
  log('errs', errs); await b.close();
})();
