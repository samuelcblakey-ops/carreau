// A round can only be drawn once (race-draw-once): two organisers tapping Draw at the same moment for every kind of draw,
// Undo then draw again, an offline draw of a round already drawn on another phone, and the rules on the draw claims.
// "Clean": both phones show the same games, exactly one phone's draw saved and it's the one both show (not a mix of two
// shuffles, nor a round announced on one phone and then replaced by the other's), the draw is listed once, and (Swiss, mêlée, knockout) every team or player is in exactly one first-round game or bye.
const { open, together, w } = require('./two-organisers');
(async () => {
  const log = (...a) => console.log(...a);
  const o = await open({ teams: 12 }); const { A, B, tid, errs } = o;
  const MSG = /was already drawn on another phone\./;
  // what each phone tried to save for a draw, and every toast it showed
  const hook = p => p.evaluate(() => {
    const st = window.__carreau.S.store; window.__sent = []; window.__ok = []; window.__toasts = [];
    if (!st.__wrapped) { const orig = st.setMatches.bind(st);
      st.setMatches = (id, list, ...r) => { const k = list.map(m => m.id + ':' + JSON.stringify([m.a, m.b])).sort().join('|'); window.__sent.push(k);
        const p = orig(id, list, ...r); p.then(() => window.__ok.push(k), () => {}); return p; }; st.__wrapped = true; }
    const el = document.querySelector('#toast');
    if (!window.__tobs) { window.__tobs = new MutationObserver(() => { const x = (el.querySelector('span') || el).textContent.trim(); if (x && !el.hidden) window.__toasts.push(x); });
      window.__tobs.observe(el, { childList: true, characterData: true, subtree: true, attributes: true }); }
  });
  const seen = p => p.evaluate(() => ({ sent: window.__sent, ok: window.__ok, toasts: window.__toasts }));
  const state = (p, g) => p.evaluate(g => { const C = window.__carreau, t = C.T(); const ms = C.MS().filter(m => m.group === g);
    return { draws: t.draws.filter(d => d.id === g).length, games: ms.map(m => m.id + ':' + JSON.stringify([m.a, m.b])).sort().join('|'), n: ms.filter(m => !m.bye).length,
      active: C.activeIds(t), first: ms.filter(m => (m.round || 1) === 1).map(m => [...(m.a || []), ...(m.b || [])]) }; }, g);
  const organiser = p => p.evaluate(() => { const C = window.__carreau, S = C.S; return !!S.permFn(C.T()).edit && !S.denied && S.canWrite !== false; });
  // is the draw clean? first: the only phone whose draw may be kept (the offline case)
  const clean = async (g, { perTeam = false, first = null } = {}) => {
    const a = await state(A, g), b = await state(B, g), sa = await seen(A), sb = await seen(B);
    const same = a.games === b.games && a.draws === 1 && b.draws === 1;
    // online: only one phone's draw saved, and that's the round both show (before the fix both saved, and the later one
    // silently replaced the round the first phone had already announced)
    const saved = [...sa.ok, ...sb.ok]; const one = first ? first.sent.includes(a.games) : saved.length === 1 && saved[0] === a.games;
    let teams = true;
    if (perTeam) { const c = {}; a.first.flat().forEach(x => c[x] = (c[x] || 0) + 1); teams = a.active.every(x => c[x] === 1) && Object.keys(c).every(x => a.active.includes(x)); }
    return { ok: same && one && teams && a.games !== '', n: a.n, a, b, sa, sb };
  };
  const drawBoth = async (shot) => { await hook(A); await hook(B);
    await together(() => A.evaluate(() => document.querySelector('[data-act="first-draw"]').click()), () => B.evaluate(() => document.querySelector('[data-act="first-draw"]').click()));
    if (shot) { await w(1200); for (const [n, p] of [['a', A], ['b', B]]) await p.screenshot({ path: process.env.OUT + `/race-draw-together-${n}.png` }); }
    await w(shot ? 3800 : 5000); };
  const undo = async g => { await A.evaluate(async g => { const C = window.__carreau; if (C.T().draws.some(d => d.id === g)) await C.undoDraw(g); }, g); await w(2500); };
  // A changes the competition (B follows it), both on Draw & results
  const setup = async (cfg, teams) => { await A.evaluate(async ([cfg, teams]) => { const C = window.__carreau; const t = JSON.parse(JSON.stringify(C.T())); Object.assign(t, cfg); if (teams) t.teams = teams; await C.saveT(t); }, [cfg, teams]);
    await w(2500); await A.click('[data-tab="draw"]'); await B.click('[data-tab="draw"]'); await w(800); };
  const mkTeams = (n, f = () => ({})) => Array.from({ length: n }, (_, i) => Object.assign({ id: 'x' + (i + 1), name: 'Team ' + (i + 1), players: [], active: true }, f(i)));

  // 1. Swiss, 12 teams, round 1 together, 4 tries
  await setup({ system: 'swiss', checkin: false });
  let ok = 0, games = 0, firstTry = null;
  for (let i = 0; i < 4; i++) { await drawBoth(!i); const c = await clean('R1', { perTeam: true }); if (c.ok) ok++; games = c.n; if (!i) firstTry = c; await undo('R1'); }
  log(`swiss 12 round 1 together, 4 tries: clean ${ok} of 4 | games ${games}`);
  // the phone whose draw was refused: its toast, and it's still an organiser
  const lost = [firstTry.sa, firstTry.sb].map(s => s.toasts.find(x => MSG.test(x))).find(Boolean);
  log(`second phone: toast ${lost || 'none'} | still organiser ${(await organiser(A)) && (await organiser(B))}`);

  // 2. mêlée, 20 players, round 1 together, 4 tries
  const players = Array.from({ length: 20 }, (_, i) => ({ id: 'p' + (i + 1), name: 'Player ' + (i + 1), active: true }));
  await setup({ entry: 'melee', system: 'swiss', format: 'doubles', meleeMode: 'rounds', players }, []);
  ok = 0; for (let i = 0; i < 4; i++) { await drawBoth(); if ((await clean('R1', { perTeam: true })).ok) ok++; await undo('R1'); }
  log(`melee 20 round 1 together, 4 tries: clean ${ok} of 4`);

  // 3. Barrage, 16 teams
  await setup({ entry: 'teams', system: 'pools', poolSize: 4, players: [] }, mkTeams(16));
  await drawBoth(); log(`barrage 16 together: clean ${(await clean('pools')).ok}`); await undo('pools');

  // 4. random knockout, 16 teams
  await setup({ system: 'knockout', seeding: 'random' });
  await drawBoth(); log(`random knockout 16 together: clean ${(await clean('A', { perTeam: true })).ok}`); await undo('A');

  // 5. EuroCup, 4 clubs
  const clubs = ['North', 'South', 'East', 'West'];
  await setup({ system: 'eurocup', euroFormat: 'rounds' }, mkTeams(4, i => ({ id: 'e' + i, name: clubs[i], club: clubs[i], players: Array.from({ length: 7 }, (_, k) => clubs[i][0] + (k + 1)), genders: ['f', 'f', 'm', 'm', 'm', 'm', 'm'] })));
  await drawBoth(); log(`eurocup 4 clubs together: clean ${(await clean('CL')).ok}`); await undo('CL');

  // 6. back to Swiss: Undo frees the round, so it can be drawn again
  await setup({ system: 'swiss' }, mkTeams(12));
  await drawBoth(); await undo('R1');
  const after = await A.evaluate(() => window.__carreau.T().draws.length);
  await drawBoth(); const c6 = await clean('R1', { perTeam: true });
  log(`undo then draw again: rounds ${after === 0 ? (await A.evaluate(() => window.__carreau.T().draws.filter(d => d.kind === 'round').length)) : 'undo failed'} | clean ${c6.ok}`);
  await undo('R1');

  // 7. A draws round 1 offline; B draws it online; then A is back online
  await hook(A); await hook(B);
  await A.context().setOffline(true); await w(800);
  await A.evaluate(() => document.querySelector('[data-act="first-draw"]').click()); await w(2000);
  await B.evaluate(() => document.querySelector('[data-act="first-draw"]').click()); await w(3500);
  await A.context().setOffline(false); await w(9000);
  const c7 = await clean('R1', { perTeam: true, first: await seen(B) });
  log(`offline draw of a drawn round, after sync: clean ${c7.ok} | toast ${c7.sa.toasts.find(x => MSG.test(x)) || 'none'}`);
  await A.screenshot({ path: process.env.OUT + '/race-draw-a-refused.png' });
  await B.screenshot({ path: process.env.OUT + '/race-draw-b.png' });

  // 8. the rules, straight on the database: R1 is claimed now
  const F = await o.mk('follower'); await F.goto(o.base + '#' + tid); await w(4500);
  const raw = (p, op, path, data) => p.evaluate(async ([op, path, data]) => { try { await window.__testRaw[op](path, data); return 'allowed'; } catch (e) { return e.code || e.message; } }, [op, path, data]);
  const uid = p => p.evaluate(() => window.__testUid());
  const path = id => `tournaments/${tid}/drawn/${id}`;
  const second = await raw(B, 'set', path('R1'), { by: await uid(B), at: Date.now() });
  const follower = await raw(F, 'set', path('ZZ'), { by: await uid(F), at: Date.now() });
  const claim = await raw(A, 'set', path('ZZ'), { by: await uid(A), at: Date.now() }), del = await raw(A, 'del', path('ZZ'));
  log(`rules: second claim ${second} | follower claim ${follower} | organiser claim and delete allowed ${claim === 'allowed' && del === 'allowed'}`);
  log('errs', JSON.stringify(errs.filter(e => !/net::|Failed to fetch|offline|Could not reach|permission|PERMISSION_DENIED/i.test(e))));
  await o.close();
})().catch(e => { console.log('crashed:', e.message); process.exit(1); });
