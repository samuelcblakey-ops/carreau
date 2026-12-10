// My game opens fast (practice-fast-start) in the local build, in app mode (window.SN_APP = "mygame"), with a fake website
// layer that the test holds back (state() says loading until the test lets it answer), so the in-between states can be seen:
// the landing page and a guide drawn before the link is known, the hub drawn from the phone's copy (mygame-hub) with
// "Updating…", then fresh data; the copy dropped when the phone isn't linked any more or on "Not you?", a saved session added
// to it, and a copy that would be over 400 KB trimmed.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const errs = [];
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await c.addInitScript(() => document.addEventListener('DOMContentLoaded', () => { const m = document.createElement('meta'); m.name = 'viewport'; m.content = 'width=device-width,initial-scale=1'; document.head.prepend(m); }));
  await c.addInitScript(() => { window.SN_PRACTICE = true; window.SN_APP = 'mygame'; window.__appGo = () => {};
    // what #main showed from the first render on
    window.__mainSeen = []; document.addEventListener('DOMContentLoaded', () => { const m = document.getElementById('main'); new MutationObserver(() => window.__mainSeen.push(m.textContent.trim().slice(0, 80))).observe(m, { childList: true, subtree: true }); }); });
  const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message));
  await p.goto(process.env.APP_URL + '#practice'); await p.waitForTimeout(300);
  await p.evaluate(() => {
    const D = 864e5, now = Date.now(); let n = 0;
    // a saved pass-or-fail session (practice-pass-fail): 6 m pointing, passes then shorts
    window.mk = (days, pass, of = 15) => ({ id: 'sv' + (++n), sc: 'point-ladder', v: 2, start: now - days * D, at: now - days * D, surface: '', ground: 'easy', total: pass, max: of,
      rounds: [{ k: 'point', d: 6, sit: 'open', tech: '', p: false, scene: '', b: Array.from({ length: of }, (_, i) => ({ r: i < pass ? 'pass' : 'short' })) }] });
    // the held-back website layer: state() answers what the test has set; sessions() its list
    window.held = (st, sessions = null) => { window.__st = Object.assign({ loading: true, on: true, name: '', pid: '', uid: 'u1', revoked: false }, st); window.__sess = sessions;
      window.__carreau.S.practice = { state: () => Object.assign({}, window.__st), sessions: () => window.__sess, save: async (d, sid) => { window.__sess = [Object.assign({}, d, { id: sid, at: Date.now() }), ...(window.__sess || [])]; return { id: sid }; },
        del: async () => {}, link: async () => {}, unlink: async () => { Object.assign(window.__st, { name: '', pid: '' }); }, stopSessions() {} }; };
    window.answer = (st, sessions) => { Object.assign(window.__st, st); if (sessions !== undefined) window.__sess = sessions; window.__carreau.S.practicePaint(); };
    window.go = async h => { document.activeElement?.blur(); if (location.hash === h) window.__carreau.S.practicePaint(); else location.hash = h; await new Promise(r => setTimeout(r, 200)); };
    window.hub = () => { try { return JSON.parse(localStorage.getItem('mygame-hub')); } catch { return null; } };
  });
  const step = f => p.evaluate(f).then(L => { L.forEach(l => console.log(l)); }, e => console.log('ERROR ' + e.message));
  const shot = async name => { for (const t of ['light', 'dark']) { await p.evaluate(t => { document.documentElement.dataset.theme = t; }, t); await p.waitForTimeout(80); await p.screenshot({ path: `test-results/${name}-${t}.png` }); }
    await p.evaluate(() => { document.documentElement.dataset.theme = 'light'; }); };
  const seen = await p.evaluate(() => window.__mainSeen);
  console.log(`app mode from the start: loading competitions ${seen.some(x => /Loading competitions/.test(x))} | main empty ${seen.some(x => !x)}`);

  // 1. not linked: the landing page at once; Get started says Checking… until the link is known, then the code box, same height
  await step(async () => { const q = s => document.querySelector(s), txt = e => e ? e.textContent.replace(/\s+/g, ' ').trim() : null, L = [];
    localStorage.removeItem('mygame-hub'); held({}); await go('#practice.how'); await go('#practice');
    const main = q('#main');
    L.push(`first paint, not linked: landing heading ${!!q('#pr-landing .pr-h1')} | Get started ${txt(q('#pr-get .panel'))} | loading competitions ${/Loading competitions/.test(main.textContent)} | main empty ${!main.textContent.trim()}`);
    window.__h0 = q('#pr-get .panel').getBoundingClientRect().height; return L; });
  await p.evaluate(() => document.getElementById('pr-get').scrollIntoView({ block: 'center' })); await shot('practice-fast-landing');
  await step(async () => { const q = s => document.querySelector(s), L = [];
    answer({ loading: false }); await new Promise(r => setTimeout(r, 120));
    const h1 = q('#pr-entry').getBoundingClientRect().height;
    L.push(`get started filled: code box ${!!q('#pr-code')} | height ${Math.round(window.__h0)} → ${Math.round(h1)} | no jump ${Math.abs(h1 - window.__h0) <= 2}`); return L; });

  // 1b. Firebase couldn't load (or no answer in 15 s): Get started says so, with Try again and the reason, instead of spinning for ever
  await step(async () => { const q = s => document.querySelector(s), txt = e => e ? e.textContent.replace(/\s+/g, ' ').trim() : null, L = [];
    held({ failed: 'load: test' }); await go('#practice.how'); await go('#practice');
    L.push(`couldn't connect: ${txt(q('#pr-failed p'))} | try again ${!!q('#pr-failed [data-act="pr-reload"]')} | reason ${txt(q('#pr-failed .pr-muted'))} | spinner ${!!q('#pr-checking')}`);
    answer({ loading: false, failed: '' }); await new Promise(r => setTimeout(r, 120));
    L.push(`answer after all: code box ${!!q('#pr-code')}`); return L; });
  // 2. a guide: drawn at once; Start, tapped before the link is known, waits, then starts once the phone turns out linked
  await step(async () => { const q = s => document.querySelector(s), qa = s => [...document.querySelectorAll(s)], L = [];
    held({}); await go('#practice'); await go('#practice.point-ladder');
    const why = qa('#pr-guide h3').some(h => h.textContent.trim() === 'Why it matters');
    q('#pr-start').click(); await new Promise(r => setTimeout(r, 120));
    const busy = q('#pr-start')?.getAttribute('aria-busy') === 'true' && !!q('#pr-start .pr-spin'), stay = location.hash === '#practice.point-ladder';
    window.__busy = busy && stay; return [`(guide waits: busy ${busy} | stays ${stay})`]; });
  await p.evaluate(() => scrollTo(0, document.body.scrollHeight)); await shot('practice-fast-guide');
  await step(async () => { const L = [];
    answer({ loading: false, name: 'Test Player', pid: 'pTEST' }, []); await new Promise(r => setTimeout(r, 250));
    L.push(`first paint, guide: Why it matters ${!!document.querySelector('#pr-guide') || location.hash.endsWith('.go')} | start waits for link ${window.__busy && location.hash === '#practice.point-ladder.go'}`);
    location.hash = '#practice'; await new Promise(r => setTimeout(r, 200)); return L; });

  // 3. the phone's copy: the hub at once with Updating…, then fresh data quietly (scroll and the open area kept)
  await step(async () => { const q = s => document.querySelector(s), txt = e => e ? e.textContent.replace(/\s+/g, ' ').trim() : null, L = [];
    const list = [mk(1, 9), mk(3, 10), mk(5, 8), mk(8, 11), mk(12, 9), mk(20, 12)];
    localStorage.setItem('mygame-hub', JSON.stringify({ v: 1, uid: 'u1', pid: 'pTEST', name: 'Test Player', at: Date.now(), sessions: list }));
    held({}); await go('#practice.how'); await go('#practice');
    L.push(`cached hub: ${txt(q('.pr-hello'))?.replace(/ Updating…$/, '')} | chart ${!!q('#pr-chart svg')} | Updating… ${!!q('#pr-upd')}`);
    window.__list = list; return L; });
  await shot('practice-fast-hub');
  await step(async () => { const q = s => document.querySelector(s), L = [];
    q('.pr-area-row[data-k="pointing"]').click(); await new Promise(r => setTimeout(r, 120)); scrollTo(0, 300); await new Promise(r => setTimeout(r, 80)); const y = scrollY;
    answer({ loading: false, name: 'Test Player', pid: 'pTEST' }, [mk(0, 13), ...window.__list]); await new Promise(r => setTimeout(r, 150));
    L.push(`Updating… ${!!q('#pr-upd')} | scroll kept ${Math.abs(scrollY - y) < 2} | open area kept ${q('.pr-area-row[data-k="pointing"]')?.getAttribute('aria-expanded') === 'true'}`);
    L.push(`fresh data kept as the copy: sessions ${hub()?.sessions.length} | uid ${hub()?.uid} | pid ${hub()?.pid}`); return L; });

  // 3b. the check couldn't reach the server (practice-offline-open): the hub stays, from the copy, marked Offline; the copy is kept;
  // once the server answers, the label goes. A guide's Start, tapped then, says it couldn't connect instead of spinning.
  await step(async () => { const q = s => document.querySelector(s), txt = e => e ? e.textContent.replace(/\s+/g, ' ').trim() : null, L = [];
    localStorage.setItem('mygame-hub', JSON.stringify({ v: 1, uid: 'u1', pid: 'pTEST', name: 'Test Player', at: Date.now(), sessions: window.__list }));
    held({ failed: 'offline: unavailable' }); await go('#practice.how'); await go('#practice');
    L.push(`offline with a copy: ${txt(q('.pr-hello'))} | chart ${!!q('#pr-chart svg')} | copy kept ${!!hub()} | landing ${!!q('#pr-landing')}`);
    // with the copy the phone knows its player, so Start starts (sessions save on the phone); without one it can't know
    await go('#practice.point-ladder'); L.push(`offline with a copy, guide Start: ${q('#pr-start')?.getAttribute('href')}`);
    localStorage.removeItem('mygame-hub'); await go('#practice'); await go('#practice.point-ladder'); q('#pr-start').click(); await new Promise(r => setTimeout(r, 150));
    L.push(`offline, no copy, guide Start: ${txt(q('#toast'))} | spinner ${!!q('#pr-start .pr-spin')} | stays ${location.hash === '#practice.point-ladder'}`);
    localStorage.setItem('mygame-hub', JSON.stringify({ v: 1, uid: 'u1', pid: 'pTEST', name: 'Test Player', at: Date.now(), sessions: window.__list }));
    await go('#practice'); answer({ loading: false, failed: '', name: 'Test Player', pid: 'pTEST' }, window.__list); await new Promise(r => setTimeout(r, 150));
    L.push(`back online: ${txt(q('.pr-hello'))} | copy kept ${!!hub()}`); return L; });
  await p.evaluate(async () => { localStorage.setItem('mygame-hub', JSON.stringify({ v: 1, uid: 'u1', pid: 'pTEST', name: 'Test Player', at: Date.now(), sessions: window.__list }));
    held({ failed: 'offline: unavailable' }); await go('#practice.how'); await go('#practice'); });
  await shot('practice-offline-hub');
  // 4. the fresh check finds the phone isn't linked any more: the copy goes, the landing page shows
  await step(async () => { const q = s => document.querySelector(s), L = [];
    held({}); await go('#practice.how'); await go('#practice'); const had = !!hub();
    answer({ loading: false, name: '', pid: '', revoked: true }); await new Promise(r => setTimeout(r, 150));
    L.push(`cache dropped when unlinked: landing ${!!q('#pr-landing')} | mygame-hub gone ${had && !hub()} | ${q('#pr-entry .notice')?.textContent.trim()}`); return L; });

  // 5. "Not you? Use a different code" deletes the copy
  await step(async () => { const q = s => document.querySelector(s), L = [];
    held({ loading: false, name: 'Test Player', pid: 'pTEST' }, window.__list); await go('#practice.how'); await go('#practice'); const had = !!hub();
    q('[data-act="pr-unlink"]').click(); await new Promise(r => setTimeout(r, 150));
    L.push(`Not you?: mygame-hub gone ${had && !hub()}`); return L; });

  // 6. a session saved on this phone is in the copy at once; a deleted one goes
  await step(async () => { const C = window.__carreau, L = [];
    held({ loading: false, name: 'Test Player', pid: 'pTEST' }, window.__list); await go('#practice.how'); await go('#practice');
    const s = C.PRACTICE.find(x => x.id === 'point-ladder'), rounds = C.prMakeRounds(s, () => 0).map(r => Object.assign(r, { b: [{ r: 'pass' }, { r: 'short' }, { r: 'pass' }] }));
    await C.prSaveRun({ sc: s.id, pid: 'pTEST', start: Date.now(), surface: '', ground: 'hard', rounds, cur: rounds.length, sid: 'sNEW', fin: true });
    const saved = hub()?.sessions[0];
    L.push(`save a session: cache has it ${saved?.id === 'sNEW' && saved?.ground === 'hard'}`); return L; });

  // 7. a copy that would be over 400 KB keeps fewer sessions
  await step(async () => { const L = [];
    const big = Array.from({ length: 300 }, (_, i) => mk(i % 50, 20, 120));
    held({ loading: false, name: 'Test Player', pid: 'pTEST' }, big); await go('#practice.how'); await go('#practice');
    const raw = localStorage.getItem('mygame-hub') || '', size = new TextEncoder().encode(raw).length, n = JSON.parse(raw).sessions.length;
    const one = new TextEncoder().encode(JSON.stringify(big)).length;
    L.push(`cache over 400 KB: trimmed ${one > 400e3 && size <= 400e3 && n > 0 && n < big.length}`);
    L.push(`(copy ${Math.round(size / 1000)} KB, ${n} of ${big.length} sessions; all would be ${Math.round(one / 1000)} KB)`);
    L.push(`phone 390: no sideways scroll ${document.documentElement.scrollWidth <= innerWidth}`); return L; });
  console.log('errs', JSON.stringify(errs)); await b.close();
})();
