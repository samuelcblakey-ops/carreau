// My game page (my-game-page) in the local build (no website layer): #practice opens the page, which says where My game
// lives; its Back button returns to the open competition's tab.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(process.env.APP_URL); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(300);
  const out = await p.evaluate(async () => { const S = window.__carreau.S, w = ms => new Promise(r => setTimeout(r, ms)), q = s => document.querySelector(s); const L = []; try {
    location.hash = '#practice'; await w(250);
    L.push(`practice route: view ${S.liveRoute?.view}`);
    L.push(`local page: ${q('#pr-box').innerText.trim()} | heading ${q('.pr-page h2').textContent.trim()}`);
    // from a competition: Back returns to its tab
    location.hash = ''; await w(150); q('[data-act="new-t"]').click(); await w(200); q('[data-tab="draw"]').click(); await w(150);
    location.hash = '#practice'; await w(250); q('.pr-page .hof-hero .btn').click(); await w(250);
    L.push(`back from a competition: tab ${S.tab} | page gone ${!q('.pr-page')}`);
  } catch (e) { L.push('ERROR ' + e.message); } return L; });
  out.forEach(l => console.log(l));
  await p.evaluate(() => { location.hash = '#practice'; }); await p.waitForTimeout(250); await p.screenshot({ path: 'test-results/my-game-local.png' });
  console.log('errs', JSON.stringify(errs)); await b.close();
})();
