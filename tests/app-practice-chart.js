// My game's player chart (practice-chart) in the local build, with a fake linked device whose sessions() returns made-up
// saved sessions: the maths per area (prAreas), the radar with its level lines and legend, the areas list, Next up, The 30,
// recent sessions and a saved session's read-only summary.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(process.env.APP_URL); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(300);
  const setup = () => p.evaluate(() => {
    const D = 864e5, now = Date.now(); let n = 0;
    // a saved session: rounds as [k, d, sit, results, p?]. Numbers make an old v 1 session ({ s } per boule); a string of letters makes
    // a pass-or-fail v 2 one ({ r } per boule): p pass, s short, l long, c carreau, h hit, m miss (practice-pass-fail)
    const RS = { p: 'pass', s: 'short', l: 'long', c: 'carreau', h: 'hit', m: 'miss' };
    window.mk = (sc, days, rounds) => { const v2 = rounds.length > 0 && rounds.every(x => typeof x[3] === 'string');
      const rs = rounds.map(([k, d, sit, ss, pr]) => ({ k, d, sit, tech: '', p: !!pr, scene: '', b: v2 ? [...ss].map(c => ({ r: RS[c] })) : ss.map(s => ({ s, x: null, y: null })) }));
      const C = window.__carreau, total = v2 ? rs.reduce((a, r) => a + r.b.filter(b => C.prResult(r, b).pass).length, 0) : rs.reduce((a, r) => a + r.b.reduce((t, x) => t + x.s, 0), 0);
      const max = (v2 ? 1 : 5) * rs.reduce((a, r) => a + r.b.length, 0); return { id: 'sv' + (++n), sc, v: v2 ? 2 : 1, start: now - days * D, at: new Date(now - days * D), surface: '', total, max, rounds: rs }; };
    window.rep = (s, k) => Array(k).fill(s);
    // a whole profile (practice-chart-confidence): every area solid unless an option makes it smaller
    window.prof = (o = {}) => { const X = (c, k) => c.repeat(k), R = [['point', 6, 'open', X('p', 36) + X('s', 9)], ['shoot', 6, 'lone', o.sh ?? X('c', 15) + X('h', 25) + X('m', 5)],
      ['point', 9, 'open', X('p', 36) + X('s', 9)], ['point', 7, 'blocker', o.ve ?? X('p', 36) + X('s', 9)], ...rep(['point', 7, 'open', 'pps'], o.rounds ?? 40), ['point', 6, 'open', X('p', o.pr ?? 50), true]];
      return [mk('the30', 1, R)]; };
    window.full = () => window.prof();
    window.__sess = []; window.__dels = [];
    window.__carreau.S.practice = { state: () => ({ name: "Test Player", on: true, pid: "pTEST" }), sessions: () => window.__sess, save: async () => ({}), del: async sid => { window.__dels.push(sid); window.__sess = window.__sess.filter(x => x.id !== sid); }, link() {}, unlink() {}, stopSessions() {} };
    window.show = async list => { window.__sess = list; window.__carreau.S.prArea = null; if (location.hash !== '#practice') location.hash = '#practice'; else window.__carreau.S.practicePaint(); await new Promise(r => setTimeout(r, 200)); };
    window.area = (list, k, days = 0) => window.__carreau.prAreas(list, Date.now() - days * D).find(a => a.key === k);
  });
  await setup();
  const step = f => p.evaluate(f).then(L => { L.forEach(l => console.log(l)); }, e => console.log('ERROR ' + e.message));
  const show_mixed = () => p.evaluate(async () => { await show(prof({ ve: 'p'.repeat(5) + 's'.repeat(5), rounds: 10, pr: 6 })); }); // 4 solid areas and 3 rough
  const shot = async name => { for (const t of ['light', 'dark']) { await p.evaluate(t => { document.documentElement.dataset.theme = t; }, t); await p.waitForTimeout(80); await p.screenshot({ path: `test-results/${name}-${t}.png`, fullPage: true }); }
    await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; }); };
  // a full chart: every area but Tactics, Carreau lowest at 38

  await step(async () => { const q = s => document.querySelector(s), qa = s => [...document.querySelectorAll(s)], txt = e => e ? e.textContent.replace(/\s+/g, ' ').trim() : null, L = [];
    await show([]);
    L.push(`empty: chart grid ${qa('.pr-c-ring').length === 4} | shape ${!!q('.pr-c-now')} | Start The 30 ${!!q('#pr-start30')} | next ${txt(q('#pr-next a'))}`);
    L.push(`levels empty: outlines ${qa('.pr-c-lv').length}`);
    L.push(`empty: ${txt(q('#pr-chart .pr-lead'))} | next ${txt(q('#pr-next p'))}`); return L; });
  await shot('practice-chart-empty');
  await step(async () => { const L = [], C = window.__carreau;
    { const R = (k, sit, s) => C.prResult({ k, sit, d: 7 }, { s }).r;
      L.push(`old session converts: point 5,3 ${[...new Set([5, 3].map(s => R('point', 'open', s)))]} | 1,0 ${[...new Set([1, 0].map(s => R('point', 'open', s)))]} | shoot 5 ${R('shoot', 'lone', 5)} | 3 ${R('shoot', 'lone', 3)} | 1 ${R('shoot', 'lone', 1)} | front 5 ${R('front', 'open', 5)}`); }
    L.push(`pointing = pass rate: ${area([mk('x', 0, [['point', 6, 'open', 'p'.repeat(15)], ['point', 8, 'open', 'pssss']])], 'pointing').value}`);
    L.push(`area texts: ${C.PR_AREA_INFO.pointing.what}`);
    const w = area([mk('x', 0, [['point', 6, 'open', rep(5, 15)]]), mk('x', 30, [['point', 6, 'open', rep(0, 15)]])], 'pointing');
    L.push(`weighting: 30-day-old session counts half ${w.value === Math.round((75 / 22.5) / 5 * 100)}`);
    const o = area([mk('x', 0, [['point', 6, 'open', rep(5, 15)]]), mk('x', 61, [['point', 6, 'open', rep(0, 15)]])], 'pointing');
    L.push(`outside 60 days: ignored ${o.value === 100 && o.n === 15}`);
    L.push(`shooting: 9 of 12 hit → ${area([mk('x', 0, [['shoot', 6, 'lone', [...rep(3, 9), 0, 0, 0]]])], 'shooting').value}`);
    L.push(`carreau: 3 of 8 hits → ${area([mk('x', 0, [['shoot', 7, 'lone', [5, 5, 5, 3, 3, 3, 3, 3, 0]]])], 'carreau').value}`);
    const r1 = area([mk('x', 0, [['point', 9, 'open', rep(5, 9)]])], 'range'), r2 = area([mk('x', 0, [['point', 9, 'open', rep(5, 9)], ['point', 9, 'open', rep(0, 4), true]])], 'range');
    L.push(`range: ${r1.value === 100} | pressure boules excluded ${r2.value === 100 && r2.n === 9}`);
    L.push(`versatility: blocker 4.0, jack 2.0 → ${area([mk('x', 0, [['point', 7, 'blocker', [5, 5, 5, 5, 0]], ['shoot', 6, 'jack', [5, 5, 0, 0, 0]]])], 'versatility').value}`);
    { const cs = area([mk('x', 0, ['ppp', 'pps', 'lpp', 'pss', 'sss', 'psl'].map(x => ['point', 6, 'open', x]))], 'consistency'), few = area([mk('x', 0, [['point', 6, 'open', 'ppp'], ['point', 6, 'open', 'sss']])], 'consistency');
      const d = document.createElement('div'); d.innerHTML = C.prAreaDetail('consistency', few, null);
      L.push(`consistency = good rounds: ${cs.value} | needs ${(d.textContent.match(/Needs \d+ more rounds\./) || [''])[0]}`); }
    L.push(`pressure: 50% under pressure vs 75% normally → ${area([mk('x', 0, [['point', 7, 'open', 'ppps'], ['point', 7, 'open', 'pppsss', true]])], 'pressure').value}`);
    const pr = area([mk('x', 0, [['point', 7, 'open', 'ppp'], ['point', 7, 'open', 'pppppp', true], ['shoot', 9, 'lone', 'h', true]])], 'pressure');
    L.push(`pressure: capped ${pr.value} | skipped without baseline ${pr.n === 6}`);
    // the new pointing set-ups (practice-pointing-more)
    const pa = sit => area([mk('x', 0, [['point', 7, sit, rep(5, 15)]])], 'pointing').n, va = (k, sit) => area([mk('x', 0, [[k, 7, sit, rep(5, 9)]])], 'versatility').n > 0;
    L.push(`pointing counts beat: ${pa('beat') === 15} | pointing counts promote: ${pa('promote') > 0} | versatility set-ups include ${[['point', 'beat'], ['behind', 'behind'], ['point', 'promote']].filter(([k, x]) => va(k, x)).map(x => x[1]).join(',')}`);
    L.push(`pointing counts spin: ${area([mk('x', 0, [['point', 7, 'spin', 'p'.repeat(15)]])], 'pointing').n === 15} | versatility set-ups include spin: ${va('point', 'spin')}`); // practice-spin
    L.push(`versatility set-ups include drag: ${va('point', 'drag')} | pointing counts drag: ${area([mk('x', 0, [['point', 7, 'drag', 'p'.repeat(15)]])], 'pointing').n > 0}`); // practice-drag-back
    L.push(`drag passes feed versatility: ${area([mk('x', 0, [['point', 7, 'drag', 'p'.repeat(12) + 's'.repeat(18)]])], 'versatility').value === 40}`);
    // three ways to shoot (practice-shooting-more): only Versatility counts it
    { const sa = key => area([mk('x', 0, [['shoot', 7, 'shotway', [5, 5, 5, 3, 3, 3, 5, 5, 5, 3, 3, 3]]])], key).n > 0;
      L.push(`shooting counts shotway: ${sa('shooting')} | carreau counts shotway: ${sa('carreau')} | versatility set-ups include shotway: ${sa('versatility')}`); }
    const mj = [mk('moving-jack', 0, [['point', 9, 'open', rep(5, 9)]])];
    L.push(`moving jack 9 m boules: in Range ${area(mj, 'range').n === 9} | in Pointing ${area(mj, 'pointing').n > 0}`);
    // jack on the mark (practice-jack-mark): its throws count in no area
    { const jm = [mk('jack-mark', 0, [...[6, 7, 8, 9, 10, 6, 7, 8, 9, 10].map(d => ['throw', d, 'mark', [5, 3, 1]])])];
      L.push(`throw boules counted: ${C.prAreas(jm, Date.now()).reduce((a, x) => a + x.n, 0)}`);
      const ids = new Set(); for (const low of ['pointing', 'shooting', 'range', 'versatility', 'carreau', 'consistency', 'pressure']) { const now = C.prAreas([], Date.now()).map(a => ({ ...a, value: a.key === low ? 10 : 90 })); ids.add(C.prNextUp([mk('the30', 1, [])], now).id); }
      { const now = C.prAreas([], Date.now()).map(a => ({ ...a, value: a.key === 'consistency' ? null : 90, stage: 'solid' })); L.push(`next up thin consistency: ${C.prNextUp([mk('the30', 1, [])], now).text.replace(/<[^>]+>/g, '')}`); }
      L.push(`next up never jack-mark: ${!ids.has('jack-mark') && Object.values(C.PR_AREA_INFO).every(i => !i.work.includes('jack-mark'))}`); }
    // the Game-like group (practice-game-like): plain open pointing and lone shooting, so they count as they are
    L.push(`up-down 9 and 10 m boules: in Range ${area([mk('up-down', 0, [['point', 9, 'open', rep(5, 6)], ['point', 10, 'open', rep(3, 3)]])], 'range').n === 9} | point-shoot shots: in Shooting ${area([mk('point-shoot', 0, [['shoot', 7, 'lone', rep(5, 12)]])], 'shooting').n === 12}`);
    { const d = document.createElement('div'); d.innerHTML = C.prAreaDetail('pointing', { value: 50, need: 0 }, null); L.push(`to work on it Pointing: ${[...d.querySelectorAll('a.btn')].map(e => e.textContent.trim()).join(',')}`); }
    { const d = document.createElement('div'); d.innerHTML = C.prAreaDetail('versatility', { value: 50, need: 0 }, null); L.push(`to work on it Versatility: ${[...d.querySelectorAll('a.btn')].map(e => e.textContent.trim()).join(',')}`); }
    return L; });
  // a half-faded chart, then an area that's faded
  await step(async () => { const q = s => document.querySelector(s), qa = s => [...document.querySelectorAll(s)], txt = e => e ? e.textContent.replace(/\s+/g, ' ').trim() : null, L = [];
    await show([mk('point-ladder', 0, [['point', 6, 'open', rep(5, 15)], ['shoot', 6, 'lone', rep(3, 12)], ['point', 9, 'open', rep(3, 2)]])]);
    q('.pr-area-row[data-k="range"]').click(); await new Promise(r => setTimeout(r, 120));
    L.push(`faded: Range ${txt(q('.pr-area-row[data-k="range"] .pr-area-v'))} | ${txt(q('#pr-area-range .pr-ao:nth-child(3) p'))}`);
    L.push(`next up faded: ${txt(q('#pr-next p'))}`); return L; });
  await shot('practice-chart-faded');
  await step(async () => { const q = s => document.querySelector(s), qa = s => [...document.querySelectorAll(s)], txt = e => e ? e.textContent.replace(/\s+/g, ' ').trim() : null, L = [];
    // pointing solid both now and 4 weeks ago (45 boules each), range and consistency rough then
    const old = mk('x', 35, [['point', 6, 'open', 'p'.repeat(27) + 's'.repeat(18)], ['point', 9, 'open', 'pppppssss'], ...rep(['point', 7, 'open', 'pps'], 6)]), cur = mk('x', 0, [['point', 6, 'open', 'p'.repeat(32) + 's'.repeat(13)]]);
    await show([cur, old]); const withOld = !!q('.pr-c-old'), chg = txt(q('.pr-area-row[data-k="pointing"] .pr-area-d'));
    L.push(`change: ${chg}`);
    { const o2 = mk('x', 35, [['point', 6, 'open', 'p'.repeat(9) + 's'.repeat(6)], ['point', 9, 'open', 'pppppssss'], ...rep(['point', 7, 'open', 'pps'], 6)]), c2 = mk('x', 0, [['point', 6, 'open', 'p'.repeat(14) + 's'.repeat(1)]]);
      await show([c2, o2]); L.push(`change: shown when solid both ${!!chg} | hidden while rough ${!!q('.pr-c-old') && !txt(q('.pr-area-row[data-k="pointing"] .pr-area-d'))}`); await show([cur, old]); }
    L.push(`legend: ${qa('.pr-lg span').map(txt).join(',')}`);
    await show([cur]); L.push(`4 weeks ago: outline ${withOld} | outline ${!!q('.pr-c-old')}`);
    await show(full());
    // the level lines: the top spoke's point sits at 60, 70 and 85 of the radius (centre 172, radius 112)
    const lv = k => { const pg = q(`.pr-c-lv[data-lv="${k}"]`); const [x, y] = pg.getAttribute('points').split(' ')[0].split(',').map(Number); return Math.round((172 - y) / 112 * 100); };
    const cols = new Set(qa('.pr-c-lv').map(e => getComputedStyle(e).stroke));
    L.push(`levels: club 60 ${lv('club') === 60} | regional 70 ${lv('regional') === 70} | national 85 ${lv('national') === 85} | colours ${cols.size} | empty chart outlines 3`);
    L.push(`next up lowest: ${txt(q('#pr-next p'))}`);
    L.push(`bar ticks: ${qa('.pr-area-row').filter(r => r.querySelectorAll('.pr-tick').length === 3).length} rows × ${[...q('.pr-area-row').querySelectorAll('.pr-tick')].map(t => parseInt(t.style.left)).join(',')}`);
    q('.pr-area-row[data-k="pointing"]').click(); await new Promise(r => setTimeout(r, 120));
    L.push(`area open: ${qa('#pr-area-pointing h4').map(txt).join(',')} | buttons ${qa('#pr-area-pointing a.btn').map(txt).join(',')}`);
    L.push(`screen reader: areas list ${qa('.pr-areas [role="listitem"]').length} rows | chart aria-label ${['Pointing', 'Shooting', 'Carreau', 'Range', 'Versatility', 'Consistency', 'Pressure', 'Tactics'].every(n => q('svg.pr-chart').getAttribute('aria-label').includes(n))}`);
    return L; });
  await shot('practice-chart-full');
  await step(async () => { const q = s => document.querySelector(s), qa = s => [...document.querySelectorAll(s)], txt = e => e ? e.textContent.replace(/\s+/g, ' ').trim() : null, L = [];
    const d = document.createElement('div'), nx = (k, v) => { d.innerHTML = window.__carreau.prAreaDetail(k, { value: v }, null); return txt(d.querySelector('.pr-next-lv')); };
    L.push(`next level: ${nx('shooting', 58)} | ${nx('pressure', 66)} | ${nx('pointing', 72)} | ${nx('consistency', 88)}`);
    q('.pr-lg[data-k="regional"]').click(); await new Promise(r => setTimeout(r, 120));
    L.push(`hide regional: outline ${!!q('.pr-c-lv[data-lv="regional"]')} | dimmed ${q('.pr-lg[data-k="regional"]').classList.contains('off')}`);
    return L; });
  // how sure each area is (practice-chart-confidence)
  await step(async () => { const q = s => document.querySelector(s), qa = s => [...document.querySelectorAll(s)], txt = e => e ? e.textContent.replace(/\s+/g, ' ').trim() : null, L = [], C = window.__carreau;
    const st = a => a.stage, A = list => C.prAreas(list, Date.now()).filter(a => a.key !== 'tactics');
    { // one The 30 with 7 hits: point boules alternate pass and short, the first 7 shots hit
      let h = 0, i = 0; const rs = C.prMakeRounds(C.PRACTICE.find(s => s.id === 'the30')).map(r => ({ ...r, b: Array.from({ length: r.n }, () => ({ r: r.k === 'shoot' ? (h++ < 7 ? 'hit' : 'miss') : i++ % 2 ? 'short' : 'pass' })) }));
      const ses = [Object.assign(mk('the30', 0, []), { v: 2, rounds: rs })], a = A(ses); await show(ses);
      L.push(`one The 30 (hits 7): shown ${a.filter(x => x.value != null).length} | rough ${a.filter(x => st(x) === 'rough').length} | solid ${a.filter(x => st(x) === 'solid').length} | progress ${txt(q('#pr-profile span'))}`); }
    const T = C.PRACTICE_STAGES; L.push(`thresholds: ${['pointing', 'shooting', 'carreau', 'range', 'versatility', 'consistency', 'pressure'].map(k => `${k} ${T[k].join('/')}${k === 'consistency' ? ' rounds' : ''}`).join(' | ')}`);
    { const pt = k => { const a = area([mk('x', 0, [['point', 6, 'open', 'p'.repeat(k)]])], 'pointing'); return a.stage === 'none' ? '—' : a.stage; };
      L.push(`pointing 5 boules: ${pt(5)} | 6: ${pt(6)} | 39: ${pt(39)} | 40: ${pt(40)}`); }
    // 22 shots at 58 (8 of 12 at 6 m, 5 of 10 at 7 m): rough, 18 more to firm it up
    const sh22 = 'h'.repeat(8) + 'm'.repeat(4), sh7 = ['shoot', 7, 'lone', 'h'.repeat(5) + 'm'.repeat(5)];
    { const ses = prof({ sh: sh22 }); ses[0].rounds.push(...mk('x', 0, [sh7]).rounds); await show(ses);
      q('.pr-area-row[data-k="shooting"]').click(); await new Promise(r => setTimeout(r, 120));
      L.push(`rough label: ${[...q('.pr-c-lab[data-k="shooting"] text').children].map(txt).join(' ')} | tag ${txt(q('.pr-area-row[data-k="shooting"] .pr-rough-tag'))} | ${(txt(q('#pr-area-shooting .pr-ao:nth-child(3) p')) || '').replace(/^~\d+ now\. /, '')}`);
      L.push(`next up rough: ${txt(q('#pr-next p'))}`); q('.pr-area-row[data-k="shooting"]').click(); await new Promise(r => setTimeout(r, 120)); }
    { const d = document.createElement('div'); d.innerHTML = C.prAreaDetail('carreau', area([mk('x', 0, [['shoot', 6, 'lone', 'cccchhhhhh']])], 'carreau'), null);
      L.push(`carreau rough: ${(txt(d.querySelector('.pr-ao:nth-child(3) p')) || '').replace(/^~\d+ now\. /, '')}`); }
    await show(prof({ ve: 'p'.repeat(5) + 's'.repeat(5), rounds: 10, pr: 6 }));
    L.push(`markers: filled ${qa('.pr-c-dot:not(.rough)').length} | hollow ${qa('.pr-c-dot.rough').length}`); const note = !!q('#pr-rough-note');
    await show(prof()); L.push(`rough note: shown ${note} | all solid: shown ${!!q('#pr-rough-note')}`);
    L.push(`progress all solid: ${txt(q('#pr-profile span'))}`);
    await show(prof({ pr: 6 })); L.push(`next up skips rough Pressure: ${/^Your lowest area is/.test(txt(q('#pr-next p')))}`);
    return L; });
  await show_mixed();
  await shot('practice-chart-rough');
  await p.reload(); await p.waitForTimeout(300); await setup();
  await step(async () => { const q = s => document.querySelector(s), L = [];
    await show([mk('the30', 1, [['point', 6, 'open', rep(5, 15)]])]); L.push(`after reload: outline ${!!q('.pr-c-lv[data-lv="regional"]')}`);
    q('.pr-lg[data-k="regional"]').click(); await new Promise(r => setTimeout(r, 120)); return L; });
  await step(async () => { const q = s => document.querySelector(s), qa = s => [...document.querySelectorAll(s)], txt = e => e ? e.textContent.replace(/\s+/g, ' ').trim() : null, L = [];
    const t = (days, total) => mk('the30', days, [['point', 6, 'open', 'p'.repeat(total) + 's'.repeat(30 - total)]]);
    await show([t(16, 21), t(20, 18), t(25, 24), t(30, 15)]);
    L.push(`check-up nudge: 16 days ${/Your last The 30 was 16 days ago\./.test(txt(q('.pr-nudge')))}`);
    L.push(`the30: ${txt(q('.pr-t30-row span'))} | ${txt(q('.pr-t30-row span:nth-child(2)'))} | sparkline points ${q('.pr-spark polyline').getAttribute('points').split(' ').length}`);
    const many = Array.from({ length: 13 }, (_, i) => mk('point-ladder', i, [['point', 6, 'open', rep(3, 15)]]));
    await show(many); const r1 = qa('.pr-rec').length; q('[data-act="pr-more"]').click(); await new Promise(r => setTimeout(r, 120));
    L.push(`recent: rows ${r1} | show more ${qa('.pr-rec').length}`);
    await show([mk('the30', 0, [['point', 6, 'open', 'p'.repeat(21) + 's'.repeat(9)]]), mk('the30', 1, [['point', 6, 'open', [...rep(5, 9), ...rep(3, 9), ...rep(1, 6), ...rep(0, 6)]]])]);
    L.push(`recent: ${txt(q('.pr-rec .pr-rec-n'))} | ${txt(q('.pr-rec .pr-rec-t'))} | old ${txt(qa('.pr-rec')[1]?.querySelector('.pr-rec-n'))} converted ${txt(qa('.pr-rec')[1]?.querySelector('.pr-rec-t'))}`); await show(many);
    L.push(`phone 390: no sideways scroll ${document.documentElement.scrollWidth <= innerWidth} | rows 44px ${qa('.pr-area-row, .pr-rec, .pr-lg, #pr-linked .btn').every(e => e.getBoundingClientRect().height >= 44)}`);
    const sid = many[0].id; q(`.pr-rec[href="#practice.s.${sid}"]`).click(); await new Promise(r => setTimeout(r, 250));
    const ro = !!q('#pr-sum') && !q('#pr-status') && !q('[data-act="pr-again"]');
    q('[data-act="pr-del"]').click(); await new Promise(r => setTimeout(r, 80)); q('[data-act="pr-del-yes"]').click(); await new Promise(r => setTimeout(r, 250));
    L.push(`saved summary: hash #practice.s.${sid === 'sv' + sid.slice(2) ? '<sid>' : sid} | read only ${ro} | delete ${window.__dels[0] === sid && location.hash === '#practice'}`);
    return L; });
  // the ground (practice-ground): a pass counts ×PRACTICE_GROUND on the chart, capped at 100; Pressure unchanged; the split by ground
  await step(async () => { const q = s => document.querySelector(s), qa = s => [...document.querySelectorAll(s)], txt = e => e ? e.textContent.replace(/\s+/g, ' ').trim() : null, L = [];
    const g = (s, ground) => (ground ? Object.assign(s, { ground }) : s), pt = (days, pass, n, ground) => g(mk('point-ladder', days, [['point', 6, 'open', 'p'.repeat(pass) + 's'.repeat(n - pass)]]), ground);
    const v = gr => area([pt(0, 12, 20, gr)], 'pointing').value;
    L.push(`ground factor: easy ${v('easy')} | medium ${v('medium')} | hard ${v('hard')}`);
    L.push(`cap: hard 95% passes → ${area([pt(0, 19, 20, 'hard')], 'pointing').value}`);
    const old = area([pt(0, 12, 20)], 'pointing'), oh = area([pt(0, 12, 20), pt(1, 12, 20, 'hard')], 'pointing');
    L.push(`old session (no ground): factor ${old.value / 60} | in split ${!!oh.split}`);
    const pa = gr => area(prof().map(s => g(s, gr)), 'pressure').value;
    L.push(`pressure unchanged by ground: ${pa('hard') === pa('') && pa('hard') != null}`);
    await show([pt(0, 18, 25, 'easy'), pt(1, 29, 50, 'hard')]); q('.pr-area-row[data-k="pointing"]').click(); await new Promise(r => setTimeout(r, 150));
    const two = txt(q('.pr-grd-split'));
    await show([pt(0, 18, 25, 'hard'), pt(1, 29, 50, 'hard')]); q('.pr-area-row[data-k="pointing"]').click(); await new Promise(r => setTimeout(r, 150));
    L.push(`split: ${two} | one ground: ${q('.pr-grd-split') ? 'split line' : 'no split line'}`);
    await show([pt(0, 12, 20, 'hard'), pt(1, 12, 20)]); const rec = qa('.pr-rec');
    L.push(`recent: tag ${txt(rec[0]?.querySelector('.pr-rec-g'))} | old session ${rec[1]?.querySelector('.pr-rec-g') ? 'tag' : 'no tag'}`);
    return L; });
  await p.evaluate(async () => { const g = (s, ground) => Object.assign(s, { ground }), pt = (days, pass, n, ground) => g(mk('point-ladder', days, [['point', 6, 'open', 'p'.repeat(pass) + 's'.repeat(n - pass)]]), ground);
    await show([...full(), pt(0, 18, 25, 'easy'), pt(1, 26, 40, 'medium'), pt(2, 29, 50, 'hard')]); document.querySelector('.pr-area-row[data-k="pointing"]').click(); await new Promise(r => setTimeout(r, 150)); });
  await shot('practice-ground-split');
  // screenshots: a full chart with an area open, and the desktop
  await p.evaluate(async () => { await show(full()); document.querySelector('.pr-area-row[data-k="shooting"]').click(); await new Promise(r => setTimeout(r, 150)); });
  await shot('practice-chart-area');
  await p.setViewportSize({ width: 1280, height: 900 }); await p.waitForTimeout(150); await p.screenshot({ path: 'test-results/practice-chart-desktop.png', fullPage: true });
  console.log('errs', JSON.stringify(errs)); await b.close();
})();
