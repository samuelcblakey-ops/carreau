// owner-keeps: with organiser login on, the admin can let the device that made a competition before login keep control of it
// (Setup → Sharing, admin only: ownerKeeps). Only that competition and only that device: nobody but the admin can set the
// flag, a stranger still can't change anything, and the old-owner limits (rewriting the codes) stay. The owner can then run
// a Movember-sized day (47 players, mêlée doubles, 16 pistes): check-ins, round 1 and a result.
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
  await site({ openTesting: false, organiserLogin: false }); await w(1500);

  // login off: a device makes two competitions the old way (one like Movember in December: 47 players, mêlée doubles, 16 pistes)
  const V = await mk('owner', 390); await V.goto(W); await w(3500);
  const make = async () => { await V.click('[data-act="new-t"]'); await w(2500); if (await V.$('[data-act="wiz-skip"]')) { await V.click('[data-act="wiz-skip"]'); await w(500); } return V.evaluate(() => location.hash.slice(1)); };
  const tid = await make();
  await V.evaluate(async () => { const C = window.__carreau; const t = JSON.parse(JSON.stringify(C.T()));
    Object.assign(t, { name: 'Movember test', entry: 'melee', system: 'swiss', format: 'doubles', meleeMode: 'rounds', checkin: true,
      players: Array.from({ length: 47 }, (_, i) => ({ id: 'p' + (i + 1), name: 'Player ' + (i + 1), active: true })), teams: [],
      courts: Array.from({ length: 16 }, (_, i) => ({ id: 'c' + (i + 1), name: String(i + 1), active: true })) }); await C.saveT(t); });
  await w(2000);
  const tid2 = await make();
  const vUid = await V.evaluate(() => window.__testUid());

  // login on: that device lost control, and can't give itself the flag
  await site({ organiserLogin: true }); await w(2000);
  log('login on, before: owner edits', await raw(V, 'update', `tournaments/${tid}`, { venue: 'x' }),
    '| owner sets ownerKeeps', await raw(V, 'update', `tournaments/${tid}`, { ownerKeeps: true }));

  // the admin ticks "Let the device that made it keep control" in Setup → Sharing
  await AD.goto(W + '#' + tid); await w(4000); await AD.click('[data-tab="setup"]'); await w(2000);
  const tick = await AD.$('[data-check="ownerKeeps"]');
  if (tick) { await AD.evaluate(() => document.querySelector('[data-check="ownerKeeps"]').click()); await w(2500); }
  const saved = await raw(AD, 'get', `tournaments/${tid}`);
  log('admin tick shows', !!tick, '| saved', saved?.ownerKeeps === true);
  await AD.screenshot({ path: process.env.OUT + '/owner-keeps-admin.png', fullPage: true });

  // the owner device runs it again, on its own competition only
  log('after: owner edits', await raw(V, 'update', `tournaments/${tid}`, { venue: 'Stirling' }),
    '| reads the codes', typeof (await raw(V, 'get', `tournaments/${tid}/private/codes`))?.edit === 'string',
    '| the other competition', await raw(V, 'update', `tournaments/${tid2}`, { venue: 'x' }),
    '| turns the flag off', await raw(V, 'update', `tournaments/${tid}`, { ownerKeeps: false }),
    '| rewrites the codes', await raw(V, 'set', `tournaments/${tid}/private/codes`, { edit: 'TAKEBAC1', score: 'TAKEBAC2' }));
  const ST = await mk('stranger'); await ST.goto(W + '#' + tid); await w(3500);
  log('stranger edits', await raw(ST, 'update', `tournaments/${tid}`, { venue: 'y' }),
    '| sets ownerKeeps on the other competition', await raw(ST, 'update', `tournaments/${tid2}`, { ownerKeeps: true }));

  // the owner's screen: organiser again, and a Movember-sized day works (check-ins, round 1, a result)
  await V.goto(W + '#' + tid); await V.reload(); await w(5000);
  const perm = await V.evaluate(() => { const C = window.__carreau; return !!C.S.permFn(C.T()).edit && !!document.querySelector('[data-tab="setup"]'); });
  await V.click('[data-tab="entries"]').catch(() => {}); await w(800);
  for (let i = 1; i <= 46; i++) await V.evaluate(id => document.querySelector(`[data-act="checkin"][data-id="${id}"]`).click(), 'p' + i);
  await w(5000);
  await V.click('[data-tab="draw"]'); await w(800);
  await V.evaluate(() => document.querySelector('[data-act="first-draw"]')?.click()); await w(5000);
  const r1 = await V.evaluate(() => { const C = window.__carreau; const ms = C.MS().filter(m => m.group === 'R1'); const seen = {};
    ms.forEach(m => [...(m.a || []), ...(m.b || [])].forEach(x => seen[x] = (seen[x] || 0) + 1));
    const want = C.T().players.filter(p => p.checkedIn).map(p => p.id); return { games: ms.filter(m => !m.bye).length, ok: want.length === 46 && want.every(x => seen[x] === 1), on: ms.filter(m => m.court && !m.bye).length }; });
  const g = await V.evaluate(() => window.__carreau.MS().find(m => m.group === 'R1' && m.court && !m.bye)?.id);
  const res = await V.evaluate(async id => { try { return await window.__carreau.recordResult(id, 13, 7, true); } catch (e) { return e.code; } }, g); await w(2500);
  log('owner screen: organiser', perm, '| 46 checked in, round 1 games', r1.games, '| everyone in one game', r1.ok, '| all on pistes', r1.on === r1.games + (r1.games ? 0 : 1), '| result saved', res === true);
  await V.screenshot({ path: process.env.OUT + '/owner-keeps-owner.png' });

  // the admin unticks: the device loses control again
  await AD.reload(); await w(4000); await AD.click('[data-tab="setup"]'); await w(2000);
  await AD.evaluate(() => document.querySelector('[data-check="ownerKeeps"]')?.click()); await w(2500);
  log('unticked: owner edits', await raw(V, 'update', `tournaments/${tid}`, { venue: 'z' }));

  // login off: nobody but the admin can make a competition with the flag on
  await site({ organiserLogin: false }); await w(1500);
  const create = (p, extra) => p.evaluate(async extra => { const id = 'tk' + Math.random().toString(36).slice(2, 10);
    try { await window.__testRaw.set('tournaments/' + id, Object.assign({ id, name: 'keeps', ownerUid: window.__testUid(), archived: false, listed: false, featured: false }, extra)); return 'allowed'; } catch (e) { return 'denied ' + e.code; } }, extra);
  log('login off: new competition with ownerKeeps', await create(V, { ownerKeeps: true }), '| without', await create(V, {}), '| admin with it', await create(AD, { ownerKeeps: true }));

  await site({ organiserLogin: false, openTesting: true }); await w(800); // leave the site as the other tests expect it
  log('errs', JSON.stringify(errs)); await b.close();
})();
