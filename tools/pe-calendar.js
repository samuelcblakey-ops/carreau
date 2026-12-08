#!/usr/bin/env node
// Petanque England's playing calendar as pe-calendar.json, for the "Petanque England calendar" page (#petanque-england).
//
// Their page (https://www.petanque-england.uk/playing-calendar) is one table: Day, Date, Event, Venue. Browsers can't
// read it from snpetanque.com (it sends no CORS headers), so a copy is published with the site instead:
//   - the CI/CD deploy writes dist/pe-calendar.json with this script (or keeps the live copy if their page can't be read)
//   - .github/workflows/pe-calendar.yml runs it twice a day with --compare and starts CI/CD when the events changed
//
// Usage:
//   node tools/pe-calendar.js --out FILE            read their page, write the JSON (nothing is written if it fails)
//   node tools/pe-calendar.js --html FILE --out F   read a saved copy of the page instead (tests)
//   --compare URL                                   also say whether the events differ from the copy at URL; prints
//                                                   "changed" or "unchanged" and sets changed=true|false in $GITHUB_OUTPUT
//
// The file: { source, copied (ISO time), events: [{ from: "YYYY-MM-DD", to: "YYYY-MM-DD", name, venue }] }, in their order.
// Their Day column isn't kept: the page works the weekday out from the date, in the visitor's language.
// Exit 1 (and nothing written) when the page can't be fetched or doesn't look like their calendar any more: fewer than
// 5 events, or more than a fifth of the rows without a date that can be read.
const fs = require("fs");

const SOURCE = "https://www.petanque-england.uk/playing-calendar";
const UA = "SN Petanque calendar copy (+https://snpetanque.com)";

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", hellip: "…", eacute: "é", egrave: "è", agrave: "à" };
const decode = s => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => e[0] === "#"
  ? String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10))
  : ENTITIES[e.toLowerCase()] ?? m);
const text = h => decode(h.replace(/<br\s*\/?>/gi, " ").replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();

// "07/03/2027" or "31/07/27" -> "2027-03-07"; null if it isn't a real date
function ymd(d, m, y) {
  const Y = y.length === 2 ? 2000 + +y : +y, M = +m, D = +d;
  const dt = new Date(Date.UTC(Y, M - 1, D));
  if (dt.getUTCFullYear() !== Y || dt.getUTCMonth() !== M - 1 || dt.getUTCDate() !== D) return null;
  return `${Y}-${String(M).padStart(2, "0")}-${String(D).padStart(2, "0")}`;
}
// "17/04/2027 - 18/04/2027", "31/07/27 - 01/08/27" or one date
function dates(s) {
  const all = [...s.matchAll(/(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})(?!\d)/g)].map(m => ymd(m[1], m[2], m[3]));
  if (!all.length || all.some(x => !x)) return null;
  const from = all[0], to = all[all.length - 1];
  return to < from ? null : { from, to };
}

function parse(html) {
  const t0 = html.search(/<table[\s>]/i), t1 = html.indexOf("</table>", t0);
  if (t0 < 0 || t1 < 0) throw new Error("no table on the page");
  const table = html.slice(t0, t1);
  const head = [...table.matchAll(/<th[\s>][\s\S]*?<\/th>/gi)].map(m => text(m[0]).toLowerCase());
  const col = name => head.indexOf(name);
  const [cDate, cEvent, cVenue] = [col("date"), col("event"), col("venue")];
  if (cDate < 0 || cEvent < 0 || cVenue < 0) throw new Error(`the table's headings have changed: ${head.join(", ") || "none"}`);
  const events = []; let rows = 0, bad = [];
  for (const tr of table.matchAll(/<tr[\s>][\s\S]*?<\/tr>/gi)) {
    const cells = [...tr[0].matchAll(/<td[\s>][\s\S]*?<\/td>/gi)].map(m => text(m[0]));
    if (!cells.length) continue; // the heading row
    rows++;
    const d = dates(cells[cDate] || ""), name = cells[cEvent] || "", venue = cells[cVenue] || "";
    if (!d || !name) { bad.push(cells.join(" | ")); continue; }
    events.push({ from: d.from, to: d.to, name, venue });
  }
  if (events.length < 5) throw new Error(`only ${events.length} events found (${rows} rows)`);
  if (bad.length > rows / 5) throw new Error(`${bad.length} of ${rows} rows couldn't be read, e.g. ${bad[0]}`);
  return { events, skipped: bad };
}

async function get(url, tries = 2) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(url, { headers: { "user-agent": UA, accept: "text/html,application/json" }, signal: AbortSignal.timeout(30000) });
      return r;
    } catch (e) { if (i >= tries) throw e; await new Promise(res => setTimeout(res, 5000)); }
  }
}

async function main(argv) {
  const arg = k => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };
  const out = arg("--out"), saved = arg("--html"), compare = arg("--compare");
  let html;
  if (saved) html = fs.readFileSync(saved, "utf8");
  else {
    const r = await get(SOURCE);
    if (!r.ok) throw new Error(`${SOURCE} answered ${r.status}`);
    html = await r.text();
  }
  const { events, skipped } = parse(html);
  const data = { source: SOURCE, copied: new Date().toISOString(), events };
  console.log(`${events.length} events, ${events[0].from} to ${events.reduce((a, e) => e.to > a ? e.to : a, "")}`);
  skipped.forEach(s => console.log(`skipped (no date or name): ${s}`));
  if (out) { fs.writeFileSync(out + ".tmp", JSON.stringify(data, null, 1) + "\n"); fs.renameSync(out + ".tmp", out); console.log(`wrote ${out}`); }
  if (compare) {
    let live = null;
    try { const r = await get(compare); if (r.ok) live = await r.json(); else console.log(`${compare} answered ${r.status}`); }
    catch (e) { console.log(`${compare} couldn't be read: ${e.message}`); }
    const changed = !live || JSON.stringify(live.events) !== JSON.stringify(events);
    console.log(changed ? "changed" : "unchanged");
    if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `changed=${changed}\n`);
  }
  return data;
}

module.exports = { parse, dates, SOURCE };
if (require.main === module) main(process.argv.slice(2)).catch(e => { console.error(`Petanque England's calendar wasn't copied: ${e.message}`); process.exit(1); });
