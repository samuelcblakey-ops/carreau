// Petanque England calendar (pe-calendar): tools/pe-calendar.js reads a cut-down copy of their page (ranges, two-digit
// years, entities, a row with no date) and refuses a page that doesn't look like their calendar; then the page
// (#petanque-england) with a copy fed in through S.peFetch: finished events hidden, an event on now, grouping, search,
// the credit line and the link to their site, the way in from the Season Calendar (England and all countries only),
// the error state and Try again, French, and the page at 390 px and desktop.
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const { parse } = require('../tools/pe-calendar.js');
(async () => {
  // the reader
  const fx = parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'pe-playing-calendar.html'), 'utf8'));
  const ev = n => fx.events.find(e => e.name.startsWith(n)) || {};
  console.log(`parser: ${fx.events.length} events | skipped ${fx.skipped.length} | first ${fx.events[0].from} ${fx.events[0].name} | range ${ev('International').from}..${ev('International').to} | two-digit ${ev('Euro Cup Finals').from}..${ev('Euro Cup Finals').to} | entities ${ev('Junior').name} / ${ev('FIPJP').name.slice(0, 11)}`);
  const refuse = h => { try { parse(h); return 'accepted'; } catch (e) { return 'refused'; } };
  const few = fs.readFileSync(path.join(__dirname, 'fixtures', 'pe-playing-calendar.html'), 'utf8').replace(/<tbody>[\s\S]*<\/table>/, m => m.split('<tbody>').slice(0, 4).join('<tbody>') + '</table>');
  console.log(`parser broken page: no table ${refuse('<html><p>Coming soon</p></html>')} | 3 rows ${refuse(few)} | headings changed ${refuse('<table><tr><th>When</th><th>What</th></tr></table>')}`);

  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(process.env.APP_URL); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(300);
  const setFeed = () => p.evaluate(() => { const S = window.__carreau.S, day = n => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
    S.pePage = null; S.peFetch = async () => ({ source: 'https://www.petanque-england.uk/playing-calendar', copied: '2026-12-08T06:23:00Z', events: [
      { from: day(-10), to: day(-9), name: 'Old Qualifier Weekend', venue: 'Leicester' },
      { from: day(-1), to: day(1), name: 'National Titles Mixed Triples', venue: 'Penkridge, Staffordshire' },
      { from: day(40), to: day(40), name: 'Champion of Champions Triples', venue: 'Mansfield, Nottinghamshire' },
      { from: day(40), to: day(40), name: 'Champion of Champions Doubles', venue: 'Mansfield, Nottinghamshire' }] }); });
  await setFeed();
  const out = await p.evaluate(async () => { const S = window.__carreau.S, w = ms => new Promise(r => setTimeout(r, ms)), q = s => document.querySelector(s), qa = s => [...document.querySelectorAll(s)]; const L = []; try {
    const rows = () => qa('#pe-results .pe-row'), names = () => rows().map(r => r.querySelector('.cal-name b').textContent);
    location.hash = '#petanque-england'; await w(250);
    const r0 = rows()[0];
    L.push(`pe page: ${q('.pe-page h2').textContent.trim()} | rows ${rows().length} | past hidden ${!names().includes('Old Qualifier Weekend')} | first ${r0.querySelector('.cal-name b').textContent} [${r0.querySelector('.cal-live')?.textContent}] | until ${!!r0.querySelector('.pe-until')?.textContent.startsWith('Until ')} | venue ${r0.querySelector('.pe-venue').textContent}`);
    L.push(`pe groups: ${qa('#pe-results .cal-group-h').length} | first ${q('#pe-results .cal-group-h').textContent}`);
    L.push(`pe copied: ${q('#pe-copied').textContent.trim()}`);
    const site = q('.pe-foot a.pe-site'); L.push(`pe site link: ${site.getAttribute('href')} ${site.target} ${site.rel} | season calendar ${q('.pe-foot a[href="#calendar"]')?.textContent} | back ${q('.pe-page .hof-hero a').getAttribute('href')}`);
    const search = async v => { const i = q('#pe-q'); i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); await w(60); };
    await search('MANSFIELD'); const m = rows().length; const focus = document.activeElement === q('#pe-q') || 'n/a';
    await search('zzz'); const none = q('#pe-results .empty span')?.textContent;
    q('[data-act="pe-clear"]').click(); await w(80);
    L.push(`pe search: mansfield ${m} | zzz ${none} | cleared rows ${rows().length} box "${q('#pe-q').value}"`);
    L.push(`pe 390: width ${document.documentElement.scrollWidth} | buttons under 44 ${qa('.pe-page .btn').filter(x => x.getBoundingClientRect().height < 44).length} | box font ${getComputedStyle(q('#pe-q')).fontSize}`);
    // the way in from the Season Calendar: England (the default here) and all countries, not other countries
    location.hash = '#calendar'; await w(250);
    const link = () => q('#cal-pe a[href="#petanque-england"]'); const eng = !!link(), country = q('#cal-country').value;
    const pick = async v => { const s = q('#cal-country'); s.value = v; s.dispatchEvent(new Event('change', { bubbles: true })); await w(80); };
    await pick('FR'); const fr = !!link(); await pick('all'); const all = !!link();
    L.push(`season calendar link: ${country} ${eng} | FR ${fr} | all ${all} | text ${link()?.querySelector('b').textContent}`);
    await pick('GB-ENG'); link().click(); await w(250); L.push(`season calendar link opens: ${location.hash} ${!!q('.pe-page')}`);
    } catch (e) { L.push('ERR ' + e.message); } return L; });
  console.log(out.join('\n'));
  await p.screenshot({ path: 'test-results/pe-calendar-390.png', fullPage: true });
  await p.setViewportSize({ width: 1200, height: 900 }); await p.waitForTimeout(150);
  await p.screenshot({ path: 'test-results/pe-calendar-desktop.png', fullPage: true });
  await p.setViewportSize({ width: 390, height: 844 });
  // French, then the copy can't be read (and Try again), then back to English
  const out2 = await p.evaluate(async () => { const S = window.__carreau.S, w = ms => new Promise(r => setTimeout(r, ms)), q = s => document.querySelector(s); const L = []; try {
    q('[data-act="lang-menu"]').click(); await w(30); q('[data-lang="fr"]').click(); await w(200);
    L.push(`pe french: ${q('.pe-page h2').textContent.trim()} | ${q('.pe-until').textContent.trim().split(' ')[0]} | ${q('.cal-live').textContent} | ${q('#pe-copied .pe-when').textContent.split(' ').slice(0, 3).join(' ')}`);
    q('[data-act="lang-menu"]').click(); await w(30); q('[data-lang="en"]').click(); await w(150);
    const good = S.peFetch; let calls = 0;
    S.pePage = null; S.peFetch = () => { calls++; return Promise.reject(new Error('offline')); };
    location.hash = '#calendar'; await w(150); location.hash = '#petanque-england'; await w(250);
    L.push(`pe error: ${q('#pe-results .empty span')?.textContent} | try again ${!!q('[data-act="pe-retry"]')} | site link ${!!q('#pe-results a.pe-site')}`);
    S.peFetch = good; q('[data-act="pe-retry"]').click(); await w(200);
    L.push(`pe retry: calls ${calls} | rows ${document.querySelectorAll('#pe-results .pe-row').length}`);
    // nothing to come
    S.pePage = null; S.peFetch = async () => ({ copied: '2026-12-08T06:23:00Z', events: [{ from: '2020-05-01', to: '2020-05-02', name: 'Old', venue: 'Bath' }] });
    location.hash = '#calendar'; await w(150); location.hash = '#petanque-england'; await w(250);
    L.push(`pe nothing on: ${q('#pe-results .empty')?.textContent}`);
    // the app on its own (no copy beside it): it says it couldn't be loaded rather than breaking
    S.pePage = null; S.peFetch = null; location.hash = '#calendar'; await w(150); location.hash = '#petanque-england'; await w(400);
    L.push(`pe no copy: ${q('#pe-results .empty span')?.textContent.slice(0, 50)}`);
    } catch (e) { L.push('ERR ' + e.message); } return L; });
  console.log(out2.join('\n'));
  console.log('errs', JSON.stringify(errs));
  await b.close();
})();
