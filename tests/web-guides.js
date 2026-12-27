// Guides: the walk-through videos are served from the site, listed on #guides, linked from the welcome card, quick setup
// (the shooting one only once shooting is picked) and the footer, and play in a pop-up that Escape closes.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const errs = [];
  const c = await b.newContext({ viewport: { width: 1200, height: 900 } }); await c.addInitScript(() => { window.__CARREAU_EMULATOR = true; });
  const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message));
  const w = ms => p.waitForTimeout(ms); const log = (...a) => console.log(...a);
  await p.goto(process.env.WEB_URL); await p.waitForFunction(() => window.__carreau && window.__carreau.S.loaded, null, { timeout: 20000 }); await w(1500);
  // the welcome card shows when there's nothing to follow; earlier tests may have left competitions, so show it directly
  log('welcome link:', await p.evaluate(() => { const C = window.__carreau, S = C.S; const keep = [S.tournaments, S.tid]; S.tournaments = {}; S.tid = null; C.render();
    const t = document.querySelector('#main [data-act="guide-play"][data-id="first"]')?.innerText.replace(/\s+/g, ' ').trim() || ('NONE ' + document.querySelector('#main').innerText.slice(0, 200) + ' ' + !!S.guideLink); [S.tournaments, S.tid] = keep; C.render(); return t; }));
  log('footer link:', await p.evaluate(() => !!document.querySelector('#foot a[href="#guides"]')));
  await p.click('#foot a[href="#guides"]'); await w(800);
  const page = await p.evaluate(async () => { const cards = [...document.querySelectorAll('.guide-card')];
    await Promise.all([...document.querySelectorAll('.guide-card img')].map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; })));
    return { h: document.querySelector('main h2')?.textContent, cards: cards.map(c => c.querySelector('b').textContent), imgs: [...document.querySelectorAll('.guide-card img')].every(i => i.naturalWidth > 0) }; });
  log(`guides page: ${page.h} | ${page.cards.join(' / ')} | posters ${page.imgs}`);
  const files = await p.evaluate(async () => Promise.all(['videos/first-competition.mp4', 'videos/shooting-competition.mp4', 'videos/team-scores.mp4', 'videos/stream-a-game.mp4', 'videos/season-calendar.mp4'].map(async u => { const r = await fetch(u); const n = (await r.arrayBuffer()).byteLength; return `${r.status} ${r.headers.get('content-type')} ${n > 1e6}`; })));
  log('video files:', files.join(' | '));
  // the streaming guide is listed only while the admin has streaming switched on (it's off by default)
  const AC = await b.newContext(); await AC.addInitScript(() => { window.__CARREAU_EMULATOR = true; }); const AD = await AC.newPage();
  await AD.goto(process.env.WEB_URL + '#admin'); await w(3000); await AD.evaluate(() => window.__testGoogle('samuelcblakey@gmail.com')); await w(3500);
  await AD.evaluate(() => window.__testSetSite({ streaming: true })); await w(1500);
  log('streaming on, guides page:', await p.evaluate(() => [...document.querySelectorAll('.guide-card b')].map(c => c.textContent).join(' / ')));
  // the streaming guide: its poster shows and its video loads (size and length), and the Stream a game page links to it
  const sg = await p.evaluate(async () => { const img = document.querySelector('#guide-stream img'); const v = document.createElement('video'); v.muted = true; v.preload = 'metadata';
    const can = !!v.canPlayType('video/mp4; codecs="avc1.4d401f"'); let size = 'n/a', long = 'n/a';
    if (can) { v.src = 'videos/stream-a-game.mp4'; await new Promise(r => { v.onloadedmetadata = r; v.onerror = r; setTimeout(r, 8000); }); size = v.videoWidth + 'x' + v.videoHeight; long = Math.round(v.duration) > 120; }
    return { poster: !!img && img.naturalWidth > 0 && /stream-a-game\.jpg$/.test(img.getAttribute('src') || ''), size, long }; });
  await p.evaluate(() => { location.hash = 'streams'; }); await w(600);
  const sl = await p.evaluate(() => document.querySelector('main [data-act="guide-play"]')?.dataset.id || 'none');
  log(`stream guide: poster ${sg.poster} | video ${sg.size} | long ${sg.long} | streams page link: ${sl}`);
  await p.click('main [data-act="guide-play"][data-id="stream"]'); await w(500);
  log('streams page opens:', await p.evaluate(() => document.querySelector('#guide-modal video')?.getAttribute('src') + ' | ' + document.querySelector('#guide-modal h3')?.textContent));
  await p.click('#guide-modal [data-act="guide-close"]'); await w(300);
  // the Season Calendar guide (for organisers): its poster and video, and the link on the calendar page opens it
  await p.evaluate(() => { location.hash = 'guides'; }); await w(600);
  const cg = await p.evaluate(async () => { const img = document.querySelector('#guide-calendar img'); const v = document.createElement('video'); v.muted = true; v.preload = 'metadata';
    const can = !!v.canPlayType('video/mp4; codecs="avc1.4d401f"'); let size = 'n/a', long = 'n/a';
    if (can) { v.src = 'videos/season-calendar.mp4'; await new Promise(r => { v.onloadedmetadata = r; v.onerror = r; setTimeout(r, 8000); }); size = v.videoWidth + 'x' + v.videoHeight; long = Math.round(v.duration) > 100; }
    return { poster: !!img && img.naturalWidth > 0 && /season-calendar\.jpg$/.test(img.getAttribute('src') || ''), size, long }; });
  await p.evaluate(() => { location.hash = 'calendar'; }); await w(1200);
  const cl = await p.evaluate(() => document.querySelector('main .cal-guide [data-act="guide-play"]')?.dataset.id || 'none');
  log(`calendar guide: poster ${cg.poster} | video ${cg.size} | long ${cg.long} | calendar page link: ${cl}`);
  await p.click('main .cal-guide [data-act="guide-play"]'); await w(500);
  log('calendar page opens:', await p.evaluate(() => document.querySelector('#guide-modal video')?.getAttribute('src') + ' | ' + document.querySelector('#guide-modal h3')?.textContent));
  await p.click('#guide-modal [data-act="guide-close"]'); await w(300);
  // the Pick the Winner guide (pick-game-guide-video): listed with its length, poster and video served, and the player opens it
  // it's listed only while an event has the game's tab (pick-game-off-worlds), so give the event one
  await p.evaluate(() => { window.SN_EVENTS[0].tabs.push({ key: 'pick', label: 'Pick the Winner', tid: 'x', view: 'pick' }); location.hash = 'guides'; }); await w(600);
  await p.evaluate(() => window.__carreau.render()); await w(300);
  const pg = await p.evaluate(async () => { const card = document.querySelector('#guide-pick'), img = card?.querySelector('img');
    if (img && !img.complete) await new Promise(r => { img.onload = img.onerror = r; });
    const r = await fetch('videos/pick-the-winner.mp4'), n = (await r.arrayBuffer()).byteLength, rj = await fetch('videos/pick-the-winner.jpg');
    const v = document.createElement('video'); v.muted = true; v.preload = 'metadata'; let size = 'n/a', len = 'n/a';
    if (v.canPlayType('video/mp4; codecs="avc1.4d401f"')) { v.src = 'videos/pick-the-winner.mp4'; await new Promise(x => { v.onloadedmetadata = x; v.onerror = x; setTimeout(x, 8000); }); size = v.videoWidth + 'x' + v.videoHeight; len = Math.round(v.duration) >= 85 && Math.round(v.duration) <= 100; }
    return { listed: card ? card.querySelector('b').textContent + ' · ' + card.querySelector('.small').textContent : 'not listed', poster: !!img && img.naturalWidth > 0 && rj.status === 200,
      file: `${r.status} ${r.headers.get('content-type')} ${n > 1e6}`, size, len }; });
  log(`pick guide: ${pg.listed} | poster ${pg.poster} | file ${pg.file} | video ${pg.size} | about 1½ min ${pg.len}`);
  await p.click('.guide-card [data-act="guide-play"][data-id="pick"]'); await w(800);
  log('pick guide plays: ' + await p.evaluate(async () => { const v = document.querySelector('#guide-modal video'); if (!v) return 'no player';
    if (v.canPlayType('video/mp4; codecs="avc1.4d401f"')) { v.muted = true; try { await v.play(); } catch {} await new Promise(r => setTimeout(r, 1200)); }
    return v.getAttribute('src') + ' | ' + document.querySelector('#guide-modal h3').textContent + ' | playing ' + (v.canPlayType('video/mp4; codecs="avc1.4d401f"') ? v.currentTime > 0 : 'n/a'); }));
  await p.click('#guide-modal [data-act="guide-close"]'); await w(300);
  // My game's guide (practice-guide-video): poster and video served, listed with its length, and it plays (it has no sound)
  const mg = await p.evaluate(async () => { const card = document.querySelector('#guide-mygame');
    const rj = await fetch('videos/my-game.jpg'), rv = await fetch('videos/my-game.mp4'); await rv.arrayBuffer();
    return { listed: card ? card.querySelector('b').textContent + ' · ' + card.querySelector('.small').textContent : 'not listed', poster: rj.status, video: rv.status }; });
  await p.click('.guide-card [data-act="guide-play"][data-id="mygame"]'); await w(800);
  const mgp = await p.evaluate(async () => { const v = document.querySelector('#guide-modal video'); if (!v) return false;
    if (!v.canPlayType('video/mp4; codecs="avc1.4d401f"')) return /my-game\.mp4$/.test(v.getAttribute('src'));
    v.muted = true; try { await v.play(); } catch {} await new Promise(r => setTimeout(r, 1200)); return v.currentTime > 0; });
  log(`my game guide: poster ${mg.poster} | video ${mg.video} | listed "${mg.listed}" | plays ${mgp}`);
  await p.click('#guide-modal [data-act="guide-close"]'); await w(300);
  await p.click('.guide-card [data-act="guide-play"][data-id="shooting"]'); await w(800);
  const modal = await p.evaluate(async () => { const v = document.querySelector('#guide-modal video'); if (!v) return null;
    const can = !!v.canPlayType('video/mp4; codecs="avc1.4d401f"'); let dur = 'n/a';
    if (can) { await new Promise(r => { if (v.readyState >= 1) r(); else { v.onloadedmetadata = r; setTimeout(r, 8000); } }); dur = Math.round(v.duration) > 60; }
    return { title: document.querySelector('#guide-modal h3').textContent, src: v.getAttribute('src'), controls: v.controls, long: dur }; });
  log(`player: ${modal?.title} | ${modal?.src} | controls ${modal?.controls} | long ${modal?.long}`);
  log('player focus: inside ' + await p.evaluate(() => !!document.activeElement?.closest('#guide-modal')) + ' | page behind inert ' + await p.evaluate(() => document.querySelector('#main').inert && document.querySelector('header.app').inert));
  await p.keyboard.press('Escape'); await w(300); log('escape closes:', await p.evaluate(() => !document.getElementById('guide-modal')));
  log('after the player: focus back ' + await p.evaluate(() => document.activeElement?.matches('[data-act="guide-play"][data-id="shooting"]')) + ' | page inert ' + await p.evaluate(() => document.querySelector('#main').inert));
  await p.click('.guide-card [data-act="guide-play"][data-id="first"]'); await w(500);
  await p.mouse.click(15, 450); await w(300); log('click outside closes:', await p.evaluate(() => !document.getElementById('guide-modal')));
  await p.click('[data-act="org-back"]'); await w(500);
  // quick setup
  await p.click('[data-act="new-t"]'); await w(2500);
  const ids = () => p.evaluate(() => [...document.querySelectorAll('.wiz [data-act="guide-play"]')].map(x => x.dataset.id).join(',') || '-');
  log('wizard step 1:', await ids());
  await p.fill('#wz-name', 'Guides test'); await p.click('[data-act="wiz-next"]'); await w(400); log('step 2 triples:', await ids());
  await p.click('[data-act="wiz-set"][data-k="kind"][data-v="shooting"]'); await w(300); log('step 2 shooting:', await ids());
  await p.click('[data-act="wiz-next"]'); await w(400); log('step 3 shooting:', await ids());
  await p.click('.wiz [data-act="guide-play"]'); await w(500); log('wizard opens:', await p.evaluate(() => document.querySelector('#guide-modal video')?.getAttribute('src')), '| wizard kept:', await p.evaluate(() => !!document.querySelector('.wiz')));
  await p.click('#guide-modal [data-act="guide-close"]'); await w(300);
  // French
  await p.evaluate(() => { location.hash = 'guides'; }); await w(500);
  await p.click('[data-act="lang-menu"]').catch(() => {}); await w(200); await p.click('[data-lang="fr"]').catch(() => {}); await w(600);
  log('french:', await p.evaluate(() => document.querySelector('main h2')?.textContent + ' | ' + document.querySelector('main p.muted')?.textContent + ' | ' + [...document.querySelectorAll('main p.small')].pop()?.textContent));
  await AD.evaluate(() => window.__testSetSite({ streaming: false })); await w(1000); // back to the default
  log('errs', errs); await b.close();
})();
