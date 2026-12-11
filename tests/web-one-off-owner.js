// one-off-owner (TEMPORARY, remove with the rule after Mon 14 Dec 2026): with organiser login on, the device that made
// competition t9jw2j7e before login keeps running it until the end of Monday 14 Dec. Only that competition and that device:
// its other competitions stay locked, a stranger still can't change anything, and it still can't rewrite the private codes.
// The owner then runs a day like the real one (47 players, mêlée doubles, 16 pistes): check-ins, round 1 and a result.
// After 14 Dec the same checks expect the old lock back, so this test never turns into a date bomb.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
(async () => {
  const b = await chromium.launch(); const errs = []; const W = process.env.WEB_URL;
  const w = ms => new Promise(r => setTimeout(r, ms)); const log = (...a) => console.log(...a);
  const mk = async (n, width = 1100) => { const c = await b.newContext({ viewport: { width, height: 900 } }); await c.addInitScript(() => { window.__CARREAU_EMULATOR = true; });
    const p = await c.newPage(); p.on('pageerror', e => errs.push(n + ': ' + e.message)); return p; };
  const raw = (p, op, pth, data) => p.evaluate(async ([op, pth, data]) => { try { const r = await window.__testRaw[op](pth, data); return op === 'get' ? r : 'allowed'; } catch (e) { return 'denied ' + e.code; } }, [op, pth, data]);
  const ADMIN = fs.readFileSync(path.join(__dirname, '..', 'firestore.rules'), 'utf8').match(/token\.email in \['([^']+)'/)[1];
  const AD = await mk('admin'); await AD.goto(W + '#admin'); await AD.waitForFunction(() => !!window.__testGoogle, null, { timeout: 30000 }); await w(1500);
  await AD.evaluate(e => window.__testGoogle(e), ADMIN); await w(3500);
  const site = d => AD.evaluate(d => window.__testSetSite(d), d);
  const ID = 't9jw2j7e', open = Date.now() < Date.UTC(2026, 11, 15);
  await raw(AD, 'del', `tournaments/${ID}`); // a retry starts clean
  await site({ openTesting: false, organiserLogin: false }); await w(1500);

  // login off: a device makes a competition the old way, copied to the one-off id, and another one
  const V = await mk('owner', 390); await V.goto(W); await w(3500);
  await V.click('[data-act="new-t"]'); await w(2500); if (await V.$('[data-act="wiz-skip"]')) { await V.click('[data-act="wiz-skip"]'); await w(500); }
  const made = await V.evaluate(() => JSON.parse(JSON.stringify(window.__carreau.T())));
  const copy = Object.assign({}, made, { id: ID, name: 'One-off test', entry: 'melee', system: 'swiss', format: 'doubles', meleeMode: 'rounds', checkin: true, teams: [],
    players: Array.from({ length: 47 }, (_, i) => ({ id: 'p' + (i + 1), name: 'Player ' + (i + 1), active: true })),
    courts: Array.from({ length: 16 }, (_, i) => ({ id: 'c' + (i + 1), name: String(i + 1), active: true })), draws: [], updated: Date.now() });
  log('setup: owner makes the competition', await raw(V, 'set', `tournaments/${ID}`, copy),
    '| and its codes', await raw(V, 'set', `tournaments/${ID}/private/codes`, { edit: 'ORIGIN11', score: 'ORIGIN22' }));
  const other = made.id;

  // login on: the one-off device runs it; nothing else changes
  await site({ organiserLogin: true }); await w(2000);
  const want = open ? 'allowed' : 'denied permission-denied';
  log(`login on: owner edits it as expected ${(await raw(V, 'update', `tournaments/${ID}`, { venue: 'Stirling' })) === want}`,
    '| its other competition', await raw(V, 'update', `tournaments/${other}`, { venue: 'x' }),
    '| rewrites the codes', await raw(V, 'set', `tournaments/${ID}/private/codes`, { edit: 'TAKEBAC1', score: 'TAKEBAC2' }));
  const ST = await mk('stranger'); await ST.goto(W + '#' + ID); await w(3500);
  log('stranger edits', await raw(ST, 'update', `tournaments/${ID}`, { venue: 'y' }));

  // the owner's screen: organiser again (until the end of 14 Dec), and the day works: check-ins, round 1, a result
  await V.goto(W + '#' + ID); await V.reload(); await w(5000);
  const perm = await V.evaluate(() => { const C = window.__carreau; return !!C.S.permFn(C.T()).edit && !!document.querySelector('[data-tab="setup"]'); });
  let day = 'skipped (after 14 Dec)';
  if (open) {
    await V.click('[data-tab="entries"]'); await w(800);
    for (let i = 1; i <= 46; i++) await V.evaluate(id => document.querySelector(`[data-act="checkin"][data-id="${id}"]`).click(), 'p' + i);
    await w(5000);
    await V.click('[data-tab="draw"]'); await w(800);
    await V.evaluate(() => document.querySelector('[data-act="first-draw"]')?.click()); await w(5000);
    const r1 = await V.evaluate(() => { const C = window.__carreau; const ms = C.MS().filter(m => m.group === 'R1'); const seen = {};
      ms.forEach(m => [...(m.a || []), ...(m.b || [])].forEach(x => seen[x] = (seen[x] || 0) + 1));
      const want = C.T().players.filter(p => p.checkedIn).map(p => p.id);
      return { games: ms.filter(m => !m.bye).length, ok: want.length === 46 && want.every(x => seen[x] === 1), on: ms.filter(m => m.court && !m.bye).length }; });
    const g = await V.evaluate(() => window.__carreau.MS().find(m => m.group === 'R1' && m.court && !m.bye)?.id);
    const res = await V.evaluate(async id => { try { return await window.__carreau.recordResult(id, 13, 7, true); } catch (e) { return e.code; } }, g); await w(2500);
    const server = (await raw(AD, 'get', `tournaments/${ID}`)).players.filter(p => p.checkedIn).length;
    day = `46 checked in ${server === 46} | everyone in round 1 once ${r1.ok} | all games on pistes ${r1.games > 0 && r1.on === r1.games} | result saved ${res === true}`;
    await V.screenshot({ path: process.env.OUT + '/one-off-owner.png' });
  }
  log(`owner screen: organiser as expected ${perm === open} | ${day}`);

  await raw(AD, 'del', `tournaments/${ID}`);
  await site({ organiserLogin: false, openTesting: true }); await w(800); // leave the site as the other tests expect it
  log('errs', JSON.stringify(errs)); await b.close();
})();
