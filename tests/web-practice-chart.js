// My game's player chart (practice-chart) on the emulators: a linked device saves a session the way the logger does,
// the hub's chart and recent sessions pick it up live, it's still there after a reload, and deleting it from its summary removes it.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
(async () => {
  const ADMIN = fs.readFileSync(path.join(__dirname, '..', 'firestore.rules'), 'utf8').match(/token\.email in \['([^']+)'/)[1];
  const b = await chromium.launch(); const errs = []; const W = process.env.WEB_URL;
  const mk = async (n, width = 1100) => { const c = await b.newContext({ viewport: { width, height: 900 } }); await c.addInitScript(() => { window.__CARREAU_EMULATOR = true; }); const p = await c.newPage();
    p.on('pageerror', e => errs.push(n + ': ' + e.message)); return p; };
  const w = ms => new Promise(r => setTimeout(r, ms)); const log = (...a) => console.log(...a);
  const text = (p, s) => p.evaluate(sel => (document.querySelector(sel)?.innerText || '').replace(/\s+/g, ' ').trim(), s);

  const AD = await mk('admin'); await AD.goto(W + '#admin'); await w(2500); await AD.evaluate(e => window.__testGoogle(e), ADMIN); await w(3000);
  await AD.evaluate(() => window.__testSetSite({ practice: true })); await w(800);
  await AD.fill('#pc-name', 'Chart Player'); await AD.click('[data-act="pc-make"]'); await w(1500);
  const code = await text(AD, '#pc-made-code');

  const D = await mk('device', 390); await D.goto(W + '#practice'); await w(3500);
  await D.fill('#pr-code', code); await D.click('[data-act="pr-link"]'); await w(2500);
  // a finished Pointing ladder, saved as the logger saves it
  await D.evaluate(async () => { const r = d => ({ k: 'point', d, sit: 'open', tech: '', p: false, scene: '', b: [5, 3, 3].map(s => ({ s, x: null, y: null })) });
    await window.__carreau.S.practice.save({ sc: 'point-ladder', v: 1, start: Date.now() - 6e5, at: null, surface: '', total: 55, max: 75, rounds: [6, 6, 7, 8, 8].map(r) }, 'sCHART000001'); }); // 15 boules at 6–8 m: enough for Pointing
  await w(2000);
  log('chart after save: Pointing value', /^~\d+\s*rough$/i.test(await text(D, '.pr-area-row[data-k="pointing"] .pr-area-v')), '| recent', (await D.$$('.pr-rec')).length); // 15 boules: rough (practice-chart-confidence)
  await D.reload(); await w(4000);
  log('after reload: recent', (await D.$$('.pr-rec')).length);
  await D.click('.pr-rec'); await w(800); await D.click('[data-act="pr-del"]'); await w(200); await D.click('[data-act="pr-del-yes"]'); await w(2000);
  log('delete from summary: recent', (await D.$$('.pr-rec')).length);
  await D.screenshot({ path: 'test-results/practice-chart-web.png', fullPage: true });
  await AD.evaluate(() => window.__testSetSite({ practice: false })); await w(500);
  log('errs', JSON.stringify(errs));
  await b.close();
})();
