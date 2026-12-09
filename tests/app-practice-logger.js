// My game sessions (practice-logger) in the local build, with a fake linked device that records what's saved: starting a
// session, the pass-or-fail buttons (practice-pass-fail), undo, carrying on after a reload, pressure boules,
// the summary with its insights, saving and deleting.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(process.env.APP_URL); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(300);
  // the fake linked device, and helpers the steps share (set again after each reload)
  const setup = () => p.evaluate(() => {
    window.__saved = []; window.__dels = [];
    window.__carreau.S.practice = { state: () => ({ name: "Test Player", on: true, pid: "pTEST" }), save: async (d, sid) => { window.__saved.push(JSON.parse(JSON.stringify(d))); return { ok: true, id: sid }; },
      del: async sid => { window.__dels.push(sid); }, link() {}, unlink() {} };
    const q = s => document.querySelector(s), qa = s => [...document.querySelectorAll(s)], w = ms => new Promise(r => setTimeout(r, ms));
    const txt = e => e ? e.textContent.replace(/\s+/g, ' ').trim() : null;
    const run = () => JSON.parse(localStorage.getItem('carreau-pr-run:pTEST') || 'null');
    const act = async (a, s) => { q(`[data-act="${a}"]${s != null ? `[data-s="${s}"]` : ''}`).click(); await w(90); };
    // a tap on one of the result buttons (pass, short, long, carreau, hit, miss), and the buttons' words without the ✓
    const res = async (...rs) => { for (const r of rs) { q(`[data-act="pr-res"][data-r="${r}"]`).click(); await w(90); } };
    const btns = () => qa('.pr-rb b').map(b => txt(b).replace(/^✓\s*/, '')).join(','), small = () => qa('.pr-rb small').map(txt).join(',');
    const go = async h => { location.hash = h; await w(220); };
    window.__h = { q, qa, w, txt, run, act, res, btns, small, go };
  });
  await setup();
  const step = f => p.evaluate(f).then(L => { L.forEach(l => console.log(l)); }, async e => console.log('ERROR ' + e.message));
  const shot = async name => { for (const t of ['light', 'dark']) { await p.evaluate(t => { document.documentElement.dataset.theme = t; }, t); await p.waitForTimeout(80); await p.screenshot({ path: `test-results/${name}-${t}.png` }); }
    await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; }); };

  await step(async () => { const { q, qa, w, go, txt } = window.__h; const L = [];
    await go('#practice.point-ladder'); q('#pr-start').click(); await w(250);
    L.push(`start: hash ${location.hash} | ground buttons ${qa('[data-act="pr-ground"]').length} | let's go ${!!q('[data-act="pr-go"]')}`);
    // Ground (practice-ground): worded for a shooting, a pointing and a mixed session; nothing ticked the first time
    const opts = () => qa('[data-act="pr-ground"]').map(x => `${txt(x.querySelector('b'))} ${txt(x.querySelector('span'))}`);
    const pl = opts(); await go('#practice.shoot-ladder.go'); const sl = opts(), head = txt(q('#pr-ground h3')); await go('#practice.the30.go'); const t30 = opts(); await go('#practice.point-ladder.go');
    L.push(`before shoot-ladder: ${head} | ${sl.join(' | ')}`);
    L.push(`before point-ladder: ${pl[2]} | before the30: ${t30[2]}`);
    q('[data-act="pr-go"]').click(); await w(120);
    L.push(`no ground: let's go blocked ${!window.__h.run() && !!q('#pr-before')} | ${txt(q('#pr-grd-err'))}`);
    L.push(`phone 390: ground options fit ${qa('[data-act="pr-ground"]').every(x => { const r = x.getBoundingClientRect(); return r.right <= 390 && r.height >= 56; }) && document.documentElement.scrollWidth <= 390}`);
    q('[data-act="pr-ground"][data-v="hard"]').click(); await w(80);
    L.push(`picked: hard ticked ${q('[data-act="pr-ground"][data-v="hard"]').getAttribute('aria-pressed')} | error gone ${!q('#pr-grd-err')}`); return L; });
  await shot('practice-ground');
  await step(async () => { const { q, txt, act, res, btns } = window.__h; const L = [];
    await act('pr-go');
    L.push(`round 1: ${txt(q('.pr-top-r'))} | call ${txt(q('.pr-call'))}`);
    L.push(`point round: buttons ${btns()} | target ${!!q('#pr-target')}`);
    await res('pass', 'short'); return L; });
  await shot('practice-round');
  await step(async () => { const { q, txt, act, run, res } = window.__h; const L = [];
    await res('long'); L.push(`logged: ${run().rounds[0].b.map(b => b.r).join(',')} | top ${txt(q('.pr-pts'))}`);
    await act('pr-next'); await res('pass', 'short', 'long');
    await act('pr-undo'); L.push(`undo: boules ${run().rounds[1].b.length}`);
    return L; });
  // a reload mid-round: the hub offers to carry on, with every boule kept
  await p.reload(); await p.waitForTimeout(300); await setup();
  await step(async () => { const { q, qa, w, txt, act, go } = window.__h; const L = [];
    await go('#practice'); const c = q('#pr-carry');
    L.push(`reload mid-round: carry on card ${!!c} | ${txt(c?.querySelector(':scope > span[data-notr]'))}`);
    c.querySelector('a.btn').click(); await w(250);
    L.push(`carry on: boules kept ${qa('.pr-dots span.on').length === 2 && /Round 2 of 10/.test(txt(q('.pr-top-r')))}`);
    await window.__h.res('pass'); L.push(`round done: ${txt(q('#pr-endbar span span'))} | next ${!!q('[data-act="pr-next"]')}`); return L; });
  await shot('practice-endbar');
  await step(async () => { const { q, qa, w, txt, act, run, res } = window.__h; const L = [];
    // rounds 3 to 10 (6,7 done): 2,3,1,2,3,2,2,3 passes, so 21 of 30 in all
    for (const rs of [['pass', 'pass', 'short'], ['pass', 'pass', 'pass'], ['pass', 'short', 'short'], ['pass', 'pass', 'short'], ['pass', 'pass', 'pass'], ['pass', 'pass', 'short'], ['pass', 'pass', 'long']]) { await act('pr-next'); await res(...rs); }
    const order = run().rounds.map(r => r.d).join(','); // 30 boules (practice-30-boules): up the ladder and back down
    await act('pr-next'); await res('pass', 'pass', 'pass');
    L.push(`ladder order: ${order}`);
    L.push(`last round button: ${txt(q('[data-act="pr-next"]'))}`);
    await act('pr-next'); await w(150);
    L.push(`summary: ${txt(q('.pr-total'))} | ${txt(q('.pr-outof'))} | rows ${qa('.pr-row').length} | row ${txt(qa('.pr-row')[2]?.querySelector('.pr-row-c')).replace(/^Point · /, '')} · ${txt(qa('.pr-row')[2]?.querySelector('.pr-row-n'))}`);
    L.push(`insight short: ${qa('.pr-ins li').map(txt).find(x => /^Most/.test(x))}`);
    const d = window.__saved[0], nested = v => Array.isArray(v) ? v.some(x => Array.isArray(x) || nested(x)) : v && typeof v === 'object' ? Object.values(v).some(nested) : false;
    L.push(`saved doc: ground ${d.ground} | surface ${JSON.stringify(d.surface)} | keys ${Object.keys(d).join(',')}`);
    L.push(`summary hard: ${txt(q('#pr-grd-sum'))} | headline ${txt(q('.pr-total'))}`);
    L.push(`saved: v ${d.v} | boule keys ${[...new Set(d.rounds.flatMap(r => r.b.flatMap(Object.keys)))].join(',')} | total ${d.total} | max ${d.max} | arrays in arrays ${nested(d)}`);
    L.push(`saved: run cleared ${!run()} | status ${txt(q('#pr-status'))}`);
    return L; });
  await shot('practice-summary');
  await p.setViewportSize({ width: 1280, height: 900 }); await p.screenshot({ path: 'test-results/practice-summary-desktop.png', fullPage: true }); await p.setViewportSize({ width: 390, height: 844 });
  await step(async () => { const { q, qa, txt, act, go } = window.__h; const L = [];
    await act('pr-del'); const conf = txt(q('#pr-del p')); await act('pr-del-yes');
    L.push(`delete: confirm ${conf === "Delete this session? It can't be undone."} | del called ${window.__dels.length === 1 && !!window.__dels[0]} | hash ${location.hash}`);
    await go('#practice.shoot-ladder.go'); await act('pr-go'); window.__sb = window.__h.btns();
    await window.__h.res('carreau', 'hit', 'miss'); await act('pr-next'); await window.__h.res('carreau'); return L; });
  await shot('practice-shooting');
  await step(async () => { const { q, qa, w, txt, act, run, res, btns, small, go } = window.__h; const L = [];
    await go('#practice.blocker.go'); L.push(`start another while unfinished: asks ${!!q('#pr-ask') && /unfinished Shooting ladder/.test(txt(q('#pr-ask')))}`);
    q('#pr-ask a.btn').click(); await w(250);
    await res('hit', 'hit'); await act('pr-next'); for (let i = 0; i < 8; i++) { await res('miss', 'miss', 'miss'); await act('pr-next'); } await w(100); // rounds 3 to 10 all missed
    L.push(`insight carreau: ${qa('.pr-ins li').map(txt).find(x => /^Carreaux/.test(x))}`);
    await go('#practice.shoot-jack.go'); await act('pr-go'); const jb = btns();
    L.push(`shoot round: buttons ${window.__sb} | jack round: buttons ${jb}`);
    { await go('#practice.carreau-hunt.go'); await act('pr-replace'); await act('pr-go'); await res('hit'); const r0 = run().rounds[0], P = b => window.__carreau.prResult(r0, b).pass;
      await res('carreau'); const r1 = run().rounds[0];
      L.push(`carreau hunt: Hit logs ${r0.b[0].r} | pass ${P(r0.b[0])} | Carreau pass ${window.__carreau.prResult(r1, r1.b[1]).pass}`); }
    await go('#practice.precision-card.go'); await act('pr-replace'); await act('pr-go'); const cb = qa('.pr-pad button').map(txt).join(',');
    L.push(`precision card: pad ${cb} | out of ${window.__carreau.prMax(run())}`);
    await go('#practice.front.go'); await act('pr-replace'); await act('pr-go');
    L.push(`front round: buttons ${btns()} | small ${small()}`);
    // Three ways in's round 10 (practice-30-boules): their best throw, left out of the technique insight
    await go('#practice.three-ways.go'); await act('pr-replace'); await act('pr-go');
    for (let i = 0; i < 9; i++) { await res('short', 'short', 'short'); await act('pr-next'); }
    const tw = window.__carreau.prMakeRounds(window.__carreau.PRACTICE.find(s => s.id === 'three-ways')).map(r => ({ ...r, b: Array(3).fill({ s: { roulette: 1, demi: 3, portee: 0 }[r.tech] ?? 5, x: null, y: null }) }));
    L.push(`three-ways round 10: ${txt(q('.pr-call'))} | technique insight ignores it ${window.__carreau.prInsights(tw).includes('Your best throw today: half-lob.')}`);
    // pressure boules are made at Let's go: half point (6–10 m), half shoot (6–9 m), a scene each, never the same twice running
    const C = window.__carreau, s30 = C.PRACTICE.find(s => s.id === 'the30'); let ok = true, pd = [], sd = [], last;
    for (let i = 0; i < 300; i++) { const rs = C.prMakeRounds(s30), pr = rs.filter(r => r.p); last = rs;
      pr.forEach((r, j) => { if (r.scene[0] !== r.k[0] || (j && pr[j - 1].scene === r.scene)) ok = false; (r.k === 'point' ? pd : sd).push(r.d); }); }
    const pr = last.filter(r => r.p);
    L.push(`pressure: the30 rounds ${last.length} | pressure ${pr.length} | points ${pr.filter(r => r.k === 'point').length} shoots ${pr.filter(r => r.k === 'shoot').length} | scenes ok ${ok} | point d ${Math.min(...pd)}..${Math.max(...pd)} shoot d ${Math.min(...sd)}..${Math.max(...sd)}`);
    // more scenes (practice-scenes): 10 of each kind, and none comes back within a session until all of its kind have been used
    const ids = Object.keys(C.PR_SCENES), reps = id => { let n = 0; for (let i = 0; i < 50; i++) { const sc = C.prMakeRounds(C.PRACTICE.find(s => s.id === id)).filter(r => r.p).map(r => r.scene); if (new Set(sc).size !== sc.length) n++; } return n; };
    L.push(`scenes: point ${ids.filter(x => x[0] === 'p').length} | shoot ${ids.filter(x => x[0] === 's').length} | ids unique ${new Set(ids).size === ids.length}`);
    L.push(`sudden death x50: scene repeats in a session ${reps('sudden-death')}`, `the30 x50: scene repeats in a session ${reps('the30')}`);
    await go('#practice.sudden-death.go'); await act('pr-replace'); await act('pr-go');
    sessionStorage.setItem('calls', JSON.stringify(run().rounds.map(r => [r.k, r.d, r.scene])));
    L.push(`pressure screen: ${txt(q('.pr-pb'))} | scene ${!!txt(q('.pr-scene'))} | call ${/^(Point|Shoot) at \d+ m$/.test(txt(q('.pr-call')))}`);
    L.push(`phone 390: no sideways scroll ${document.documentElement.scrollWidth <= innerWidth} | input buttons 48px ${qa('#pr-run button, #pr-run .btn').every(e => e.getBoundingClientRect().height >= 48)}`);
    await go('#practice.blocker.go'); await act('pr-replace'); await act('pr-go'); const rb = qa('.pr-rb').map(e => e.getBoundingClientRect());
    L.push(`phone 390: buttons fit ${rb.length === 3 && rb.every(t => t.left >= 0 && t.right <= innerWidth) && document.documentElement.scrollWidth <= innerWidth} | 64px ${rb.every(t => t.height >= 64)}`);
    await go('#practice.sudden-death.go'); q('#pr-ask a.btn').click(); await w(200); await go('#practice.sudden-death.go');
    return L; });
  // four more pointing sessions (practice-pointing-more): Moving jack, Beat their boule, Placing behind, Promote your boule
  await step(async () => { const { q, qa, w, txt, act, run, res, btns, small, go } = window.__h; const L = [], C = window.__carreau, find = id => C.PRACTICE.find(s => s.id === id);
    const fresh = async h => { await go(h); if (q('[data-act="pr-replace"]')) await act('pr-replace'); await act('pr-go'); };
    const twice = ds => ds.some((d, i) => i && ds[i - 1] === d);
    await fresh('#practice.moving-jack.go'); const mj = run().rounds.map(r => r.d), cnt = {}; mj.forEach(d => cnt[d] = (cnt[d] || 0) + 1);
    L.push(`moving jack: rounds ${mj.length} | each distance twice ${[6, 7, 8, 9, 10].every(d => cnt[d] === 2)} | twice in a row ${twice(mj)} | call ${txt(q('.pr-call')).replace(/\d+ m$/, '')}| n ${run().rounds.every(r => r.n === 3)}`);
    let tw = 0; for (let i = 0; i < 50; i++) if (twice(C.prMakeRounds(find('moving-jack')).map(r => r.d))) tw++;
    L.push(`moving jack x50: twice in a row ${tw}`);
    await go('#practice'); await go('#practice.moving-jack.go'); L.push(`resume keeps the same distances: ${JSON.stringify(run().rounds.map(r => r.d)) === JSON.stringify(mj) && txt(q('.pr-call')) === `Point at ${mj[0]} m`}`);
    L.push(`beat order: ${C.prMakeRounds(find('beat')).map(r => r.tech).join(',')}`);
    await fresh('#practice.beat.go');
    L.push(`beat front: call ${txt(q('.pr-call'))}`);
    L.push(`beat round: buttons ${btns()} | small ${small()}`);
    await res('pass', 'short', 'long'); L.push(`beat logs: ${run().rounds[0].b.map(b => b.r).join(',')}`);
    await fresh('#practice.behind.go'); L.push(`behind round: buttons ${btns()} | small ${small()}`);
    await fresh('#practice.promote.go'); L.push(`promote round: call ${txt(q('.pr-call'))} | buttons ${btns()}`);
    L.push(`promote instruction: ${txt(q('.pr-instr'))}`);
    const fill = (id, f) => C.prMakeRounds(find(id)).map((r, i) => ({ ...r, b: Array.from({ length: r.n }, (_, j) => ({ r: f(r, i, j) })) }));
    const ib = C.prInsights(fill('beat', (r, i, j) => r.tech === 'front' ? 'short' : r.tech === 'back' ? 'pass' : j < 2 ? 'pass' : 'long'));
    L.push(`insight beat: ${ib.filter(x => /theirs|Hardest/.test(x)).join(' | ')}`);
    // three ways to shoot (practice-shooting-more)
    const sw = C.prMakeRounds(find('shoot-ways')); L.push(`shoot-ways: rounds ${sw.length} | calls ${[0, 3, 6, 9].map(i => C.prCall(sw[i])).join(',')}`);
    L.push(`shoot-ways rows: ${[0, 3, 6, 9].map(i => C.prShort(sw[i])).join(',')}`);
    L.push(`insight shoot-ways hard: ${C.prInsights(fill('shoot-ways', (r, i, j) => !r.tech ? 'carreau' : r.tech === 'fer' ? 'hit' : 'miss'), 'shoot-ways', 'hard').find(x => /best shot/.test(x))}`); // practice-ground
    L.push(`insight shoot-ways: ${C.prInsights(fill('shoot-ways', (r, i, j) => !r.tech ? 'carreau' : r.tech === 'devant' ? 'hit' : r.tech === 'fer' && j === 0 ? 'hit' : 'miss')).find(x => /^Your best shot/.test(x))}`);
    // spin past it (practice-spin): a left and a right round at each distance
    { const sp = C.prMakeRounds(find('spin')), side = t => sp.filter(r => r.tech === t).reduce((a, r) => a + r.n, 0);
      L.push(`spin: rounds ${sp.length} | order left,right,left,right… ${sp.every((r, i) => r.tech === (i % 2 ? 'right' : 'left'))} | d ${sp.map(r => r.d).join(',')} | left ${side('left')} right ${side('right')}`);
      await fresh('#practice.spin.go'); L.push(`spin round: buttons ${btns()} | call ${txt(q('.pr-call'))}`);
      await res('pass', 'short', 'long'); await act('pr-next'); L.push(`spin right round: ${txt(q('.pr-call'))} | row ${C.prShort(run().rounds[1])}`);
      let l = 0, r = 0; const ins = C.prInsights(fill('spin', rd => rd.tech === 'left' ? (l++ < 8 ? 'pass' : 'short') : (r++ < 11 ? 'pass' : 'long')));
      L.push(`insight spin: ${ins.find(x => /^From the left/.test(x))}`); await go('#practice.sudden-death.go'); }
    // drag the jack back (practice-drag-back): the pointing buttons with a 50 cm pass line
    { await fresh('#practice.drag-back.go'); L.push(`drag round: buttons ${btns()} | small ${small()}`);
      await res('pass', 'short', 'long'); L.push(`drag: call ${txt(q('.pr-call'))} | summary row ${C.prShort(run().rounds[0])} · ${C.prPasses(run().rounds[0])} of 3`);
      let k = 0; const ins = C.prInsights(fill('drag-back', () => { const i = k++; return i < 18 ? 'pass' : i < 27 ? 'short' : 'long'; }));
      L.push(`insight drag: ${ins.find(x => /^Most/.test(x))}`); await go('#practice.sudden-death.go'); }
    // the insights, from made-up rounds: misses mostly short, a distance gap and carreaux among the hits
    { const P = (d, x) => ({ k: 'point', d, sit: 'open', n: 3, b: [...x].map(c => ({ r: { p: 'pass', s: 'short', l: 'long' }[c] })) }), S = x => ({ k: 'shoot', d: 7, sit: 'lone', n: x.length, b: [...x].map(c => ({ r: { c: 'carreau', h: 'hit', m: 'miss' }[c] })) });
      L.push(`insights: ${C.prInsights([P(6, 'ppp'), P(6, 'ppp'), P(10, 'pss'), P(10, 'ssl'), P(10, 'lps'), S('cch'), S('hhh'), S('chh'), S('m')]).join(' | ')}`); }
    await go('#practice.sudden-death.go');
    return L; });
  await shot('practice-promote');
  // the Game-like group (practice-game-like): Point and shoot, and Up and down, whose next round depends on the last
  await step(async () => { const { q, w, txt, act, run, res, go } = window.__h; const L = [], C = window.__carreau, find = id => C.PRACTICE.find(s => s.id === id);
    const ps = C.prMakeRounds(find('point-shoot'));
    L.push(`point-shoot: rounds ${ps.length} | first end ${ps.slice(0, 3).map(r => r.k).join(',')} | second end ${ps.slice(3, 6).map(r => r.k).join(',')} | end d ${ps.filter((r, i) => i % 3 === 0).map(r => r.d).join(',')} | points ${ps.filter(r => r.k === 'point').length} shoots ${ps.filter(r => r.k === 'shoot').length}`);
    await go('#practice.up-down.go'); if (q('[data-act="pr-replace"]')) await act('pr-replace'); await act('pr-go');
    L.push(`up-down start: rounds made ${run().rounds.length} | call ${txt(q('.pr-call'))} | ${txt(q('.pr-top-r'))}`);
    const end = rs => res(...rs);
    await end(['pass', 'pass', 'short']); const up = run().rounds[1].d === 7; L.push(`up-down pass,pass,short at 6 m: next at ${run().rounds[1].d} m | bar ${txt(q('#pr-ud'))}`);
    await act('pr-undo'); const back = run().rounds.length; await act('pr-undo'); await end(['short', 'short']); const re = run().rounds[1].d === 6 && txt(q('#pr-ud')) === 'Stay at 6 m.';
    await act('pr-undo'); await act('pr-undo'); await end(['pass', 'short']); L.push(`up-down undo after a finished round: rounds made back to ${back} | next distance recalculated ${re && run().rounds[1].d === 7}`);
    await act('pr-next'); await end(['pass', 'long', 'short']); const at7 = run().rounds[2].d; await act('pr-next'); await end(['short', 'short', 'long']);
    L.push(`up-down pass,long,short at 7 m: next at ${at7} m | at 6 m short,short,long: ${txt(q('#pr-ud'))}`);
    L.push(`up-down: 2 passes moves back ${up} | 1 pass comes in ${at7 === 6}`);
    await act('pr-next'); await end(['pass', 'pass', 'short']); await act('pr-next'); await end(['pass', 'pass', 'pass']); await act('pr-next');
    const u = C.prUD({ sc: 'up-down' }), us = C.prUD({ sc: 'up-down-shoot' }), r = (d, rs, k = 'point') => ({ k, sit: k === 'shoot' ? 'lone' : 'open', d, b: rs.map(x => ({ r: x })) });
    L.push(`up-down pass,pass,pass at 10 m: ${C.prUDNote(u, r(10, ['pass', 'pass', 'pass']))}`);
    L.push(`up-down-shoot: Hit,Carreau,Miss at 9 m: ${C.prUDNote(us, r(9, ['hit', 'carreau', 'miss'], 'shoot'))} | Miss,Miss,Hit at 6 m: ${C.prUDNote(us, r(6, ['miss', 'miss', 'hit'], 'shoot'))}`);
    L.push(`insight up-down: ${C.prInsights([6, 7, 8, 9, 8, 7].map(d => ({ k: 'point', d, sit: 'open', n: 3, b: [5, 3, 0].map(s => ({ s, x: null, y: null })) })), 'up-down').find(x => /^Furthest/.test(x))}`);
    let pi = 0, si = 0; const sc = r => r.k === 'point' ? [5, 5, 5, 5, 5, 5, 3, 3, 3, 3, 0, 0, 0, 0, 0][pi++] : [5, 5, 5, 5, 5, 5, 5, 5, 5, 3, 0, 0, 0, 0, 0][si++];
    L.push(`insight point-shoot: ${C.prInsights(ps.map(r => ({ ...r, b: [{ s: sc(r), x: null, y: null }] })), 'point-shoot').find(x => /^Pointing:/.test(x))}`);
    return L; });
  await shot('practice-updown');
  await p.reload(); await p.waitForTimeout(300); await setup();
  await step(async () => { const { q, w, txt, act, run, res, go } = window.__h; const L = [];
    await go('#practice'); await go('#practice.up-down.go'); L.push(`up-down reload: carry on at 8 m ${txt(q('.pr-call')) === 'Point at 8 m' && run().rounds.length === 6}`);
    for (let i = 0; i < 5; i++) { await res('pass', 'pass', 'short'); if (i < 4) await act('pr-next'); }
    await act('pr-next'); await w(200); const d = window.__saved[window.__saved.length - 1];
    const nested = o => Array.isArray(o) ? o.some(x => Array.isArray(x) || nested(x)) : o && typeof o === 'object' ? Object.values(o).some(nested) : false;
    L.push(`saved up-down: rounds ${d.rounds.length} | each n 3 ${d.rounds.every(r => r.b.length === 3)} | arrays in arrays ${nested(d)}`);
    await go('#practice.up-down-shoot.go'); await act('pr-go'); await res('hit');
    await go('#practice.sudden-death.go');
    return L; });
  // jack on the mark (practice-jack-mark): throws on the pointing target, scored from the mark
  await step(async () => { const { q, qa, txt, act, run, res, btns, small, go } = window.__h; const L = [], C = window.__carreau, find = id => C.PRACTICE.find(s => s.id === id);
    const twice = ds => ds.some((d, i) => i && ds[i - 1] === d);
    await go('#practice.jack-mark.go'); if (q('[data-act="pr-replace"]')) await act('pr-replace'); await act('pr-go');
    const ds = run().rounds.map(r => r.d), cnt = {}; ds.forEach(d => cnt[d] = (cnt[d] || 0) + 1);
    L.push(`jack-mark: rounds ${ds.length} | each distance twice ${[6, 7, 8, 9, 10].every(d => cnt[d] === 2)} | twice in a row ${twice(ds)} | call ${txt(q('.pr-call')).replace(/\d+ m$/, '').trim()} | sit ${run().rounds[0].sit}`);
    L.push(`throw round: buttons ${btns()} | small ${small()}`);
    L.push(`throw instruction: ${txt(q('.pr-instr'))}`);
    await res('long'); L.push(`throw: Long logs ${run().rounds[0].b[0].r}`);
    const P = [...Array(8).fill([0, 5, 5]), ...Array(10).fill(null).map((_, i) => i < 7 ? [0, 20, 3] : [0, -20, 3]), ...Array(12).fill(null).map((_, i) => i < 8 ? [0, 60, 0] : [0, -60, 0])];
    let k = 0; const rs = C.prMakeRounds(find('jack-mark')).map(r => ({ ...r, b: Array.from({ length: 3 }, () => { const [x, y, s] = P[k++]; return { x, y, s }; }) }));
    L.push(`insight jack-mark (old v 1 throws): ${C.prInsights(rs, 'jack-mark').filter(x => /jacks|mark/.test(x)).join(' | ')}`);
    L.push(`short row: ${C.prShort(rs[0]).replace(/\d+ m$/, '')}`);
    return L; });
  await shot('practice-throw');
  await p.evaluate(() => { location.hash = '#practice.sudden-death.go'; }); await p.waitForTimeout(250);
  // the new scenes in French (practice-scenes)
  await p.click('[data-act="lang-menu"]'); await p.waitForTimeout(60); await p.click('[data-lang="fr"]'); await p.waitForTimeout(300);
  console.log('French scene p9: ' + await p.evaluate(() => window.__carreau.tr(window.__carreau.PR_SCENES.p9)));
  await p.click('[data-act="lang-menu"]'); await p.waitForTimeout(60); await p.click('[data-lang="en"]'); await p.waitForTimeout(300);
  await shot('practice-ask');
  await step(async () => { const { q, act, w } = window.__h; await act('pr-replace'); await act('pr-go'); sessionStorage.setItem('calls', JSON.stringify(window.__h.run().rounds.map(r => [r.k, r.d, r.scene]))); return []; });
  await shot('practice-pressure');
  await p.reload(); await p.waitForTimeout(300); await setup();
  await step(async () => { const { run, go, q, txt } = window.__h; await go('#practice'); await go('#practice.sudden-death.go');
    return [`resume keeps the same pressure calls: ${JSON.stringify(run().rounds.map(r => [r.k, r.d, r.scene])) === sessionStorage.getItem('calls') && !!q('#pr-run')}`]; });
  // the ground is remembered on this device (practice-ground)
  await p.reload(); await p.waitForTimeout(300); await setup();
  await step(async () => { const { q, go } = window.__h; localStorage.removeItem('carreau-pr-run:pTEST'); await go('#practice'); await go('#practice.blocker.go');
    return [`remembered: hard ticked after reload ${q('[data-act="pr-ground"][data-v="hard"]')?.getAttribute('aria-pressed') === 'true'}`]; });
  // a run started before Ground (only surface) asks for it when carried on
  await step(async () => { const { q, go, act, run, w } = window.__h; await act('pr-go'); const r = run(); delete r.ground; r.surface = 'gravel'; localStorage.setItem('carreau-pr-run:pTEST', JSON.stringify(r)); window.__carreau.S.prRun = undefined; // read again, as after a reload
    await go('#practice'); await go('#practice.blocker.go'); const asked = !!q('#pr-ground') && !q('#pr-run') && !q('.pr-kit');
    await act('pr-go'); await w(150);
    return [`old run: asks for ground ${asked} | carries on ${!!q('#pr-run')} | ground ${run()?.ground} | same start ${run()?.start === r.start}`]; });
  console.log('errs', JSON.stringify(errs)); await b.close();
})();
