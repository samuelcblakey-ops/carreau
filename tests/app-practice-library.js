// My game's practice library (practice-library) in the local build, with a fake linked device: the hub lists every session by
// group, each card opens its guide at #practice.<id> (what it trains, why, set-up with a diagram, kit, scoring and a tip).
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(process.env.APP_URL); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(300);
  const link = () => p.evaluate(() => { window.__carreau.S.practice = { state: () => ({ name: "Test Player", on: true }), link() {}, unlink() {} }; });
  await link();
  const out = await p.evaluate(async () => { const C = window.__carreau, S = C.S, w = ms => new Promise(r => setTimeout(r, ms)), q = s => document.querySelector(s), qa = s => [...document.querySelectorAll(s)]; const L = [];
    const txt = e => e ? e.textContent.replace(/\s+/g, ' ').trim() : null; try {
    location.hash = '#practice'; await w(250);
    L.push(`pointing group: ${qa('.pr-group')[1].querySelectorAll('.pr-card-n').length && [...qa('.pr-group')[1].querySelectorAll('.pr-card-n')].map(txt).join(',')}`);
    L.push(`shooting group: ${[...qa('.pr-group')[2].querySelectorAll('.pr-card-n')].map(txt).join(',')}`);
    L.push(`game-like group: ${[...qa('.pr-group')[3].querySelectorAll('.pr-card-n')].map(txt).join(',')}`);
    { const c = q('[data-pr="jack-mark"]'), ch = [...c.querySelectorAll('.pr-chips .pill')];
      L.push(`card jack-mark: chips ${ch.map(txt).join(',')} | plain ${ch.every(e => e.classList.contains('pr-chip-also') && !e.classList.contains('pr-chip'))} | meta ${txt(c.querySelector('.pr-meta'))}`); }
    L.push(`hub: groups ${qa('.pr-gh').map(txt).join(',')} | cards ${qa('.pr-card').length}`, `hub cards match the data: ${qa('.pr-card').length === C.PRACTICE.length}`);
    const c = q('.pr-card[data-pr="the30"]'); L.push(`card the30: ${txt(c.querySelector('.pr-card-n'))} | chips ${c.querySelectorAll('.pr-chip').length} | meta ${txt(c.querySelector('.pr-meta'))}`);
    { const pl = q('.pr-card[data-pr="point-ladder"]'); L.push(`card point-ladder: meta ${txt(pl.querySelector('.pr-meta'))}`); }
    { const c = q('.pr-card[data-pr="drag-back"]'); L.push(`card drag-back: tag ${txt(c.querySelector('.pr-adv'))} | meta ${txt(c.querySelector('.pr-meta'))}`, `advanced tags: ${qa('.pr-card .pr-adv').length}`); } // practice-drag-back
    { const odd = { 'precision-card': 20, 'sudden-death': 8 }; L.push(`sizes: 30 boules every session but Precision card 20, Sudden death 8 | ${C.PRACTICE.every(s => s.boules === (odd[s.id] || 30) && C.prBoules(s) === s.boules)}`); }
    q('.pr-card[data-pr="point-ladder"]').click(); await w(250);
    L.push(`open point-ladder: hash ${location.hash} | heading ${txt(q('.pr-gn'))}`);
    L.push(`guide sections: ${qa('.pr-guide h3').map(txt).join(',')}`);
    L.push(`guide point-ladder: steps ${qa('.pr-steps li').length} | kit ${qa('.pr-kit li').length} | diagram ${!!q('.pr-guide svg.pr-dg[role="img"]')}`);
    const outs = async id => { location.hash = '#practice.' + id; await w(200); return qa('.pr-out li b').map(txt).join(','); };
    L.push(`guide shoot-ladder: outcomes ${await outs('shoot-ladder')}`);
    L.push(`guide shoot-jack: outcomes ${await outs('shoot-jack')}`);
    // a carreau: the hit boule stops within 50 cm of where the target was (carreau-50cm)
    location.hash = '#practice.carreau-hunt'; await w(200);
    L.push(`carreau: ${txt(qa('.pr-out li')[0])} | set-up ${/50 cm out: a hit that stops inside the big one is a carreau\./.test(txt(q('.pr-steps li')))} | chart ${window.__carreau.PR_AREA_INFO.carreau.what}`);
    location.hash = '#practice.drag-back'; await w(200); L.push(`guide drag-back: wider pass line ${/50 cm, not 30/.test(txt(q('#pr-wide')) || '') && !!q('.pr-gn .pr-adv')}`);
    { const sc = () => txt(qa('.pr-guide h3').find(h => txt(h) === 'How to score')?.nextElementSibling);
      location.hash = '#practice.point-ladder'; await w(200); L.push(`guide point-ladder score: ${sc()}`);
      location.hash = '#practice.the30'; await w(200); const wy = txt(qa('.pr-guide h3').find(h => txt(h) === 'Why it matters')?.nextElementSibling) || '';
      L.push(`guide the30 why ends: ${wy.slice(wy.lastIndexOf('and ') + 4)}`); L.push(`outcomes: ${(await outs('shoot-ladder'))}`); } // pass or fail (practice-pass-fail)
    location.hash = '#practice.jack-mark'; await w(200); L.push(`guide jack-mark: ${txt(q('.pr-side-note'))?.split('.')[0]}. | also ${!!q('.pr-guide .pr-also')} | meta ${txt(q('.pr-foot'))}`);
    let ok = { d: 0, why: 0, tip: 0 };
    for (const s of C.PRACTICE) { location.hash = '#practice.' + s.id; await w(120);
      if (q('.pr-guide svg.pr-dg[role="img"]')?.getAttribute('aria-label') === 'Set-up for ' + s.name && q('.pr-guide svg circle, .pr-guide svg rect')) ok.d++;
      if (q('.pr-guide')?.textContent.includes(s.why)) ok.why++; if (q('.pr-tip p')?.textContent === s.tip) ok.tip++; }
    const n = C.PRACTICE.length; L.push(`every session: diagram ${ok.d === n} | why ${ok.why === n} | tip ${ok.tip === n} (${n})`);
    location.hash = '#practice.nope'; await w(200); L.push(`unknown id: hub ${qa('.pr-card').length === C.PRACTICE.length && !q('.pr-guide')}`);
    location.hash = '#practice.blocker'; await w(200); q('.pr-guide a[href="#practice"]').click(); await w(250);
    L.push(`back: hash ${location.hash} | cards ${qa('.pr-card').length}`);
    L.push(`phone 390: no sideways scroll ${document.documentElement.scrollWidth <= innerWidth} | cards 44px ${qa('.pr-card, .pr-guide .btn, #pr-box .btn').every(e => e.getBoundingClientRect().height >= 44)}`);
    const r = C.PRACTICE.find(s => s.id === 'the30').rounds; L.push(`data: rounds the30 ${r.length} | rounds point-ladder ${C.PRACTICE.find(s => s.id === 'point-ladder').rounds.length} | boules match ${C.PRACTICE.every(s => C.prBoules(s) === s.boules)}`);
  } catch (e) { L.push('ERROR ' + e.message + ' ' + e.stack); } return L; });
  out.forEach(l => console.log(l));
  const shot = async (hash, name) => { await p.evaluate(h => { location.hash = h; }, hash); await p.waitForTimeout(250); await p.screenshot({ path: `test-results/${name}.png`, fullPage: true }); };
  const theme = t => p.evaluate(t => { document.documentElement.dataset.theme = t; }, t);
  for (const t of ['light', 'dark']) { await theme(t);
    await shot('#practice', `practice-hub-${t}`); for (const id of ['the30', 'blocker', 'precision-card']) await shot('#practice.' + id, `practice-${id}-${t}`); }
  await theme('light');
  // the page in French
  await p.evaluate(() => { location.hash = '#practice'; }); await p.waitForTimeout(150);
  await p.click('[data-act="lang-menu"]'); await p.waitForTimeout(60); await p.click('[data-lang="fr"]'); await p.waitForTimeout(300); await link();
  await p.evaluate(() => { location.hash = '#practice.three-ways'; }); await p.waitForTimeout(100); await p.evaluate(() => { location.hash = '#practice'; }); await p.waitForTimeout(250);
  console.log('French: ' + await p.evaluate(() => [...document.querySelectorAll('.pr-lead')].find(e => e.nextElementSibling?.classList.contains('pr-group')).textContent.trim()));
  await shot('#practice.blocker', 'practice-blocker-fr');
  await p.click('[data-act="lang-menu"]'); await p.waitForTimeout(60); await p.click('[data-lang="en"]'); await p.waitForTimeout(300); await link();
  await p.setViewportSize({ width: 1280, height: 900 });
  await shot('#practice', 'practice-hub-desktop'); await shot('#practice.the30', 'practice-the30-desktop');
  console.log('errs', JSON.stringify(errs)); await b.close();
})();
