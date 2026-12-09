// An older score can't silently overwrite a newer one (race-scores): an offline phone's result arriving after another
// phone's, "Use" on the dialog, two results for one game at the same moment, a knockout winner moved on by the refused
// result, the rules on ver, and the live desk's running score.
const { open, together, w } = require('./two-organisers');
(async () => {
  const log = (...a) => console.log(...a);
  const o = await open({ teams: 8 }); const { A, B, tid, errs } = o;
  await A.evaluate(async () => { const C = window.__carreau; const t = JSON.parse(JSON.stringify(C.T())); Object.assign(t, { system: 'swiss', checkin: false }); await C.saveT(t); });
  await w(2500); await A.click('[data-tab="draw"]'); await B.click('[data-tab="draw"]'); await w(800);
  await A.evaluate(() => document.querySelector('[data-act="first-draw"]').click()); await w(5000);
  const SP = await o.mk('spectator'); await SP.goto(o.base + '#' + tid); await w(5000);
  const games = await A.evaluate(() => window.__carreau.MS().filter(m => m.group === 'R1' && !m.bye).map(m => m.id).sort());
  const score = (p, id) => p.evaluate(id => { const m = window.__carreau.S.matches[id]; return m ? `${m.sa}-${m.sb}` : 'gone'; }, id);
  const result = (p, id, sa, sb) => p.evaluate(([id, sa, sb]) => window.__carreau.recordResult(id, sa, sb, true), [id, sa, sb]);
  const asked = p => p.evaluate(() => { const d = document.querySelector('#modal [role="alertdialog"]'); return d ? [d.querySelector('h3').textContent.trim(), ...[...d.querySelectorAll('button')].map(b => b.textContent.trim())].join(' | ') : ''; });
  const organiser = p => p.evaluate(() => { const C = window.__carreau, S = C.S; return !!S.permFn(C.T()).edit && !S.denied && S.canWrite !== false; });

  // 1. A, offline, enters 13-5; B, online, enters 13-8 for the same game; then A is back online
  const g1 = games[0];
  await A.context().setOffline(true); await w(800);
  await result(A, g1, 13, 5); await w(1000);
  await result(B, g1, 13, 8); await w(2500);
  await A.context().setOffline(false); await w(9000);
  log(`offline 13-5 then online 13-8: A shows ${await score(A, g1)} | B shows ${await score(B, g1)} | spectator ${await score(SP, g1)}`);
  log(`A asked: ${await asked(A) || 'nothing'}`);
  await A.screenshot({ path: process.env.OUT + '/race-scores-dialog.png' });
  await A.setViewportSize({ width: 1100, height: 900 }); await w(600); await A.screenshot({ path: process.env.OUT + '/race-scores-dialog-desktop.png' }); await A.setViewportSize({ width: 390, height: 844 }); await w(400);

  // 2. A taps "Use 13–5": a correction, on every screen
  await A.evaluate(() => document.querySelector('[data-act="conf-use"]')?.click()); await w(4000);
  const all = [await score(A, g1), await score(B, g1), await score(SP, g1)];
  const corr = await B.evaluate(id => !!window.__carreau.S.matches[id].corrected, g1);
  log(`use mine: every screen ${all.every(x => x === all[0]) ? all[0] : all.join('/')} | corrected ${corr}`);
  for (const [n, p] of [['a', A], ['b', B], ['spectator', SP]]) await p.screenshot({ path: process.env.OUT + `/race-scores-after-use-${n}.png` });

  // 3. A and B save different results for one game, together
  const g2 = games[1];
  await together(() => result(A, g2, 13, 4), () => result(B, g2, 13, 9));
  await w(5000);
  const s3 = [await score(A, g2), await score(B, g2), await score(SP, g2)];
  const askA = await asked(A), askB = await asked(B);
  log(`two results together: one kept on every screen ${s3.every(x => x === s3[0]) && /^13-[49]$/.test(s3[0])} | other phone asked ${!!askA !== !!askB} | still organiser ${(await organiser(A)) && (await organiser(B))}`);
  for (const p of [A, B]) await p.evaluate(() => document.querySelector('[data-act="conf-keep"]')?.click()); await w(800);

  // 4. a knockout of 8: A, offline, gives a quarter-final to one team; B, online, to the other; then A is back online
  await A.evaluate(async () => { const C = window.__carreau; await C.addDraw(C.createBracket(C.T(), 'K', 'Cup', C.activeIds(C.T()).slice(0, 8), { random: true })); }); await w(4000);
  const q = await A.evaluate(() => { const m = window.__carreau.MS().find(m => m.bracket === 'K' && m.round === 1 && m.a && m.b && m.next); return { id: m.id, a: m.a, b: m.b, next: m.next }; });
  await A.context().setOffline(true); await w(800);
  await result(A, q.id, 13, 2); await w(1000);
  await result(B, q.id, 2, 13); await w(2500);
  await A.context().setOffline(false); await w(10000);
  const sf = p => p.evaluate(([n, s]) => JSON.stringify(window.__carreau.S.matches[n.id]?.[s] || null), [q.next, q.next.side]);
  log(`knockout: semi-final has the kept winner ${(await sf(A)) === JSON.stringify(q.b) && (await sf(B)) === JSON.stringify(q.b) && (await sf(SP)) === JSON.stringify(q.b)}`);
  await A.evaluate(() => document.querySelector('[data-act="conf-keep"]')?.click()); await w(800);

  // 5. the rules, straight on the database
  const path = id => `tournaments/${tid}/matches/${id}`;
  const ver = await B.evaluate(id => window.__testRaw.get(`tournaments/${window.__carreau.S.tid}/matches/${id}`).then(m => m.ver || 0), g1);
  const batch = (p, ops) => p.evaluate(async ops => { try { await window.__testRaw.batch(ops); return 'allowed'; } catch (e) { return e.code || e.message; } }, ops);
  const stale = await batch(B, [['update', path(g1), { sa: 13, sb: 1, ver, verAt: '__now' }]]);
  const next = await batch(B, [['update', path(g1), { sa: 13, sb: 5, ver: ver + 1, verAt: '__now' }]]);
  const plain = await batch(B, [['update', path(g1), { court: null }]]);
  log(`rules: stale ver ${stale} | next ver allowed ${next === 'allowed'} | write without ver allowed ${plain === 'allowed'}`);

  // 6. the live desk's running score on a game still being played (no ver) still saves
  const g4 = games[3];
  const live = await B.evaluate(async id => { const C = window.__carreau; try { await C.S.store.updateMatch(C.S.tid, id, { sa: 5, sb: 3 }); return true; } catch (e) { return e.code; } }, g4);
  await w(1500);
  log(`live desk running score still saves: ${live === true && (await score(A, g4)) === '5-3'}`);
  log('errs', JSON.stringify(errs.filter(e => !/net::|Failed to fetch|offline|Could not reach/i.test(e))));
  await o.close();
})().catch(e => { console.log('crashed:', e.message); process.exit(1); });
