// My game page (my-game-page): a player opens #practice and enters the player code the admin made for them. Switched off,
// wrong and empty codes, lower case with spaces, staying linked across reloads, a replaced code, "Not you?", French and phone.
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
(async () => {
  const ADMIN = fs.readFileSync(path.join(__dirname, '..', 'firestore.rules'), 'utf8').match(/token\.email in \['([^']+)'/)[1];
  const b = await chromium.launch(); const errs = []; const W = process.env.WEB_URL;
  const mk = async (n, width) => { const c = await b.newContext({ viewport: { width, height: 844 } }); await c.addInitScript(() => { window.__CARREAU_EMULATOR = true; }); const p = await c.newPage();
    p.on('pageerror', e => errs.push(n + ': ' + e.message)); return p; };
  const w = ms => new Promise(r => setTimeout(r, ms)); const log = (...a) => console.log(...a);
  const text = (p, s) => p.evaluate(sel => (document.querySelector(sel)?.innerText || '').replace(/\s+/g, ' ').trim(), s);
  const has = (p, s) => p.$(s).then(Boolean);
  const enter = async (p, v) => { await p.fill('#pr-code', v); await p.click('[data-act="pr-link"]'); await w(1500); };

  // the admin makes a code (My game still off)
  const AD = await mk('admin', 1100); await AD.goto(W + '#admin'); await w(2500); await AD.evaluate(e => window.__testGoogle(e), ADMIN); await w(3000);
  await AD.fill('#pc-name', 'Test Player'); await AD.click('[data-act="pc-make"]'); await w(1500);
  const code = await text(AD, '#pc-made-code');
  await AD.evaluate(() => window.__testSetSite({ practice: false })); await w(500); // My game starts off, whatever an earlier test left

  // a player's phone
  const D = await mk('player', 390); await D.goto(W + '#practice'); await w(3500);
  log('switched off:', await text(D, '#pr-off'), '| form', await has(D, '#pr-code'), '| landing', await has(D, '#pr-landing'));
  await AD.click('[data-act="pc-switch"]'); await w(2000);
  log('entry screen:', await has(D, '#pr-entry'), '| box 16px', await D.$eval('#pr-code', e => getComputedStyle(e).fontSize === '16px'));
  await D.click('[data-act="pr-link"]'); await w(500); log('empty:', await text(D, '#pr-err'));
  await enter(D, 'NOPE9999'); log('wrong code:', await text(D, '#pr-err'));
  await D.screenshot({ path: 'test-results/my-game-entry-phone.png' });
  await enter(D, code.slice(0, 4).toLowerCase() + ' ' + code.slice(4).toLowerCase());
  log('lower case with a space: linked', await has(D, '#pr-linked'));
  log('linked:', await text(D, '#pr-linked h3'));
  await D.screenshot({ path: 'test-results/my-game-linked-phone.png' });
  const phone = await D.evaluate(() => ({ sideways: document.documentElement.scrollWidth > window.innerWidth + 1,
    small: [...document.querySelectorAll('.pr-page .btn')].filter(x => x.offsetParent && x.getBoundingClientRect().height < 44).map(x => x.textContent.trim()) }));
  await D.reload(); await w(3500); log('after reload:', await text(D, '#pr-linked h3'));

  // the admin replaces the code: the phone is told, and the new code opens the same profile
  await AD.click(`[data-act="pc-new"][data-code="${code}"]`); await w(1500); const code2 = await text(AD, '#pc-made-code');
  await D.reload(); await w(3500); log('revoked:', await text(D, '#pr-entry .notice'));
  await D.click('[data-act="pr-link"]'); await w(300); // empty: still the entry screen
  await enter(D, code2); log('new code:', await text(D, '#pr-linked h3'));
  // pass or fail (practice-pass-fail): a v 2 session ({ r } per boule) saves, and an old v 1 session ({ s } per boule) still reads
  log(await D.evaluate(async () => { const C = window.__carreau, P = C.S.practice, rd = b => ({ k: 'point', d: 6, sit: 'open', tech: '', p: false, scene: '', b });
    const v2 = { sc: 'the30', v: 2, start: Date.now(), at: null, surface: '', total: 21, max: 30,
      rounds: Array.from({ length: 10 }, (_, i) => rd((i < 7 ? ['pass', 'pass', 'pass'] : ['short', 'short', 'long']).map(r => ({ r })))) };
    const old = [...Array(6).fill([5, 3, 0]), [3, 3, 3], [3, 3, 3], [1, 0, 0], [1, 0, 0]];
    const v1 = { sc: 'the30', v: 1, start: Date.now() - 864e5, at: null, surface: '', total: 68, max: 150, rounds: old.map(ss => rd(ss.map(s => ({ s, x: null, y: null })))) };
    const ok = async (d, sid) => { try { await P.save(d, sid); return true; } catch (e) { return 'blocked ' + e.code; } };
    const s2 = await ok(v2, 'sPASSFAIL0002'), s1 = await ok(v1, 'sOLDONE000001');
    let list = []; for (let i = 0; i < 50 && list.length < 2; i++) { list = (P.sessions() || []).filter(x => /^sPASSFAIL0002$|^sOLDONE000001$/.test(x.id)); await new Promise(r => setTimeout(r, 100)); }
    const a = list.find(x => x.v === 2), o = list.find(x => x.v === 1), sc = x => x ? `${C.prScore(x).total}/${C.prScore(x).max}` : 'missing';
    return `pass or fail session: saves ${s2} | v ${a?.v} | max ${a?.max} | reads ${sc(a)} | old v 1 saved ${s1} reads ${sc(o)}`; }));
  await D.click('[data-act="pr-unlink"]'); await w(1500);
  const dev = await D.evaluate(async () => { try { return await window.__testRaw.get('playerdev/' + window.__testUid()); } catch (e) { return 'blocked ' + e.code; } });
  log('use a different code: entry screen', await has(D, '#pr-entry'), '| playerdev gone', dev === null);
  log('phone 390: no sideways scroll', !phone.sideways && !(await D.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)),
    '| buttons 44px', !phone.small.length && (await D.evaluate(() => [...document.querySelectorAll('.pr-page .btn')].filter(x => x.offsetParent).every(x => x.getBoundingClientRect().height >= 44))), JSON.stringify(phone.small));

  // French
  await D.click('[data-act="lang-menu"]'); await w(200); await D.click('[data-lang="fr"]'); await w(1500);
  log('French:', await text(D, '.pr-page h2'), '|', await text(D, '#pr-entry label'));

  // desktop
  const DK = await mk('desktop', 1100); await DK.goto(W + '#practice'); await w(3500); await DK.screenshot({ path: 'test-results/my-game-entry-desktop.png' });
  await DK.fill('#pr-code', code2); await DK.click('[data-act="pr-link"]'); await w(1500); await DK.screenshot({ path: 'test-results/my-game-linked-desktop.png' });
  log('desktop linked:', await text(DK, '#pr-linked h3'));
  await AD.evaluate(() => window.__testSetSite({ practice: false })); await w(500); // put the switch back for later tests
  log('errs', JSON.stringify(errs));
  await b.close();
})();
