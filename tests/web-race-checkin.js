// Two organisers changing the same list at the same moment both keep their change (race-comp-merge): two check-ins together,
// two new teams together, a withdrawal and a check-in together, the same team renamed on both, an offline check-in, and a
// round 1 drawn after all that.
const { open, together, w } = require('./two-organisers');
(async () => {
  const log = (...a) => console.log(...a);
  const o = await open({ teams: 12, checkin: true }); const { A, B, tid, errs } = o;
  const comp = p => p.evaluate(id => JSON.parse(JSON.stringify(window.__carreau.S.tournaments[id])), tid);
  const ids = (await comp(A)).teams.map(x => x.id);
  // every toast each phone shows (a change that didn't save, or "You can follow this competition but not change it.")
  const watchToasts = p => p.evaluate(() => { window.__toasts = []; const el = document.querySelector('#toast');
    new MutationObserver(() => { const x = (el.querySelector('span') || el).textContent.trim(); if (x && !el.hidden) window.__toasts.push(x); }).observe(el, { childList: true, subtree: true, characterData: true, attributes: true }); });
  await watchToasts(A); await watchToasts(B);
  const bad = async () => { let n = 0; for (const p of [A, B]) n += (await p.evaluate(() => window.__toasts)).filter(x => /didn't save|couldn't be saved|follow this competition/.test(x)).length; return n; };
  const tap = (p, act, id) => p.evaluate(([act, id]) => document.querySelector(`[data-act="${act}"][data-id="${id}"]`).click(), [act, id]);
  // a change made the way the app makes one: a copy of the competition, changed, then saved
  const change = (p, op) => p.evaluate(async op => { const C = window.__carreau; const t = JSON.parse(JSON.stringify(C.T()));
    if (op.add) t.teams.push(op.add); if (op.rename) t.teams.find(x => x.id === op.rename[0]).name = op.rename[1]; await C.saveT(t); }, op);
  const team = (t, id) => t.teams.find(x => x.id === id);
  const onBoth = async f => f(await comp(A)) && f(await comp(B));

  // 1. A and B check in two different teams together, 10 times (then out again, for tries 7 to 10)
  let kept = 0;
  for (let i = 0; i < 10; i++) {
    const x = ids[(2 * i) % 12], y = ids[(2 * i + 1) % 12], want = i < 6;
    await together(() => tap(A, 'checkin', x), () => tap(B, 'checkin', y));
    await w(2500);
    if (await onBoth(t => !!team(t, x).checkedIn === want && !!team(t, y).checkedIn === want)) kept++;
  }
  log(`two check-ins together, 10 tries: ${kept} of 10 kept`);
  await A.screenshot({ path: process.env.OUT + '/race-checkin-a.png', fullPage: true });
  await B.screenshot({ path: process.env.OUT + '/race-checkin-b.png', fullPage: true });

  // 2. a new team on each phone, together
  await together(() => change(A, { add: { id: 'eA1', name: 'Added on A', players: [], club: '', active: true } }),
    () => change(B, { add: { id: 'eB1', name: 'Added on B', players: [], club: '', active: true } }));
  await w(2500);
  log(`two teams added together: both listed ${await onBoth(t => !!team(t, 'eA1') && !!team(t, 'eB1'))}`);

  // 3. A withdraws a team (checked in) while B checks another in (checked out by try 7)
  await together(() => tap(A, 'toggle-e', ids[9]), () => tap(B, 'checkin', ids[0]));
  await w(2500);
  log(`withdraw on A, check in on B together: both kept ${await onBoth(t => team(t, ids[9]).active === false && !!team(t, ids[0]).checkedIn)}`);

  // 4. the same team renamed on both phones: the one that reaches the server last wins, with no error
  await together(() => change(A, { rename: [ids[11], 'Renamed on A'] }), () => change(B, { rename: [ids[11], 'Renamed on B'] }));
  await w(2500);
  const na = team(await comp(A), ids[11]).name, nb = team(await comp(B), ids[11]).name;
  log(`same team renamed on both: one of the two names ${na === nb && /^Renamed on [AB]$/.test(na)} | errs on phones ${await bad()}`);

  // 5. A checks a team in while offline, then is back online
  const z = ids[1]; // checked out by try 7
  await A.context().setOffline(true); await w(800);
  await tap(A, 'checkin', z); await w(1200);
  await A.context().setOffline(false); await w(7000);
  log(`offline check-in after sync: kept ${await onBoth(t => !!team(t, z).checkedIn)}`);

  // 6. round 1: every checked-in team is drawn
  await A.click('[data-tab="draw"]'); await w(800);
  await A.evaluate(() => document.querySelector('[data-act="first-draw"]').click()); await w(4000);
  const drawn = await B.evaluate(() => { const C = window.__carreau, t = C.T(); const inR1 = new Set(C.MS().filter(m => m.group === 'R1').flatMap(m => [...(m.a || []), ...(m.b || [])]));
    const want = t.teams.filter(x => x.active !== false && x.checkedIn).map(x => x.id); return want.length > 0 && want.every(id => inR1.has(id)) && inR1.size === want.length; });
  log(`round 1 after the check-ins: every checked-in team drawn ${drawn}`);
  log('errs', JSON.stringify(errs.filter(e => !/net::|Failed to fetch|offline|Could not reach/i.test(e))));
  await o.close();
})().catch(e => { console.log('crashed:', e.message); process.exit(1); });
