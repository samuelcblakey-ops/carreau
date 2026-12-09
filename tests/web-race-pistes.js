// One game per piste, even when two organisers finish games at the same moment (race-pistes): results saved together on two
// phones, an offline phone's pistes arriving on top of newer ones, Undo on "Result saved.", and the rules on the pistes.
// Swiss, 36 teams, 5 pistes: round 1 has 5 games on pistes and 13 waiting (enough waiting games for every part).
const { open, together, w } = require('./two-organisers');
(async () => {
  const log = (...a) => console.log(...a);
  const names = Array.from({ length: 36 }, (_, i) => 'Team ' + String(i + 1).padStart(2, '0'));
  const o = await open({ names }); const { A, B, tid, errs } = o;
  const CLASH = /Piste \d+ had two games\./;
  const watchToasts = p => p.evaluate(() => { window.__toasts = []; const el = document.querySelector('#toast');
    new MutationObserver(() => { const x = (el.querySelector('span') || el).textContent.trim(); if (x && !el.hidden) window.__toasts.push(x); }).observe(el, { childList: true, subtree: true, characterData: true, attributes: true }); });
  const toasts = p => p.evaluate(() => window.__toasts);
  // A sets up 5 pistes, no check-in, and draws round 1
  await A.evaluate(async () => { const C = window.__carreau; const t = JSON.parse(JSON.stringify(C.T()));
    Object.assign(t, { system: 'swiss', checkin: false, courts: Array.from({ length: 5 }, (_, i) => ({ id: 'c' + (i + 1), name: String(i + 1), active: true })) }); await C.saveT(t); });
  await w(2500); await A.click('[data-tab="draw"]'); await B.click('[data-tab="draw"]'); await w(800);
  await A.evaluate(() => document.querySelector('[data-act="first-draw"]').click()); await w(5000);
  await watchToasts(A); await watchToasts(B);
  // what a phone shows: games per piste, free pistes, waiting games
  const view = p => p.evaluate(() => { const C = window.__carreau, t = C.T(), ms = C.MS();
    const on = {}; ms.filter(m => !m.done && m.court).forEach(m => on[m.court] = (on[m.court] || 0) + 1);
    const free = t.courts.filter(c => c.active !== false && !on[c.id]).length, waiting = ms.filter(m => !m.done && !m.court && m.a && m.b).length;
    return { one: Object.values(on).every(n => n === 1), free, waiting, sig: ms.map(m => m.id + ':' + (m.done ? 'done' : m.court || '-')).sort().join(',') }; });
  const check = async () => { const a = await view(A), b = await view(B); return { one: a.one && b.one && a.sig === b.sig, full: !(a.waiting && a.free) && a.sig === b.sig, a }; };
  const onPiste = p => p.evaluate(() => window.__carreau.MS().filter(m => !m.done && m.court).sort((x, y) => x.court < y.court ? -1 : 1).map(m => ({ id: m.id, court: m.court })));
  const result = (p, id, sb) => p.evaluate(([id, sb]) => window.__carreau.recordResult(id, 13, sb, true), [id, sb]);
  const r0 = await check();
  log(`round 1: on pistes ${5 - r0.a.free} | waiting ${r0.a.waiting}`);

  // 1. two results saved together on two phones, 5 times
  let one = 0, full = 0;
  for (let i = 0; i < 5; i++) {
    const on = await onPiste(A);
    await together(() => result(A, on[0].id, 4), () => result(B, on[1].id, 6));
    await w(4000);
    const c = await check(); if (c.one) one++; if (c.full) full++;
  }
  log(`two results together, 5 tries: one game per piste ${one} of 5 | no free piste while a game waits ${full} of 5`);
  await A.screenshot({ path: process.env.OUT + '/race-pistes-a.png' }); await B.screenshot({ path: process.env.OUT + '/race-pistes-b.png' });
  await A.setViewportSize({ width: 1100, height: 900 }); await w(800); await A.screenshot({ path: process.env.OUT + '/race-pistes-a-desktop.png' }); await A.setViewportSize({ width: 390, height: 844 });

  // 2. A, offline, saves a result (its phone gives the freed piste to the next waiting game); B, online, saves a result on
  // another piste and then the same game's result, so B sends two games to pistes; then A is back online
  await A.evaluate(() => { window.__toasts = []; }); await B.evaluate(() => { window.__toasts = []; });
  const on2 = await onPiste(A);
  await A.context().setOffline(true); await w(800);
  await result(A, on2[0].id, 5); await w(1500);
  await result(B, on2[1].id, 8); await w(2500);
  await result(B, on2[0].id, 5); await w(2500);
  await A.context().setOffline(false); await w(9000);
  const c2 = await check(); const seen = [...await toasts(A), ...await toasts(B)];
  log(`offline result after sync: one game per piste ${c2.one} | toast ${seen.find(x => CLASH.test(x)) || 'none'}`);
  await A.screenshot({ path: process.env.OUT + '/race-pistes-a-after-sync.png' });

  // 3. Undo on "Result saved." gives the game its piste back
  const g3 = (await onPiste(B))[0];
  await B.evaluate(id => document.querySelector(`[data-match="${id}"]`).click(), g3.id); await w(600);
  await B.evaluate(() => document.querySelector('[data-act="qlose"][data-k="sb"][data-n="7"]').click()); await w(3000);
  await B.evaluate(() => document.querySelector('[data-act="toast-undo"]').click()); await w(4000);
  const back = await A.evaluate(id => { const m = window.__carreau.S.matches[id]; return !m.done && m.court; }, g3.id);
  log(`undo after result: game back on its piste ${back === g3.court && (await check()).one}`);

  // 4. the rules, straight on the database: a follower can't take a piste, a scorer can
  const codes = await A.evaluate(id => window.__testRaw.get(`tournaments/${id}/private/codes`), tid);
  const F = await o.mk('follower'); await F.goto(o.base + '#' + tid); await w(4500);
  const SC = await o.mk('scorer'); await SC.goto(o.base + '#' + tid + '.' + codes.score); await w(5000);
  const raw = (p, path, data) => p.evaluate(async ([path, data]) => { try { await window.__testRaw.set(path, data); return 'allowed'; } catch (e) { return e.code || e.message; } }, [path, data]);
  const follower = await raw(F, `tournaments/${tid}/pistes/c9`, { mid: 'x', at: Date.now() });
  const scorer = await raw(SC, `tournaments/${tid}/pistes/c9`, { mid: 'x', at: Date.now() });
  const extra = await raw(SC, `tournaments/${tid}/pistes/c8`, { mid: 'x', at: Date.now(), by: 'me' });
  log(`rules: follower piste write ${follower} | scorer piste write allowed ${scorer === 'allowed'} | extra field ${extra}`);
  log('errs', JSON.stringify(errs.filter(e => !/net::|Failed to fetch|offline|Could not reach/i.test(e))));
  await o.close();
})().catch(e => { console.log('crashed:', e.message); process.exit(1); });
