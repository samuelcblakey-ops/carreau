// My game player codes (player-codes): the admin makes a code for each player in #admin; a device that enters a live code
// may read that player's profile, and nothing else. Revoking, replacing and restoring a code takes effect at once.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
(async () => {
  const ADMIN = fs.readFileSync(path.join(__dirname, '..', 'firestore.rules'), 'utf8').match(/token\.email in \['([^']+)'/)[1];
  const b = await chromium.launch(); const errs = []; const W = process.env.WEB_URL;
  const mk = async (n, width = 1100) => { const c = await b.newContext({ viewport: { width, height: 900 } }); await c.addInitScript(() => { window.__CARREAU_EMULATOR = true; window.__try = async f => { try { await f(); return 'true'; } catch (e) { return 'blocked ' + e.code; } }; }); const p = await c.newPage();
    p.on('pageerror', e => errs.push(n + ': ' + e.message)); return p; };
  const w = ms => new Promise(r => setTimeout(r, ms)); const log = (...a) => console.log(...a);
  const text = (p, s) => p.evaluate(sel => (document.querySelector(sel)?.innerText || '').replace(/\s+/g, ' ').trim(), s);
  const link = (p, code) => p.evaluate(c => window.__try(() => window.__testRaw.batch([['set', 'playerdev/' + window.__testUid(), { code: c, at: '__now' }]])), code);
  const readProfile = (p, pid) => p.evaluate(async pid => { try { const d = await window.__testRaw.get('players/' + pid); return d ? 'true' : 'missing'; } catch (e) { return 'blocked ' + e.code; } }, pid);

  // admin
  const AD = await mk('admin'); await AD.goto(W + '#admin'); await w(2500); await AD.evaluate(e => window.__testGoogle(e), ADMIN); await w(3000);
  // the emulators are shared: codes and players another test made (web-my-game, web-practice-*) would fill the list, and My game starts off
  await AD.evaluate(async () => { const R = window.__testRaw, ops = [...(await R.list('playercodes')).map(c => ['del', 'playercodes/' + c]), ...(await R.list('players')).map(p => ['del', 'players/' + p])]; if (ops.length) await R.batch(ops); await window.__testSetSite({ practice: false }); });
  await AD.reload(); await w(3500);
  const panel = await text(AD, '#adm-practice');
  log('admin panel: My game', panel.startsWith('My game'), '| switch', (await AD.isChecked('[data-act="pc-switch"]')) ? 'on' : 'off', '| list empty', panel.includes('No player codes yet.'));
  await AD.click('[data-act="pc-make"]'); await w(800);
  log('make with no name:', await text(AD, '#pc-err'), '| codes', (await AD.evaluate(() => window.__testRaw.list('playercodes'))).length);
  await AD.fill('#pc-name', 'Test Player'); await AD.click('[data-act="pc-make"]'); await w(1500);
  const code = await text(AD, '#pc-made-code');
  const cdoc = await AD.evaluate(c => window.__testRaw.get('playercodes/' + c), code);
  const pid = cdoc?.id || ''; const pdoc = pid ? await AD.evaluate(id => window.__testRaw.get('players/' + id), pid) : null;
  log('admin makes a code:', !!cdoc && cdoc.revoked === false, '| code', code.length, 'chars | player doc name', pdoc?.name, '| code doc id starts p', /^p[a-z0-9]{12}$/.test(pid));
  const msg = await AD.inputValue('#pc-msg');
  log('message: has the code', msg.includes(code), '| has the link', msg.includes('snpetanque.com/#practice'));
  await AD.setViewportSize({ width: 1100, height: 900 }); await AD.$eval('#adm-practice', e => e.scrollIntoView()); await AD.screenshot({ path: 'test-results/player-codes-desktop.png' });
  await AD.click('[data-act="pc-switch"]'); await w(1500);
  log('switch on: config practice', (await AD.evaluate(() => window.__testRaw.get('config/site')))?.practice);

  // a stranger: no list, no writes
  const X = await mk('stranger'); await X.goto(W); await w(3000);
  log('stranger lists codes:', await X.evaluate(() => window.__try(() => window.__testRaw.list('playercodes'))));
  log('stranger makes a code:', await X.evaluate(() => window.__try(() => window.__testRaw.set('playercodes/ZZZZ9999', { id: 'pzzzzzzzzzzzz', name: 'Me', at: Date.now(), revoked: false }))));
  log('stranger writes a player:', await X.evaluate(() => window.__try(() => window.__testRaw.set('players/pzzzzzzzzzzzz', { name: 'Me', at: Date.now() }))));

  // a player's device
  const D = await mk('device'); await D.goto(W); await w(3000);
  log('device links with the code:', await link(D, code));
  const D2 = await mk('device 2'); await D2.goto(W); await w(3000);
  log('link with a made-up code:', await link(D2, 'NOPE9999'));
  const otherUid = await D2.evaluate(() => window.__testUid());
  log('link someone else\'s device:', await D.evaluate(a => window.__try(() => window.__testRaw.batch([['set', 'playerdev/' + a.uid, { code: a.code, at: '__now' }]])), { uid: otherUid, code }));
  log('linked device reads its profile:', await readProfile(D, pid), '| name', (await D.evaluate(id => window.__testRaw.get('players/' + id), pid))?.name);
  log('unlinked device reads it:', await readProfile(D2, pid));
  log('player code as organiser login:', await D2.evaluate(c => window.__try(() => window.__testRaw.set('organisers/' + window.__testUid(), { code: c, at: Date.now() })), code));

  // New code: same player, old one revoked in the same write
  await AD.click(`[data-act="pc-new"][data-code="${code}"]`); await w(1500);
  const code2 = await text(AD, '#pc-made-code');
  const old = await AD.evaluate(c => window.__testRaw.get('playercodes/' + c), code), nw = await AD.evaluate(c => window.__testRaw.get('playercodes/' + c), code2);
  const D3 = await mk('device 3'); await D3.goto(W); await w(3000); await link(D3, code2);
  log('new code: old revoked', old?.revoked === true, '| same player', code2 !== code && nw?.id === pid && nw?.name === 'Test Player', '| old code device reads', await readProfile(D, pid), '| new code device reads', await readProfile(D3, pid));
  { const t = (await text(AD, '#adm-practice')).toLowerCase(); log('list:', t.includes('revoked') && t.includes('active')); }
  await AD.click(`[data-act="pc-restore"][data-code="${code}"]`); await w(1500);
  log('restore: old code device reads', await readProfile(D, pid));

  // switch off: no new links, existing ones keep reading
  await AD.click('[data-act="pc-switch"]'); await w(1500);
  log('switch off: link', await link(D2, code2), '| linked device still reads', await readProfile(D, pid));

  // phone
  await AD.setViewportSize({ width: 390, height: 844 }); await w(500); await AD.$eval('#adm-practice', e => e.scrollIntoView());
  const ph = await AD.evaluate(() => { const r = document.getElementById('adm-practice'); const btns = [...r.querySelectorAll('button')].filter(x => x.offsetParent);
    return { sideways: document.documentElement.scrollWidth > window.innerWidth + 1, small: btns.filter(x => x.getBoundingClientRect().height < 44).map(x => x.textContent.trim()) }; });
  log('phone 390: sideways', ph.sideways, '| small buttons', JSON.stringify(ph.small));
  await AD.screenshot({ path: 'test-results/player-codes-phone.png' });
  log('errs', JSON.stringify(errs));
  await b.close();
})();
