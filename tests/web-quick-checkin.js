// merge-queue: one phone checking players in as fast as they can be tapped (a registration desk at a 47-player mêlée) keeps
// every check-in, on its own screen, on the server and on a second organiser's phone. On 11 Dec, before the queue, 46 quick
// taps lost 1 to 4 check-ins (each tap was its own transaction; too many collided and fell back to the plain write).
const { open, w } = require('./two-organisers');
(async () => {
  const log = (...a) => console.log(...a);
  const o = await open({ teams: 4 }); const { A, B, tid, errs } = o;
  await A.evaluate(async () => { const C = window.__carreau; const t = JSON.parse(JSON.stringify(C.T()));
    Object.assign(t, { entry: 'melee', system: 'swiss', format: 'doubles', meleeMode: 'rounds', checkin: true, teams: [],
      players: Array.from({ length: 47 }, (_, i) => ({ id: 'p' + (i + 1), name: 'Player ' + (i + 1), active: true })) }); await C.saveT(t); });
  await w(3000); await A.click('[data-tab="entries"]'); await w(1200);
  let missed = 0;
  for (let i = 1; i <= 46; i++) missed += await A.evaluate(id => { const b = document.querySelector(`[data-act="checkin"][data-id="${id}"]`); if (!b) return 1; b.click(); return 0; }, 'p' + i);
  const t0 = Date.now(); let server = 0;
  while (Date.now() - t0 < 40000) { server = await A.evaluate(id => window.__testRaw.get('tournaments/' + id).then(t => t.players.filter(p => p.checkedIn).length), tid); if (server >= 46) break; await w(500); }
  await w(6000); // past the 5 s that a saved change stays laid on the screen
  server = await A.evaluate(id => window.__testRaw.get('tournaments/' + id).then(t => t.players.filter(p => p.checkedIn).length), tid);
  const here = await A.evaluate(() => window.__carreau.T().players.filter(p => p.checkedIn).length);
  const there = await B.evaluate(() => window.__carreau.T().players.filter(p => p.checkedIn).length);
  log(`46 quick check-ins on one phone: taps missed ${missed} | on the server ${server} | this phone ${here} | other phone ${there}`);
  log('errs', JSON.stringify(errs.filter(e => !/net::|Failed to fetch|offline|Could not reach/i.test(e))));
  await o.close();
})().catch(e => { console.log('crashed:', e.message); process.exit(1); });
