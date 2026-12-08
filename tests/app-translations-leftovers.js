// translations-leftovers: the texts the 8 Dec bug sweep found in English in every language: Setup's score-entry line, two
// EuroCup Registration notes, the event page's "Nations Cup" tab, "Plate" in Portuguese and Thai, and the Organiser login
// page (web-boot.js). Each key must come back translated in all 7 languages, with names and numbers kept.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(process.env.APP_URL); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(300);
  const out = await p.evaluate(async () => {
    const C = window.__carreau, S = C.S, w = ms => new Promise(r => setTimeout(r, ms)), q = s => document.querySelector(s), L = [];
    const lang = async l => { q('[data-act="lang-menu"]').click(); await w(40); q(`[data-lang="${l}"]`).click(); await w(150); };
    const keys = ["Only organisers and scorers enter scores.",
      "Only checked-in clubs go into the draw, so the format and the number of games are worked out from who has actually turned up.",
      "The draw has been made, so new entries and check-ins won't be included. Withdrawn clubs stay in the draw already made.",
      "Nations Cup", "Enter the organiser code you were given. Codes last 3 days.",
      "Just following a competition? You don't need a code: open the link the organiser sent you.",
      "Organiser login isn't switched on yet. For now, anyone can create a competition from the competition menu.",
      "You can create competitions and run them. Log in with the same code on another phone or laptop and you'll see the same competitions there.",
      "Your competitions are kept and everyone can still follow them, but they can't be changed any more. Ask the admin for a new code if you need more time.",
      "Type the code you were given.", "That code isn't valid or has expired. Check it with the SN Pétanque admin.", "You're logged in as an organiser.",
      "Logged out. Your competitions are kept; log in again with the same code to run them.", "You're logged in with code K7RM2QXP.",
      "It works until Tue 8 Dec (2 days left).", "Code K7RM2QXP has been switched off by the admin.", "Code K7RM2QXP expired on Tue 8 Dec.",
      "less than an hour", "Empty", "Checking…"];
    for (const l of ["fr", "es", "it", "de", "nl", "pt", "th"]) {
      await lang(l);
      const left = keys.filter(k => C.tr(k) === k);
      const kept = C.tr("You're logged in with code K7RM2QXP.").includes("K7RM2QXP") && C.tr("Enter the organiser code you were given. Codes last 3 days.").includes("3")
        && C.tr("Code K7RM2QXP expired on Tue 8 Dec.").includes("Tue 8 Dec");
      L.push(`${l}: untranslated ${left.length ? left.join(' / ') : 'none'} | names and numbers kept ${kept}`);
    }
    for (const l of ["pt", "th"]) { await lang(l); L.push(`${l} Plate: ${C.tr("Plate") !== "Plate"}`); }
    // on screen: the EuroCup Registration note, in French (Setup's score-entry line shows on the website only)
    await lang("fr");
    q('[data-act="new-t"]').click(); await w(80);
    const t = JSON.parse(JSON.stringify(C.T())); t.wizard = false; await S.store.setTournament(t); S.tournaments[t.id] = t; await w(40);
    const body = () => q('#main').textContent.replace(/\s+/g, ' ');
    const e = JSON.parse(JSON.stringify(C.T())); e.system = 'eurocup'; e.entry = 'teams'; e.checkin = true; await S.store.setTournament(e); S.tournaments[e.id] = e; await w(40);
    q('[data-tab="entries"]').click(); await w(80);
    L.push('fr eurocup registration: ' + (body().includes("Seuls les clubs pointés entrent dans le tirage") ? 'translated' : body().includes("Only checked-in clubs") ? 'English' : 'not shown'));
    await lang("en");
    return L;
  });
  console.log(out.join('\n')); console.log('errs', errs); await b.close();
})();
