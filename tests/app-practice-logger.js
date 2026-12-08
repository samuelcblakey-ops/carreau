// My game sessions (practice-logger) in the local build, with a fake linked device that records what's saved: starting a
// session, tapping where pointed boules finished, the shot buttons, undo, carrying on after a reload, pressure boules,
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
    // a tap on the target at x cm across and y cm long of the jack, through the screen position as a finger would
    const tap = async (x, y) => { const svg = q('#pr-target'); svg.scrollIntoView({ block: 'center' }); const pt = svg.createSVGPoint(); pt.x = x; pt.y = -y; const c = pt.matrixTransform(svg.getScreenCTM());
      document.elementFromPoint(c.x, c.y).dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: c.x, clientY: c.y })); await w(60); };
    const act = async (a, s) => { q(`[data-act="${a}"]${s != null ? `[data-s="${s}"]` : ''}`).click(); await w(90); };
    const go = async h => { location.hash = h; await w(220); };
    window.__h = { q, qa, w, txt, run, tap, act, go };
  });
  await setup();
  const step = f => p.evaluate(f).then(L => { L.forEach(l => console.log(l)); }, async e => console.log('ERROR ' + e.message));
  const shot = async name => { for (const t of ['light', 'dark']) { await p.evaluate(t => { document.documentElement.dataset.theme = t; }, t); await p.waitForTimeout(80); await p.screenshot({ path: `test-results/${name}-${t}.png` }); }
    await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; }); };

  await step(async () => { const { q, qa, w, go } = window.__h; const L = [];
    await go('#practice.point-ladder'); q('#pr-start').click(); await w(250);
    L.push(`start: hash ${location.hash} | surface buttons ${qa('[data-act="pr-surface"]').length} | let's go ${!!q('[data-act="pr-go"]')}`);
    q('[data-act="pr-surface"][data-v="gravel"]').click(); await w(80); return L; });
  await shot('practice-before');
  await step(async () => { const { q, qa, txt, act, run, tap } = window.__h; const L = [];
    await act('pr-go');
    L.push(`round 1: ${txt(q('.pr-top-r'))} | call ${txt(q('.pr-call'))}`);
    await tap(0, -8); const b0 = run().rounds[0].b[0];
    L.push(`tap at 8 cm short: score ${b0.s} | marker ${qa('[data-pr-mark]').length} | y ${b0.y}`);
    await tap(0, -25); return L; });
  await shot('practice-round-markers');
  await step(async () => { const { act, run, tap } = window.__h; const L = [];
    await tap(45, 0); const r0 = run().rounds[0].b;
    await act('pr-next'); await tap(70, 0); await act('pr-quick', 5); await act('pr-quick', 0); const r1 = run().rounds[1].b;
    L.push(`tap at 25 cm: score ${r0[1].s} | tap at 45 cm: score ${r0[2].s} | tap at 70 cm: score ${r1[0].s}`);
    L.push(`quick buttons: 10 cm ${r1[1].s} | Further ${r1[2].s} | position ${r1[1].x}`);
    await act('pr-undo'); L.push(`undo: boules ${run().rounds[1].b.length}`);
    return L; });
  // a reload mid-round: the hub offers to carry on, with every boule kept
  await p.reload(); await p.waitForTimeout(300); await setup();
  await step(async () => { const { q, qa, w, txt, act, go } = window.__h; const L = [];
    await go('#practice'); const c = q('#pr-carry');
    L.push(`reload mid-round: carry on card ${!!c} | ${txt(c?.querySelector(':scope > span[data-notr]'))}`);
    c.querySelector('a.btn').click(); await w(250);
    L.push(`carry on: boules kept ${qa('.pr-dots span.on').length === 2 && /Round 2 of 10/.test(txt(q('.pr-top-r')))}`);
    await act('pr-quick', 0); L.push(`round done: ${txt(q('#pr-endbar span'))} | next ${!!q('[data-act="pr-next"]')}`); return L; });
  await shot('practice-endbar');
  await step(async () => { const { q, qa, w, txt, act, run, tap } = window.__h; const L = [];
    await act('pr-next'); await tap(0, -20); await tap(0, -40); await tap(5, 5); 
    await act('pr-next'); await tap(0, -25); await tap(0, -15); await tap(0, 0);
    await act('pr-next'); await tap(3, -3); await act('pr-quick', 1); await act('pr-quick', 1);
    const order = run().rounds.map(r => r.d).join(','); // 30 boules (practice-30-boules): up the ladder and back down; rounds 6 to 10 all Further
    for (let i = 0; i < 5; i++) { await act('pr-next'); for (let j = 0; j < 3; j++) await act('pr-quick', 0); }
    L.push(`ladder order: ${order}`);
    L.push(`last round button: ${txt(q('[data-act="pr-next"]'))}`);
    await act('pr-next'); await w(150);
    L.push(`summary: total ${txt(q('.pr-total'))} | ${txt(q('.pr-outof'))} | rows ${qa('.pr-row').length}`);
    L.push(`insight short: ${qa('.pr-ins li').map(txt).find(x => /^Most/.test(x))}`);
    const d = window.__saved[0], nested = v => Array.isArray(v) ? v.some(x => Array.isArray(x) || nested(x)) : v && typeof v === 'object' ? Object.values(v).some(nested) : false;
    L.push(`saved doc: keys ${Object.keys(d).join(',')} | arrays in arrays ${nested(d)} | b s in 0,1,3,5 ${d.rounds.every(r => r.b.every(x => [0, 1, 3, 5].includes(x.s)))} | surface ${d.surface}`);
    L.push(`saved: run cleared ${!run()} | status ${txt(q('#pr-status'))}`);
    return L; });
  await shot('practice-summary');
  await p.setViewportSize({ width: 1280, height: 900 }); await p.screenshot({ path: 'test-results/practice-summary-desktop.png', fullPage: true }); await p.setViewportSize({ width: 390, height: 844 });
  await step(async () => { const { q, qa, txt, act, go } = window.__h; const L = [];
    await act('pr-del'); const conf = txt(q('#pr-del p')); await act('pr-del-yes');
    L.push(`delete: confirm ${conf === "Delete this session? It can't be undone."} | del called ${window.__dels.length === 1 && !!window.__dels[0]} | hash ${location.hash}`);
    await go('#practice.shoot-ladder.go'); await act('pr-go'); window.__sb = qa('.pr-shot b').map(txt).join(',');
    for (const s of [5, 3, 0]) await act('pr-shot', s); await act('pr-next'); await act('pr-shot', 5); return L; });
  await shot('practice-shooting');
  await step(async () => { const { q, qa, w, txt, act, run, tap, go } = window.__h; const L = [];
    await go('#practice.blocker.go'); L.push(`start another while unfinished: asks ${!!q('#pr-ask') && /unfinished Shooting ladder/.test(txt(q('#pr-ask')))}`);
    q('#pr-ask a.btn').click(); await w(250);
    for (const s of [3, 3]) await act('pr-shot', s); await act('pr-next'); for (const s of [0, 0, 0]) await act('pr-shot', s); await act('pr-next'); for (const s of [0, 0, 1]) await act('pr-shot', s); await act('pr-next');
    for (let i = 0; i < 6; i++) { for (const s of [0, 0, 0]) await act('pr-shot', s); await act('pr-next'); } await w(100); // rounds 5 to 10 (practice-30-boules)
    L.push(`insight carreau: ${qa('.pr-ins li').map(txt).find(x => /^Carreaux/.test(x))}`);
    await go('#practice.shoot-jack.go'); await act('pr-go'); const jb = qa('.pr-shot b').map(txt).join(',');
    await go('#practice.precision-card.go'); await act('pr-replace'); await act('pr-go'); const cb = qa('.pr-pad button').map(txt).join(',');
    L.push(`shooting: buttons ${window.__sb} | jack buttons ${jb} | card buttons ${cb}`);
    await go('#practice.front.go'); await act('pr-replace'); await act('pr-go'); await tap(0, -35); await tap(0, -10); await tap(0, 30); const fb = run().rounds[0].b.map(x => x.s);
    L.push(`front: zone ${fb[0]} at y -35 | near ${fb[1]} at y -10 | ${fb[2]} at y 30`);
    // Three ways in's round 10 (practice-30-boules): their best throw, left out of the technique insight
    await go('#practice.three-ways.go'); await act('pr-replace'); await act('pr-go');
    for (let i = 0; i < 9; i++) { for (let j = 0; j < 3; j++) await act('pr-quick', 0); await act('pr-next'); }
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
    await go('#practice.blocker.go'); await act('pr-replace'); await act('pr-go'); const t = q('#pr-target').getBoundingClientRect();
    L.push(`target: fits ${t.left >= 0 && t.right <= innerWidth && t.height <= innerHeight} | buttons 48px ${qa('#pr-run button, #pr-run .btn').every(e => e.getBoundingClientRect().height >= 48)} | no sideways scroll ${document.documentElement.scrollWidth <= innerWidth}`);
    await go('#practice.sudden-death.go'); q('#pr-ask a.btn').click(); await w(200); await go('#practice.sudden-death.go');
    return L; });
  // four more pointing sessions (practice-pointing-more): Moving jack, Beat their boule, Placing behind, Promote your boule
  await step(async () => { const { q, qa, w, txt, act, run, tap, go } = window.__h; const L = [], C = window.__carreau, find = id => C.PRACTICE.find(s => s.id === id);
    const fresh = async h => { await go(h); if (q('[data-act="pr-replace"]')) await act('pr-replace'); await act('pr-go'); };
    const fits = () => { const t = q('#pr-target').getBoundingClientRect(); return t.left >= 0 && t.right <= innerWidth && t.height <= innerHeight && document.documentElement.scrollWidth <= innerWidth; };
    const twice = ds => ds.some((d, i) => i && ds[i - 1] === d);
    await fresh('#practice.moving-jack.go'); const mj = run().rounds.map(r => r.d), cnt = {}; mj.forEach(d => cnt[d] = (cnt[d] || 0) + 1);
    L.push(`moving jack: rounds ${mj.length} | each distance twice ${[6, 7, 8, 9, 10].every(d => cnt[d] === 2)} | twice in a row ${twice(mj)} | call ${txt(q('.pr-call')).replace(/\d+ m$/, '')}| n ${run().rounds.every(r => r.n === 3)}`);
    let tw = 0; for (let i = 0; i < 50; i++) if (twice(C.prMakeRounds(find('moving-jack')).map(r => r.d))) tw++;
    L.push(`moving jack x50: twice in a row ${tw}`);
    await go('#practice'); await go('#practice.moving-jack.go'); L.push(`resume keeps the same distances: ${JSON.stringify(run().rounds.map(r => r.d)) === JSON.stringify(mj) && txt(q('.pr-call')) === `Point at ${mj[0]} m`}`);
    L.push(`beat order: ${C.prMakeRounds(find('beat')).map(r => r.tech).join(',')}`);
    await fresh('#practice.beat.go'); const th = () => q('.pr-t-their')?.dataset.their;
    L.push(`beat front: their boule at 0,-30 ${th() === '0,-30'} | call ${txt(q('.pr-call'))}`); const f1 = fits();
    await tap(25, 0); await tap(0, 35); const bb = run().rounds[0].b.map(b => b.s); await act('pr-quick', 0); await act('pr-next');
    const b2 = th(); for (let j = 0; j < 3; j++) await act('pr-quick', 0); await act('pr-next');
    L.push(`beat back: their boule at 0,30 ${b2 === '0,30'} | beat side: their boule at 30,0 ${th() === '30,0'}`);
    L.push(`beat: tap at 25 cm ${bb[0]} | tap at 35 cm ${bb[1]}`);
    await fresh('#practice.behind.go'); const f2 = fits(); await tap(0, 50); await tap(0, 90); await tap(0, 5); await act('pr-next'); await tap(45, 50);
    const bh = [...run().rounds[0].b.map(b => b.s), run().rounds[1].b[0].s];
    L.push(`behind: zone ${bh[0]} at y 50 | near ${bh[1]} at y 90 | ${bh[2]} at y 5 | ${bh[3]} at x 45 y 50`);
    await fresh('#practice.promote.go'); const f3 = fits(), own = q('.pr-t-mine')?.dataset.mine, call = txt(q('.pr-call'));
    await tap(0, -8); await act('pr-quick', 0); const pm = run().rounds[0].b.map(b => b.s);
    L.push(`promote: own boule at 0,-50 ${own === '0,-50'} | call ${call} | tap at 8 cm ${pm[0]} | Further ${pm[1]}`);
    L.push(`promote instruction: ${txt(q('.pr-instr')) || [...qa('#pr-run p')].map(txt).find(x => /pushed/.test(x))}`);
    const fill = (id, f) => C.prMakeRounds(find(id)).map((r, i) => ({ ...r, b: Array.from({ length: r.n }, (_, j) => ({ s: f(r, i, j), x: null, y: null })) }));
    const ib = C.prInsights(fill('beat', (r, i, j) => r.tech === 'front' ? 1 : r.tech === 'back' ? 3 : j < 2 ? 5 : 0));
    L.push(`insight beat: ${ib.filter(x => /theirs|Hardest/.test(x)).join(' | ')}`);
    let k = 0; const ip = C.prInsights(fill('promote', () => k++ < 12 ? 3 : 0)); L.push(`insight promote: ${ip.find(x => /^Pushed/.test(x))}`);
    k = 0; const ih = C.prInsights(fill('behind', () => k++ < 14 ? 5 : 0)); L.push(`insight behind: ${ih.find(x => /^In the zone/.test(x))}`);
    L.push(`phone 390: target fits ${f1 && f2 && f3}`);
    // three ways to shoot (practice-shooting-more)
    const sw = C.prMakeRounds(find('shoot-ways')); L.push(`shoot-ways: rounds ${sw.length} | calls ${[0, 3, 6, 9].map(i => C.prCall(sw[i])).join(',')}`);
    L.push(`shoot-ways rows: ${[0, 3, 6, 9].map(i => C.prShort(sw[i])).join(',')}`);
    L.push(`insight shoot-ways: ${C.prInsights(fill('shoot-ways', r => !r.tech ? 5 : r.tech === 'devant' ? 3 : r.tech === 'fer' ? 1 : 0)).find(x => /^Your best shot/.test(x))}`);
    await go('#practice.sudden-death.go');
    return L; });
  await shot('practice-promote');
  // the Game-like group (practice-game-like): Point and shoot, and Up and down, whose next round depends on the last
  await step(async () => { const { q, w, txt, act, run, go } = window.__h; const L = [], C = window.__carreau, find = id => C.PRACTICE.find(s => s.id === id);
    const ps = C.prMakeRounds(find('point-shoot'));
    L.push(`point-shoot: rounds ${ps.length} | first end ${ps.slice(0, 3).map(r => r.k).join(',')} | second end ${ps.slice(3, 6).map(r => r.k).join(',')} | end d ${ps.filter((r, i) => i % 3 === 0).map(r => r.d).join(',')} | points ${ps.filter(r => r.k === 'point').length} shoots ${ps.filter(r => r.k === 'shoot').length}`);
    await go('#practice.up-down.go'); if (q('[data-act="pr-replace"]')) await act('pr-replace'); await act('pr-go');
    L.push(`up-down start: rounds made ${run().rounds.length} | call ${txt(q('.pr-call'))} | ${txt(q('.pr-top-r'))}`);
    const end = async ss => { for (const s of ss) await act('pr-quick', s); };
    await end([5, 3, 0]); L.push(`up-down 5,3,0 at 6 m: next at ${run().rounds[1].d} m | bar ${txt(q('#pr-ud'))}`);
    await act('pr-undo'); const back = run().rounds.length; await act('pr-undo'); await end([0, 0]); const re = run().rounds[1].d === 6 && txt(q('#pr-ud')) === 'Stay at 6 m.';
    await act('pr-undo'); await act('pr-undo'); await end([3, 0]); L.push(`up-down undo after a finished round: rounds made back to ${back} | next distance recalculated ${re && run().rounds[1].d === 7}`);
    await act('pr-next'); await end([3, 1, 0]); const at7 = run().rounds[2].d; await act('pr-next'); await end([0, 0, 1]);
    L.push(`up-down 3,1,0 at 7 m: next at ${at7} m | at 6 m 0,0,1: ${txt(q('#pr-ud'))}`);
    await act('pr-next'); await end([5, 5, 0]); await act('pr-next'); await end([5, 5, 5]); await act('pr-next');
    const u = C.prUD({ sc: 'up-down' }), us = C.prUD({ sc: 'up-down-shoot' }), r = (d, ss) => ({ d, b: ss.map(s => ({ s })) });
    L.push(`up-down 5,5,3 at 10 m: ${C.prUDNote(u, r(10, [5, 5, 3]))}`);
    L.push(`up-down-shoot: Hit,Carreau,Miss at 9 m: ${C.prUDNote(us, r(9, [3, 5, 0]))} | Touched,Miss,Hit at 6 m: ${C.prUDNote(us, r(6, [1, 0, 3]))}`);
    L.push(`insight up-down: ${C.prInsights([6, 7, 8, 9, 8, 7].map(d => ({ k: 'point', d, sit: 'open', n: 3, b: [5, 3, 0].map(s => ({ s, x: null, y: null })) })), 'up-down').find(x => /^Furthest/.test(x))}`);
    let pi = 0, si = 0; const sc = r => r.k === 'point' ? [5, 5, 5, 5, 5, 5, 3, 3, 3, 3, 0, 0, 0, 0, 0][pi++] : [5, 5, 5, 5, 5, 5, 5, 5, 5, 3, 0, 0, 0, 0, 0][si++];
    L.push(`insight point-shoot: ${C.prInsights(ps.map(r => ({ ...r, b: [{ s: sc(r), x: null, y: null }] })), 'point-shoot').find(x => /^Pointing:/.test(x))}`);
    return L; });
  await shot('practice-updown');
  await p.reload(); await p.waitForTimeout(300); await setup();
  await step(async () => { const { q, w, txt, act, run, go } = window.__h; const L = [];
    await go('#practice'); await go('#practice.up-down.go'); L.push(`up-down reload: carry on at 8 m ${txt(q('.pr-call')) === 'Point at 8 m' && run().rounds.length === 6}`);
    for (let i = 0; i < 5; i++) { for (const s of [5, 3, 0]) await act('pr-quick', s); if (i < 4) await act('pr-next'); }
    await act('pr-next'); await w(200); const d = window.__saved[window.__saved.length - 1];
    const nested = o => Array.isArray(o) ? o.some(x => Array.isArray(x) || nested(x)) : o && typeof o === 'object' ? Object.values(o).some(nested) : false;
    L.push(`saved up-down: rounds ${d.rounds.length} | each n 3 ${d.rounds.every(r => r.b.length === 3)} | arrays in arrays ${nested(d)}`);
    await go('#practice.up-down-shoot.go'); await act('pr-go'); await act('pr-shot', 3);
    await go('#practice.sudden-death.go');
    return L; });
  // jack on the mark (practice-jack-mark): throws on the pointing target, scored from the mark
  await step(async () => { const { q, qa, txt, act, run, tap, go } = window.__h; const L = [], C = window.__carreau, find = id => C.PRACTICE.find(s => s.id === id);
    const twice = ds => ds.some((d, i) => i && ds[i - 1] === d);
    await go('#practice.jack-mark.go'); if (q('[data-act="pr-replace"]')) await act('pr-replace'); await act('pr-go');
    const ds = run().rounds.map(r => r.d), cnt = {}; ds.forEach(d => cnt[d] = (cnt[d] || 0) + 1);
    L.push(`jack-mark: rounds ${ds.length} | each distance twice ${[6, 7, 8, 9, 10].every(d => cnt[d] === 2)} | twice in a row ${twice(ds)} | call ${txt(q('.pr-call')).replace(/\d+ m$/, '').trim()} | sit ${run().rounds[0].sit}`);
    L.push(`throw view: mark ${!!q('#pr-target .pr-t-markx')} | jack ${!!q('#pr-target .pr-t-jack')} | rings ${qa('#pr-target .pr-t-ring').length} | instruction ${txt(q('.pr-instr'))}`);
    await tap(0, 8); const b0 = run().rounds[0].b[0]; L.push(`throw: tap at 8 cm long: score ${b0.s} | y ${b0.y}`);
    const P = [...Array(8).fill([0, 5, 5]), ...Array(10).fill(null).map((_, i) => i < 7 ? [0, 20, 3] : [0, -20, 3]), ...Array(12).fill(null).map((_, i) => i < 8 ? [0, 60, 0] : [0, -60, 0])];
    let k = 0; const rs = C.prMakeRounds(find('jack-mark')).map(r => ({ ...r, b: Array.from({ length: 3 }, () => { const [x, y, s] = P[k++]; return { x, y, s }; }) }));
    L.push(`insight jack-mark: ${C.prInsights(rs, 'jack-mark').filter(x => /jacks|mark/.test(x)).join(' | ')}`);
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
  console.log('errs', JSON.stringify(errs)); await b.close();
})();
