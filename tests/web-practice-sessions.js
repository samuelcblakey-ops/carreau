// My game sessions (practice-logger) on the emulators: a linked device saves finished sessions under its own player and
// can delete them; nobody edits one, nobody else reads or writes them, and nothing new is saved while My game is off.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
(async () => {
  const ADMIN = fs.readFileSync(path.join(__dirname, '..', 'firestore.rules'), 'utf8').match(/token\.email in \['([^']+)'/)[1];
  const b = await chromium.launch(); const errs = []; const W = process.env.WEB_URL;
  const mk = async (n, width = 1100) => { const c = await b.newContext({ viewport: { width, height: 900 } }); await c.addInitScript(() => { window.__CARREAU_EMULATOR = true; window.__try = async f => { try { await f(); return 'true'; } catch (e) { return 'blocked ' + e.code; } }; }); const p = await c.newPage();
    p.on('pageerror', e => errs.push(n + ': ' + e.message)); return p; };
  const w = ms => new Promise(r => setTimeout(r, ms)); const log = (...a) => console.log(...a);
  const text = (p, s) => p.evaluate(sel => (document.querySelector(sel)?.innerText || '').replace(/\s+/g, ' ').trim(), s);
  const link = (p, code) => p.evaluate(c => window.__try(() => window.__testRaw.batch([['set', 'playerdev/' + window.__testUid(), { code: c, at: '__now' }]])), code);
  const DOC = { sc: 'point-ladder', v: 1, start: 1765200000000, at: '__now', surface: 'gravel', total: 8, max: 15,
    rounds: [{ k: 'point', d: 6, sit: 'open', tech: '', p: false, scene: '', b: [{ s: 5, x: -3, y: -8 }, { s: 3, x: 12, y: 20 }, { s: 0, x: null, y: null }] }] };
  const put = (p, pid, sid, extra) => p.evaluate(a => window.__try(() => window.__testRaw.batch([['set', `players/${a.pid}/sessions/${a.sid}`, Object.assign({}, a.d, a.extra)]])), { pid, sid, d: DOC, extra: extra || {} });
  const read = (p, pid, sid) => p.evaluate(a => window.__testRaw.get(`players/${a.pid}/sessions/${a.sid}`).then(d => d ? 'true' : 'missing', e => 'blocked ' + e.code), { pid, sid });

  // the admin makes a player code and switches My game on
  const AD = await mk('admin'); await AD.goto(W + '#admin'); await w(2500); await AD.evaluate(e => window.__testGoogle(e), ADMIN); await w(3000);
  await AD.evaluate(() => window.__testSetSite({ practice: true })); await w(800);
  await AD.fill('#pc-name', 'Session Player'); await AD.click('[data-act="pc-make"]'); await w(1500);
  const code = await text(AD, '#pc-made-code'), pid = (await AD.evaluate(c => window.__testRaw.get('playercodes/' + c), code))?.id || '';

  // the player's device links, then saves a session the way the logger does (S.practice.save)
  const D = await mk('device', 390); await D.goto(W); await w(3000); await link(D, code);
  await D.goto(W + 'practice/'); await D.reload(); await w(3500); // My game's own app (practice-app): the full site's #practice goes here
  const saved = await D.evaluate(async d => { try { const x = Object.assign({}, d); x.at = null; await window.__carreau.S.practice.save(x, 'sTESTONE0001'); return 'true'; } catch (e) { return 'blocked ' + e.code; } }, DOC);
  log('linked device saves:', saved, '| reads it back', await read(D, pid, 'sTESTONE0001'));
  log('save twice: true', await D.evaluate(async d => { try { const x = Object.assign({}, d); x.at = null; await window.__carreau.S.practice.save(x, 'sTESTONE0001'); return 'true'; } catch (e) { return 'blocked ' + e.code; } }, DOC));
  log('wrong player: blocked', (await put(D, 'pzzzzzzzzzzzz', 'sX1')).replace('blocked ', ''));
  const D2 = await mk('device 2'); await D2.goto(W); await w(3000);
  log('unlinked device saves:', await put(D2, pid, 'sX2'));
  log('extra field:', await put(D, pid, 'sX3', { note: 'hi' }));
  log('total over max:', await put(D, pid, 'sX4', { total: 20 }));
  // how the ground played (practice-ground): easy, medium or hard; anything else refused; none (an older client) still saves
  { const r = x => x === 'true' ? 'saved' : x === 'blocked permission-denied' ? 'denied' : x;
    log(`ground hard: ${r(await put(D, pid, 'sG1', { ground: 'hard', surface: '' }))} | ground swamp: ${r(await put(D, pid, 'sG2', { ground: 'swamp', surface: '' }))} | no ground: ${r(await put(D, pid, 'sG3', { surface: '' }))}`); }
  log('edit a saved session:', await D.evaluate(a => window.__try(() => window.__testRaw.update(`players/${a.pid}/sessions/sTESTONE0001`, { total: 9 })), { pid }));
  log('other device reads:', await read(D2, pid, 'sTESTONE0001'));
  log('admin reads:', await read(AD, pid, 'sTESTONE0001'));
  log('delete own:', await D.evaluate(() => window.__carreau.S.practice.del('sTESTONE0001').then(() => 'true', e => 'blocked ' + e.code)), '| gone', await read(D, pid, 'sTESTONE0001'));
  await put(D, pid, 'sTESTTWO0002');
  // switched off: nothing new saved, what's there stays readable
  await AD.evaluate(() => window.__testSetSite({ practice: false })); await w(800);
  log('switched off: save', await put(D, pid, 'sX5'), '| read', await read(D, pid, 'sTESTTWO0002'));
  // a replaced code: the old device reads nothing
  await AD.click(`[data-act="pc-new"][data-code="${code}"]`); await w(1500);
  log('revoked code: read', await read(D, pid, 'sTESTTWO0002'));
  log('errs', JSON.stringify(errs));
  await b.close();
})();
