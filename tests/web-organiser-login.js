// Organiser login: off by default (nothing changes); the admin makes codes and switches it live; then only devices logged in
// with a valid code can create competitions, every device with the same code can run them, others only follow / view examples;
// expired or revoked codes stop working.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const errs = []; const W = process.env.WEB_URL;
  const mk = async (n) => { const c = await b.newContext({ viewport: { width: 1100, height: 900 } }); await c.addInitScript(() => { window.__CARREAU_EMULATOR = true; }); const p = await c.newPage();
    p.on('pageerror', e => errs.push(n + ': ' + e.message)); return p; };
  const w = ms => new Promise(r => setTimeout(r, ms)); const log = (...a) => console.log(...a);
  const newBtn = p => p.$('[data-act="new-t"]').then(Boolean);
  const text = (p, s) => p.evaluate(sel => (document.querySelector(sel)?.innerText || '').replace(/\s+/g, ' ').trim(), s);

  // admin
  const AD = await mk('admin'); await AD.goto(W + '#admin'); await w(2500); await AD.evaluate(() => window.__testGoogle('samuelcblakey@gmail.com')); await w(3000);
  log('admin panel:', (await text(AD, '#adm-org')).slice(0, 60));
  // an example competition, made by the admin
  await AD.goto(W); await w(2000); await AD.click('[data-act="new-t"]'); await w(2500);
  const ex = await AD.evaluate(() => location.hash.slice(1));
  await AD.evaluate(async id => { const S = window.__carreau.S; const t = JSON.parse(JSON.stringify(S.tournaments[id])); t.name = 'Example comp'; t.listed = true; await S.store.setTournament(t); }, ex); await w(800);

  // visitor while login is off: can create as before
  const V = await mk('visitor'); await V.goto(W); await w(3000);
  log('off: visitor new button', await newBtn(V));
  // the login page exists but isn't live
  await V.goto(W + '#login'); await w(1200); log('off: login page:', (await text(V, 'main')).slice(0, 90));

  // admin makes codes: one valid, one already expired
  await AD.goto(W + '#admin'); await w(2500);
  await AD.fill('#org-label', 'Bristol PC'); await AD.click('[data-act="org-make"]'); await w(1500);
  const code = await AD.evaluate(() => document.querySelector('#adm-org .notice b span').textContent.trim());
  log('code made:', /^[A-Z0-9]{8}$/.test(code), '| link:', (await AD.inputValue('#org-link')).endsWith('#login.' + code));
  await AD.evaluate(() => window.__testDoc('orgcodes/OLDCODE1', { label: 'Old', createdAt: new Date(Date.now() - 5 * 864e5), expiresAt: new Date(Date.now() - 2 * 864e5), revoked: false })); await w(800);
  log('codes listed:', (await text(AD, '#adm-org')).includes('Bristol PC') && /expired/i.test(await text(AD, '#adm-org')));
  // go live
  await AD.click('[data-act="organiser-login"]'); await w(2000); log('live pill:', await text(AD, '#adm-org .pill'));

  // visitor once live: no create, examples still there, can't write
  await V.goto(W); await w(3000);
  log('live: visitor new button', await newBtn(V), '| header login button', !!(await V.$('[data-act="org-page"]')), '| sees example', await V.evaluate(id => !!window.__carreau.S.tournaments[id], ex));
  log('live: visitor create via store:', await V.evaluate(async () => { const S = window.__carreau.S; const id = 'tz' + Date.now(); try { await S.store.setTournament({ id, name: 'x', ownerUid: window.__testUid(), archived: false, listed: false, _new: true }); return 'WROTE'; } catch (e) { return 'blocked ' + e.code; } }));

  // organiser: wrong code, expired code, then the real one via the link
  const O = await mk('organiser'); await O.goto(W + '#login'); await w(3000);
  await O.fill('#org-code', 'NOPE1234'); await O.click('[data-act="org-login"]'); await w(1500); log('wrong code:', await text(O, 'main .notice'));
  await O.fill('#org-code', 'OLDCODE1'); await O.click('[data-act="org-login"]'); await w(1500); log('expired code:', (await text(O, 'main .notice')).slice(0, 40));
  await O.goto(W + '#login.' + code); await w(3000);
  log('logged in:', (await text(O, 'main .panel')).slice(0, 60), '| org', JSON.stringify(await O.evaluate(() => window.__testOrg())));
  await O.click('[data-act="org-new"]'); await w(2500);
  const tid = await O.evaluate(() => location.hash.slice(1));
  // orgcode-private: the competition carries the code's id (orgId), never the code
  const codeId = (await AD.evaluate(c => window.__testRaw.get('orgcodes/' + c), code))?.id || '';
  log('code id made by the admin:', /^o[a-z0-9]{12}$/.test(codeId));
  log('organiser created:', await O.evaluate(id => window.__carreau.S.tournaments[id]?.orgId, tid) === codeId, '| on registration', await O.evaluate(() => !!document.querySelector('[data-tab="entries"][aria-current="true"]')));
  await O.evaluate(async id => { const S = window.__carreau.S; const t = JSON.parse(JSON.stringify(S.tournaments[id])); t.name = 'Spring Triples'; await S.store.setTournament(t); }, tid); await w(800);
  const pub = await V.evaluate(id => window.__testRaw.get('tournaments/' + id), tid);
  log('public doc: orgCode absent', !!pub && !('orgCode' in pub), '| orgId is the code\'s id', pub?.orgId === codeId, '| orgId isn\'t the code', pub?.orgId !== code);
  // what a stranger reads can't be used to log in, and the old field or someone else's id can't be put on a new competition
  log('log in with the id:', await V.evaluate(async id => { try { await window.__testRaw.set('organisers/' + window.__testUid(), { code: id, at: Date.now() }); return 'WROTE'; } catch (e) { return 'blocked ' + e.code; } }, pub?.orgId || 'none'));
  const tryNew = (p, extra) => p.evaluate(async extra => { const S = window.__carreau.S; const id = 'tz' + Math.random().toString(36).slice(2, 10);
    try { await window.__testRaw.set('tournaments/' + id, Object.assign({ id, name: 'x', ownerUid: window.__testUid(), archived: false, listed: false, featured: false }, extra)); return 'WROTE'; } catch (e) { return 'blocked ' + e.code; } }, extra);
  log('create with the raw code:', await tryNew(O, { orgCode: code, orgId: codeId }));
  log('create with another code\'s id:', await tryNew(O, { orgId: 'oaaaaaaaaaaaa' }));
  // Hall of Fame: the organiser's entry carries the id too (hofWho), and a raw code is refused
  const hof = extra => O.evaluate(async ({ id, extra }) => { try { await window.__testRaw.set('hallOfFame/' + id, Object.assign({ tid: id, name: 'Spring Triples', level: 'open', country: 'GB-ENG',
    parts: [{ id: 'ko-A', name: 'Main knockout', winner: { name: 'A', players: [] }, runnerUp: { name: 'B', players: [] } }], hidden: false, byUid: window.__testUid(), byCode: '', byOrg: '', publishedAt: Date.now(), updatedAt: Date.now() }, extra)); return 'WROTE'; } catch (e) { return 'blocked ' + e.code; } }, { id: tid, extra });
  const who = await O.evaluate(() => window.__carreau.S.hofWho());
  log('hall of fame byOrg:', who.byOrg === codeId && !('byCode' in who), '| with the raw code', await hof({ byCode: code }), '| with the id', await hof({ byOrg: codeId }));
  await AD.goto(W + '#admin'); await w(2500);
  log('admin count:', /Bristol PC · created .* · 1 competitions/.test(await text(AD, '#adm-org')));

  // the same code on a second device sees and runs it
  const O2 = await mk('organiser 2'); await O2.goto(W + '#login'); await w(3000); await O2.fill('#org-code', code.toLowerCase()); await O2.click('[data-act="org-login"]'); await w(2500);
  log('second device: lists it', (await text(O2, 'main')).includes('Spring Triples'));
  await O2.goto(W + '#' + tid); await w(2500);
  log('second device edit:', await O2.evaluate(async () => { const S = window.__carreau.S; const t = JSON.parse(JSON.stringify(S.tournaments[S.tid])); t.venue = 'Clifton'; try { await S.store.setTournament(t); return 'ok'; } catch (e) { return 'blocked ' + e.code; } }));
  // its Sharing box gives the organiser link too (org-link-second-device): it stayed on "Loading the private codes…"
  await O2.click('[data-tab="setup"]'); await O2.waitForSelector('#share-edit', { timeout: 10000 }).catch(() => {});
  log('second device organiser link:', await O2.evaluate(id => new RegExp('#' + id + '\\.[A-Z0-9]{8}$').test(document.querySelector('#share-edit')?.value || ''), tid));
  log('organiser cannot move it to another code:', await O2.evaluate(async () => { const S = window.__carreau.S; const t = JSON.parse(JSON.stringify(S.tournaments[S.tid])); t.orgId = 'oaaaaaaaaaaaa'; try { await S.store.setTournament(t); return 'WROTE'; } catch (e) { return 'blocked ' + e.code; } }));

  // visitor: can follow it, can't change it
  await V.goto(W + '#' + tid); await w(2500);
  log('visitor tabs:', await V.$$eval('#tabs button', e => e.map(x => x.getAttribute('aria-label')).join('|')));
  log('visitor edit:', await V.evaluate(async () => { const S = window.__carreau.S; const t = JSON.parse(JSON.stringify(S.tournaments[S.tid])); t.name = 'hacked'; try { await S.store.setTournament(t); return 'WROTE'; } catch (e) { return 'blocked ' + e.code; } }));

  // the admin revokes the code: organisers can't change it any more
  await AD.goto(W + '#admin'); await w(2500); await AD.click(`[data-act="org-revoke"][data-code="${code}"]`); await w(1500);
  await O.goto(W + '#' + tid); await w(2500);
  log('after revoke edit:', await O.evaluate(async () => { const S = window.__carreau.S; const t = JSON.parse(JSON.stringify(S.tournaments[S.tid])); t.name = 'after'; try { await S.store.setTournament(t); return 'WROTE'; } catch (e) { return 'blocked ' + e.code; } }), '| new button', await newBtn(O));
  await O.goto(W + '#login'); await w(1500); log('after revoke page:', (await text(O, 'main .panel')).includes('switched off by the admin'));

  // org-code-never-expires: a code made to never expire logs in and creates; an existing code can be switched to it and back
  await AD.fill('#org-label', 'Forever PC'); await AD.selectOption('#org-lasts', 'never');
  await AD.evaluate(() => window.__carreau.render?.()); await AD.click('[data-act="org-make"]'); await w(1500);
  const fc = await AD.evaluate(() => document.querySelector('#adm-org .notice b span').textContent.trim());
  const row = c => AD.evaluate(c => document.querySelector(`#adm-org [data-act="org-revoke"][data-code="${c}"]`).closest('.erow').innerText.replace(/\s+/g, ' '), c);
  log('never code row:', /Forever PC · created .* · never expires · 0 competitions/.test(await row(fc)), '| pill and button', /Never expires.*End in 3 days/i.test(await row(fc)), '| choice back to 3 days', await AD.inputValue('#org-lasts') === 'days');
  const F = await mk('forever'); await F.setViewportSize({ width: 390, height: 844 }); await F.goto(W + '#login.' + fc); await w(3000);
  log('never code login page:', (await text(F, 'main .org-state')).replace(fc, 'CODE'));
  await F.screenshot({ path: 'test-results/org-never-login.png' });
  log('never code creates:', await tryNew(F, { orgId: (await AD.evaluate(c => window.__testRaw.get('orgcodes/' + c), fc)).id }));
  await AD.click(`[data-act="org-extend"][data-code="${fc}"]`); await w(1200);
  log('back to 3 days:', /3 days left/i.test(await row(fc)), '| login page', /It works until .* \(3 days left\)/.test(await text(F, 'main .org-state')));
  await AD.click('[data-act="org-never"][data-code="OLDCODE1"]'); await w(1200);
  log('expired code set to never:', /never expires/.test(await row('OLDCODE1')), '| logs in', await V.evaluate(async () => { try { await window.__testRaw.set('organisers/' + window.__testUid(), { code: 'OLDCODE1', at: Date.now() }); return 'ok'; } catch (e) { return 'blocked ' + e.code; } }));
  await AD.click('[data-act="org-revoke"][data-code="OLDCODE1"]'); await w(1200);
  log('revoked never code creates:', await tryNew(V, {}));
  await (await AD.$('#adm-org')).screenshot({ path: 'test-results/org-never-admin.png' });
  await AD.setViewportSize({ width: 390, height: 844 }); await w(400);
  log('admin phone: sideways scroll', await AD.evaluate(() => document.documentElement.scrollWidth > innerWidth));
  await (await AD.$('#adm-org')).screenshot({ path: 'test-results/org-never-admin-phone.png' }); await AD.setViewportSize({ width: 1100, height: 900 });

  // switch it off again: back to open testing for everyone
  await AD.goto(W + '#admin'); await w(2500); await AD.click('[data-act="organiser-login"]'); await w(2000);
  await V.goto(W); await w(3000); log('off again: visitor new button', await newBtn(V));
  log('stranger stamps someone\'s orgId:', await tryNew(V, { orgId: codeId }));
  log('errs', errs); await b.close();
})();
