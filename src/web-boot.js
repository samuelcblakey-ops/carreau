/* ---------------- web build: Firebase storage, no-login access with share codes ---------------- */
// Beta access model: every device signs in anonymously (no account, nothing to type).
// The device that creates a competition owns it. Owners hand out two private codes:
//   organiser code -> full control, scorer code -> scores and pistes only.
// Helpers open a link containing the code (or type it in) and their device is remembered as a member.
const ADMIN_EMAILS = ["samuelcblakey@gmail.com"]; // site admins (enforced in firestore.rules too)
const isAdmin = () => !!(AUTH.user && !AUTH.user.isAnonymous && ADMIN_EMAILS.includes((AUTH.user.email || "").toLowerCase()));
const SITE = { openTesting: true, teamScoring: false, teamComps: {}, streaming: false, calendarEntry: false, organiserLogin: false, cleanupAuto: false, cleanupLast: null, loaded: false }; // calendarEntry: false | "admin" | true (Season Calendar online entry, off by default) // streaming: false | "admin" | true // teamScoring: false | "admin" | true // site settings (config/site); open testing is the beta default
// Firebase arrives with FB_LIBS (practice-fast-start: loaded with import(), so My game can draw before it's in)
let CONFIGURED = false;
const FB_READY = FB_LIBS.then(() => { CONFIGURED = !!(firebaseConfig && firebaseConfig.apiKey && !String(firebaseConfig.apiKey).startsWith("PASTE")); });
const AUTH = { user: null, ready: false };
// organiser login (site switch, off by default): this device's code and what it unlocks; the admin's list of codes
const ORG = { code: null, info: null, busy: false, err: "" };  // info: { label, expiresAt (ms), revoked, id }
const ORG_DAYS = 3;
// a code that never expires ends in 2999 (org-code-never-expires): the rules and pages already open only ever compare dates
const ORG_NEVER = Date.UTC(2999, 0, 1), neverEnds = ms => ms >= ORG_NEVER;
// how a newcomer gets a code (login-need-a-code): Sam takes organisers' questions on WhatsApp (the number on the Season Calendar
// guide's end card). wa: the wa.me number, show: as printed
const ORG_HELP = { wa: "447411007845", show: "+44 7411 007845" };
let unsubOrg = null, unsubOrgCode = null, unsubOrgCodes = null; const ORGCODES = { list: null, label: "", made: null, never: false }; // never: the "How long it lasts" choice for the next code
const orgActive = () => !!(ORG.code && ORG.info && !ORG.info.revoked && ORG.info.expiresAt > Date.now());
// the logged-in code's id (orgcodes/{code}.id): public documents carry this, never the code itself (orgcode-private)
const orgId = () => orgActive() ? ORG.info.id || "" : "";
const byMyOrg = x => !!(x && x.orgId && x.orgId === orgId());
const loginMode = () => SITE.organiserLogin === true;
const ROLE = {};   // tid -> "edit" | "score" | "team" | "live" (membership of this device)
const LIVECODE = {}; // tid -> stream code (lets a helper's phone run the live desk; only readable by organisers)
let unsubLiveCode = null;
const SROLE = {}, SCODES = {}; // standalone streams: sid -> role of this device ('live'), sid -> desk code (owner only)
let unsubSRole = null, unsubSCode = null;
const CODES = {};  // tid -> { edit, score } (only readable by organisers)
const TEAM = {};   // tid -> team id this device scores for (team links)
const TEAMCODES = {}; // tid -> { teamId: code } (only readable by organisers)
let unsubTeamCodes = null;
let FB = null, unsubRole = null, unsubCodes = null;
const JOINED_KEY = "carreau-joined";
const joined = () => { try { return JSON.parse(lsGet(JOINED_KEY) || "[]"); } catch { return []; } };
const forget = tid => lsSet(JOINED_KEY, JSON.stringify(joined().filter(x => x !== tid)));
S.forgetComp = forget;
const remember = tid => { const j = joined(); if (!j.includes(tid)) { j.push(tid); lsSet(JOINED_KEY, JSON.stringify(j.slice(-50))); } };
// Season Calendar events this device joined with an organiser link (calendar/{cid}/members/{uid}), like joined() for competitions
const CAL_JOINED_KEY = "carreau-cal-joined";
const calJoined = () => { try { return JSON.parse(lsGet(CAL_JOINED_KEY) || "[]"); } catch { return []; } };
const calRemember = cid => { const j = calJoined(); if (!j.includes(cid)) { j.push(cid); lsSet(CAL_JOINED_KEY, JSON.stringify(j.slice(-50))); } };
const calForget = cid => lsSet(CAL_JOINED_KEY, JSON.stringify(calJoined().filter(x => x !== cid)));
const ALPHA = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const newCode = () => { const a = new Uint32Array(8); crypto.getRandomValues(a); return [...a].map(x => ALPHA[x % ALPHA.length]).join(""); };
// an organiser code's public id: "o" + 12 random lower-case letters and digits (not a code: it can't be used to log in)
const newOrgId = () => { const a = new Uint32Array(12); crypto.getRandomValues(a); return "o" + [...a].map(x => "abcdefghijkmnpqrstuvwxyz23456789"[x % 32]).join(""); };

// writes: count what's waiting for the server (for the connection light); when offline, don't make the
// screen wait for the server to answer: the change is already in the local cache and syncs when back online
// the count is also kept on the device, so a reload while still offline shows what's still waiting from before
// (carried: writes from before the reload; cleared once Firestore says its queue has reached the server, see boot)
const NET_KEY = "carreau-waiting";
const NET = { pending: 0, carried: Math.max(0, parseInt(lsGet(NET_KEY), 10) || 0) };
// changes waiting to be merged are kept and counted by the page itself (S.mergesWaiting), across a reload too
const waiting = () => NET.pending + NET.carried + S.mergesWaiting();
const netChanged = () => { lsSet(NET_KEY, String(NET.pending + NET.carried)); try { renderNet(); } catch {} };
S.onMerges = netChanged;
// Signal but no internet (weak-signal-saves): the phone says it's online but nothing gets through. A save on competition
// day with no answer after 4 s sets S.weak, and saves stop making the screen wait, as when offline; the next answer from
// the server clears it.
const NO_ANSWER_MS = 4000;
const setWeak = on => { if (S.weak !== on) { S.weak = on; netChanged(); } };
const noAnswer = () => Object.assign(new Error("No answer from the server."), { code: "unavailable" });
// onFail: a write's own handler for a refusal that arrives after an offline phone reconnects (a draw already made elsewhere)
const track = (p, onFail) => {
  NET.pending++; netChanged();
  const done = () => { NET.pending = Math.max(0, NET.pending - 1); netChanged(); }; p.then(done, done);
  if (navigator.onLine === false) { p.catch(e => { console.error(e); if (onFail) onFail(e); else toast("A change made offline couldn't be saved."); }); return Promise.resolve(); }
  return p;
};
// competition-day saves (games, pistes, draws, the competition): as track, and with no answer after 4 s the screen carries
// on as if offline: the change is in the local cache and syncs later, and a late refusal goes to onFail. Not for things a
// person needs to know have arrived (a Season Calendar entry, publishing): those use track.
const trackDay = (p, onFail) => {
  const q = track(p, onFail); if (navigator.onLine === false) return q;
  p.then(() => setWeak(false), () => {});
  return new Promise((res, rej) => {
    let late = false; const tm = setTimeout(() => { late = true; setWeak(true); res(); }, S.weak ? 0 : NO_ANSWER_MS);
    q.then(v => { clearTimeout(tm); res(v); }, e => { clearTimeout(tm); if (!late) return rej(e);
      console.error(e); if (onFail) onFail(e); else toast("A change made offline couldn't be saved."); });
  });
};
// a transaction can't wait in the local cache. With no answer in time it's given up (before it writes, if it hasn't yet) and
// rejects "unavailable", so the caller takes its offline path or tries again. fn(tx, still): call still() before writing.
const trackTx = (fn, { giveUp = NO_ANSWER_MS } = {}) => {
  let off = false; const still = () => { if (off) throw noAnswer(); };
  const p = runTransaction(FB.db, tx => { still(); return fn(tx, still); });
  p.then(() => setWeak(false), () => {});
  return new Promise((res, rej) => {
    const weak = setTimeout(() => setWeak(true), NO_ANSWER_MS), tm = setTimeout(() => { off = true; rej(noAnswer()); }, giveUp);
    const end = () => { clearTimeout(weak); clearTimeout(tm); }; p.then(v => { end(); res(v); }, e => { end(); rej(e); });
  });
};
// a draw's claims (race-draw-once): tournaments/{tid}/drawn/{draw id} = { by, at }, written in the same batch as the draw's
// games. The rules refuse a second claim on the same draw, so the second phone's whole batch is refused.
const drawnRef = (tid, id) => doc(FB.db, "tournaments", tid, "drawn", String(id));
// which of these draws another phone has claimed on the server (none: null)
async function claimedElsewhere(tid, draws) {
  const me = AUTH.user?.uid || "";
  for (const d of draws) { try { const c = await getDocFromServer(drawnRef(tid, d.id)); if (c.exists() && c.data().by !== me) return d; } catch {} }
  return null;
}
// a refused draw: tell the organiser, and the server's round comes back through the snapshot (the phone stays an organiser)
const drawRefusedToast = d => toast(`${d.label} was already drawn on another phone.`);
S.connState = () => !FB ? null : navigator.onLine === false ? { k: "off", label: waiting() ? `Offline · ${waiting()} waiting to sync` : "Offline" } : S.weak && waiting() ? { k: "off", label: `Weak signal · ${waiting()} waiting to sync` } : waiting() ? { k: "sync", label: "Saving…" } : { k: "live", label: "Live" };
addEventListener("online", netChanged); addEventListener("offline", netChanged);
function fbStore() {
  const { db } = FB;
  let unsubs = [];
  return {
    mode: "firebase",
    watchTournaments(cb, onErr) {
      unsubs.forEach(u => u()); unsubs = [];
      const parts = {}; const expected = new Set();
      S.fullList = false;
      // remote: the change came from another device (nothing of this device's own waiting to save), so the page can batch it
      const emit = (remote = false) => {
        if ([...expected].some(k => !(k in parts))) return; // wait until every source has answered once
        S.fullList = isAdmin() && expected.has("all"); // the admin's list is every competition (clean-up waits for it)
        const m = {}; Object.values(parts).forEach(list => list.forEach(t => m[t.id] = t)); cb(Object.values(m), { remote });
      };
      const subQ = (key, q) => { expected.add(key); unsubs.push(onSnapshot(q, s => { parts[key] = s.docs.map(d => d.data()); emit(!s.metadata.hasPendingWrites); }, e => { console.error(e); parts[key] = []; emit(); onErr?.(e); })); };
      const subD = (key, tid) => { expected.add(key); unsubs.push(onSnapshot(doc(db, "tournaments", tid), d => { parts[key] = d.exists() ? [d.data()] : []; emit(!d.metadata.hasPendingWrites); }, () => { parts[key] = []; emit(); })); };
      const tc = collection(db, "tournaments");
      // archived competitions are only visible to the admin (enforced in firestore.rules)
      // an event page (event-page) needs only its own competitions, the admin's too
      if (S.event) new Set(S.event.tabs.map(x => x.tid)).forEach(tid => subD("t:" + tid, tid));
      else if (isAdmin()) subQ("all", query(tc, limit(300)));
      else {
        subQ("listed", query(tc, where("listed", "==", true), where("archived", "==", false), limit(100)));
        // featured: an organiser chose to show it on the front page; it stays an ordinary competition (not an example)
        subQ("featured", query(tc, where("featured", "==", true), where("archived", "==", false), limit(100)));
        if (AUTH.user) subQ("mine", query(tc, where("ownerUid", "==", AUTH.user.uid), where("archived", "==", false), limit(200)));
        if (orgId()) subQ("org", query(tc, where("orgId", "==", orgId()), where("archived", "==", false), limit(200)));
      }
      if (!S.event) new Set([...joined(), S.tid].filter(Boolean)).forEach(tid => subD("t:" + tid, tid));
      return () => { unsubs.forEach(u => u()); unsubs = []; };
    },
    watchMatches(tid, cb, onErr) { return onSnapshot(collection(db, "tournaments", tid, "matches"), s => cb(s.docs.map(matchData), { remote: !s.metadata.hasPendingWrites }), onErr); },
    async setTournament(t) {
      const isNew = !!t._new; const body = clone(t); delete body._new; body.updated = Date.now();
      await track(setDoc(doc(db, "tournaments", t.id), body));
      if (isNew) { // first save of a new competition: create its private codes
        delete t._new; if (S.tournaments[t.id]) delete S.tournaments[t.id]._new;
        const codes = { edit: newCode(), score: newCode() };
        await track(setDoc(doc(db, "tournaments", t.id, "private", "codes"), codes)); CODES[t.id] = codes; render();
      }
    },
    // only the fields a change touched (race-comp-fields): another organiser's change to other fields stays
    updateTournament(tid, patch) { return trackDay(updateDoc(doc(db, "tournaments", tid), fieldPatch(patch))); },
    // a change merged onto the server's latest copy (race-comp-merge): fn(server copy) gives the fields to write. A transaction,
    // so two organisers changing the same list at once both keep their change (Firestore runs it again if the copy moved on).
    // Online only: transactions need the server (the page keeps the change on the phone and tries again). Sending a change
    // twice is harmless: the merge gives the same result. The page counts these itself (S.mergesWaiting), so no track.
    mergeTournament(tid, fn) { const ref = doc(db, "tournaments", tid);
      return trackTx(async (tx, still) => { const d = await tx.get(ref); still();
        if (!d.exists()) throw Object.assign(new Error("This competition is gone."), { code: "not-found" });
        const patch = fn(d.data()); tx.update(ref, fieldPatch(patch)); return patch; }, { giveUp: 20000 }); },
    async deleteTournament(tid) {
      if (!isAdmin()) throw Object.assign(new Error("Only the admin can delete competitions."), { code: "permission-denied" }); // never half-delete
      // games go in batches (up to 450 per request) rather than one request per game
      const refs = (await getDocs(collection(db, "tournaments", tid, "matches"))).docs.map(d => d.ref);
      try { (await getDocs(collection(db, "tournaments", tid, "drawn"))).docs.forEach(d => refs.push(d.ref)); } catch {} // draw claims (race-draw-once)
      try { (await getDocs(collection(db, "tournaments", tid, "pistes"))).docs.forEach(d => refs.push(d.ref)); } catch {} // pistes (race-pistes)
      for (let i = 0; i < refs.length; i += 450) { const b = writeBatch(db); refs.slice(i, i + 450).forEach(r => b.delete(r)); await b.commit(); }
      // the extras may be refused by their own rules (e.g. live scores while streaming is off): best effort, side by side
      const extra = [doc(db, "tournaments", tid, "brand", "logo"), doc(db, "tournaments", tid, "private", "codes"), doc(db, "tournaments", tid, "private", "livecode"),
        doc(db, "tournaments", tid, "private", "teamcodes"), doc(db, "tournaments", tid, "private", "payments")];
      try { (await getDocs(collection(db, "tournaments", tid, "live"))).docs.forEach(d => extra.push(d.ref)); } catch {}
      await Promise.allSettled(extra.map(r => deleteDoc(r)));
      // Pick the Winner (pick-game-admin-delete): players, their private keys (one per player), picks and device links
      try {
        const pk = []; const pickers = (await getDocs(collection(db, "tournaments", tid, "pickers"))).docs;
        pickers.forEach(d => pk.push(d.ref, doc(db, "tournaments", tid, "pickkeys", d.id)));
        for (const sub of ["picks", "pickdev"]) (await getDocs(collection(db, "tournaments", tid, sub))).docs.forEach(d => pk.push(d.ref));
        for (let i = 0; i < pk.length; i += 450) { const b = writeBatch(db); pk.slice(i, i + 450).forEach(r => b.delete(r)); await b.commit(); }
      } catch (e) { console.warn("pick game data", e?.code || e); }
      try { await updateDoc(doc(db, "hallOfFame", tid), { gone: true }); } catch {} // a Hall of Fame entry stays, without its link
      try { await updateDoc(doc(db, "calendar", tid), { gone: true }); } catch {} // and a Season Calendar listing
      await deleteDoc(doc(db, "tournaments", tid)); // last, so a failure part-way never leaves games without their competition
      await dropCompNote(tid); // the admin's private note on it (admin-notes)
    },
    // payments (payments-registration): tournaments/{tid}/private/payments, { paid: { <team or player id>: { at, by } } }, for the
    // competition's organisers only (firestore.rules). A merge of the one field, so two organisers ticking different teams both keep theirs.
    uid() { return AUTH.user?.uid || ""; },
    watchPayments(tid, cb, onErr) { return onSnapshot(doc(db, "tournaments", tid, "private", "payments"), d => cb(d.exists() ? (d.data().paid || {}) : {}), onErr); },
    setPayment(tid, id, rec) { return track(setDoc(doc(db, "tournaments", tid, "private", "payments"), { paid: { [id]: rec ? clone(rec) : deleteField() } }, { merge: true })); },
    watchLive(tid, mid, cb, onErr) { return onSnapshot(doc(db, "tournaments", tid, "live", mid), d => cb(d.exists() ? d.data() : null), onErr); },
    // club logo: its own small document so the competition document stays light
    watchBrand(tid, cb, onErr) { return onSnapshot(doc(db, "tournaments", tid, "brand", "logo"), d => cb(d.exists() ? d.data() : null), onErr); },
    setBrand(tid, b) { const ref = doc(db, "tournaments", tid, "brand", "logo"); return track(b ? setDoc(ref, b) : deleteDoc(ref)); },
    // Hall of Fame: one snapshot per published competition, kept apart so it outlives archiving or deleting it
    watchHof(tid, cb, onErr) { return onSnapshot(doc(db, "hallOfFame", tid), d => cb(d.exists() ? d.data() : null), onErr); },
    setHof(tid, e) { return track(setDoc(doc(db, "hallOfFame", tid), clone(e))); },
    deleteHof(tid) { return track(deleteDoc(doc(db, "hallOfFame", tid))); },
    updateHof(tid, patch) { return track(updateDoc(doc(db, "hallOfFame", tid), clone(patch))); },
    // one entry, from the server (this device's cached copy may be older than an admin's change); offline, the cached copy
    getHof(tid) {
      return getDocFromServer(doc(db, "hallOfFame", tid)).then(d => d.exists() ? d.data() : null, e => {
        if (e?.code !== "unavailable") throw e;
        return new Promise((res, rej) => { let u = null; u = onSnapshot(doc(db, "hallOfFame", tid), d => { setTimeout(() => u && u()); res(d.exists() ? d.data() : null); }, rej); });
      });
    },
    // the Hall of Fame page: shown entries only (the rules refuse anything else), for one country or all. Equality filters only,
    // so no composite index is needed; the page sorts them. Past a few hundred entries, add an index and order by date instead.
    listHof({ country, level } = {}) {
      const c = [where("hidden", "==", false)]; if (country) c.push(where("country", "==", country)); if (level) c.push(where("level", "==", level));
      return getDocs(query(collection(db, "hallOfFame"), ...c, limit(300))).then(s => s.docs.map(d => d.data()));
    },
    // Season Calendar: one listing per competition (calendar/{competition id}), kept apart from the competition, like the Hall of Fame
    watchCal(cid, cb, onErr) { return onSnapshot(doc(db, "calendar", cid), d => cb(d.exists() ? d.data() : null), onErr); },
    setCal(cid, L) { return track(setDoc(doc(db, "calendar", cid), clone(L))); },
    deleteCal(cid) { return track(deleteDoc(doc(db, "calendar", cid))); },
    updateCal(cid, patch) { return track(updateDoc(doc(db, "calendar", cid), clone(patch))); },
    getCal(cid) {
      return getDocFromServer(doc(db, "calendar", cid)).then(d => d.exists() ? d.data() : null, e => {
        if (e?.code !== "unavailable") throw e;
        return new Promise((res, rej) => { let u = null; u = onSnapshot(doc(db, "calendar", cid), d => { setTimeout(() => u && u()); res(d.exists() ? d.data() : null); }, rej); });
      });
    },
    // one competition, read once (the Season Calendar's listing checks whether it has a draw yet)
    getTournament(tid) { return getDocFromServer(doc(db, "tournaments", tid)).then(d => d.exists() ? d.data() : null); },
    // shown listings only (the rules refuse anything else), for one country or all; equality filters only, so no index is needed
    listCal({ country } = {}) {
      const c = [where("hidden", "==", false)]; if (country) c.push(where("country", "==", country));
      return getDocs(query(collection(db, "calendar"), ...c, limit(300))).then(s => s.docs.map(d => d.data()));
    },
    // events run elsewhere (calendar-own-events): the listing, then its private organiser code (the organiser link carries it)
    async addCalEvent(cid, L) {
      await track(setDoc(doc(db, "calendar", cid), clone(L)));
      const code = newCode(); try { await track(setDoc(doc(db, "calendar", cid, "private", "code"), { code })); return code; } catch (e) { console.warn("organiser code", e); return null; }
    },
    // the organiser code, for the event's organisers (made now if the first save didn't get that far)
    async calCode(cid) {
      const ref = doc(db, "calendar", cid, "private", "code"); const d = await getDocFromServer(ref);
      if (d.exists() && d.data().code) return d.data().code;
      const code = newCode(); await track(setDoc(ref, { code })); return code;
    },
    // a device that opened the organiser link joins as one of the event's organisers (the rules check the code)
    async joinCal(cid, code) { await setDoc(doc(db, "calendar", cid, "members", AUTH.user.uid), { role: "edit", code, joinedAt: Date.now() }); calRemember(cid); },
    // the events this device added, hidden ones included ("Your listings")
    listMyCal() { return AUTH.user ? getDocs(query(collection(db, "calendar"), where("ownerUid", "==", AUTH.user.uid), limit(100))).then(s => s.docs.map(d => d.data())) : Promise.resolve([]); },
    async deleteCalEvent(cid) { try { await deleteDoc(doc(db, "calendar", cid, "private", "code")); } catch {} await track(deleteDoc(doc(db, "calendar", cid))); calForget(cid); },
    // online entries (calendar-entry-form): the public entry documents (no names; times are the server's, in ms), and the team
    // names when the listing shows who's entered (the rules refuse them otherwise)
    watchCalEntries(cid, cb, onErr) {
      const ms = v => v && typeof v.toMillis === "function" ? v.toMillis() : typeof v === "number" ? v : 0;
      // with metadata changes, so the server's answer arrives even when it matches this device's cached copy (fromCache: false
      // tells the page the list is the server's, before it decides an entry of this device's was removed)
      return onSnapshot(collection(db, "calendar", cid, "entries"), { includeMetadataChanges: true }, s => cb(s.docs.map(d => { const x = d.data({ serverTimestamps: "estimate" });
        return { id: d.id, uid: x.uid || "", status: x.status || "", at: ms(x.at), queuedAt: ms(x.queuedAt) }; }), { fromCache: s.metadata.fromCache }), onErr);
    },
    watchCalTeams(cid, cb, onErr) { return onSnapshot(collection(db, "calendar", cid, "teams"), s => { const m = {}; s.docs.forEach(d => { m[d.id] = d.data(); }); cb(m); }, onErr); },
    // this device's own entry, to edit it: its names and contact
    async getCalEntry(cid, eid) {
      const [tm, c] = await Promise.all([getDocFromServer(doc(db, "calendar", cid, "teams", eid)), getDocFromServer(doc(db, "calendar", cid, "contacts", eid))]);
      return tm.exists() ? { team: tm.data(), contact: c.exists() ? c.data().contact || "" : "" } : null;
    },
    // the three documents in one batch (the rules check each against the others with existsAfter)
    addCalEntry(cid, eid, entry, team, contact) {
      const b = writeBatch(db), now = serverTimestamp();
      b.set(doc(db, "calendar", cid, "entries", eid), Object.assign({ uid: entry.uid, at: now, status: entry.status }, entry.status === "in" ? { queuedAt: now } : {}));
      b.set(doc(db, "calendar", cid, "teams", eid), clone(team)); b.set(doc(db, "calendar", cid, "contacts", eid), { contact });
      return track(b.commit());
    },
    updateCalEntry(cid, eid, team, contact) {
      const b = writeBatch(db); b.set(doc(db, "calendar", cid, "teams", eid), clone(team)); b.set(doc(db, "calendar", cid, "contacts", eid), { contact }); return track(b.commit());
    },
    withdrawCalEntry(cid, eid) { const b = writeBatch(db); ["entries", "teams", "contacts"].forEach(k => b.delete(doc(db, "calendar", cid, k, eid))); return track(b.commit()); },
    // the listing's organisers (calendar-entries-desk): the contacts (the rules refuse anyone else), accepting a pending entry
    // (it joins the queue at the server's time), and every entry of a listing being removed: entries, teams and contacts, in
    // batches of up to 450, before the listing goes (the rules check the listing to know who its organisers are)
    watchCalContacts(cid, cb, onErr) { return onSnapshot(collection(db, "calendar", cid, "contacts"), s => { const m = {}; s.docs.forEach(d => { m[d.id] = d.data().contact || ""; }); cb(m); }, onErr); },
    acceptCalEntry(cid, eid) { return track(updateDoc(doc(db, "calendar", cid, "entries", eid), { status: "in", queuedAt: serverTimestamp() })); },
    // online entries marked as paid (payments-online-entries): calendar/{cid}/payments/{eid}, { at, by, team }; organisers list
    // them all, an entrant reads only their own (the rules refuse anything else)
    watchCalPayments(cid, cb, onErr) { return onSnapshot(collection(db, "calendar", cid, "payments"), s => { const m = {}; s.docs.forEach(d => { m[d.id] = d.data(); }); cb(m); }, onErr); },
    getCalPayment(cid, eid) { return getDocFromServer(doc(db, "calendar", cid, "payments", eid)).then(d => d.exists() ? d.data() : null); },
    setCalPayment(cid, eid, rec) { const ref = doc(db, "calendar", cid, "payments", eid); return track(rec ? setDoc(ref, clone(rec)) : deleteDoc(ref)); },
    async deleteCalEntries(cid) {
      const subs = ["entries", "teams", "contacts", "payments"], ids = new Set();
      for (const k of subs) (await getDocs(collection(db, "calendar", cid, k))).docs.forEach(d => ids.add(d.id));
      const refs = [...ids].flatMap(id => subs.map(k => doc(db, "calendar", cid, k, id)));
      for (let i = 0; i < refs.length; i += 450) { const b = writeBatch(db); refs.slice(i, i + 450).forEach(r => b.delete(r)); await track(b.commit()); }
    },
    // a listing's own flyer (poster-flyer): one document, calendar/{cid}/media/flyer, read once when the full listing opens
    getCalFlyer(cid) { return getDocFromServer(doc(db, "calendar", cid, "media", "flyer")).then(d => d.exists() ? d.data() : null); },
    setCalFlyer(cid, f) { return track(setDoc(doc(db, "calendar", cid, "media", "flyer"), clone(f))); },
    deleteCalFlyer(cid) { return track(deleteDoc(doc(db, "calendar", cid, "media", "flyer"))); },
    // the admin's clean-up (calendar-cleanup): every listing, hidden ones included (the rules let only the admin list them all)
    listAllCal() { return getDocs(collection(db, "calendar")).then(s => s.docs.map(d => Object.assign(d.data(), { cid: d.id }))); },
    // a listing with everything under it: entries, teams, contacts, members, the private code and the flyer in batches of up
    // to 450, then the listing last, so a failure part-way never leaves entries without their listing ("private" and "media"
    // can't be listed: their only documents are "code" and "flyer")
    async purgeCal(cid) {
      const refs = [doc(db, "calendar", cid, "private", "code"), doc(db, "calendar", cid, "media", "flyer")];
      for (const k of ["entries", "teams", "contacts", "members", "payments"]) (await getDocs(collection(db, "calendar", cid, k))).docs.forEach(d => refs.push(d.ref));
      for (let i = 0; i < refs.length; i += 450) { const b = writeBatch(db); refs.slice(i, i + 450).forEach(r => b.delete(r)); await track(b.commit()); }
      await track(deleteDoc(doc(db, "calendar", cid)));
    },
    // standalone streams: this device's own (admin: all)
    watchStreams(cb, onErr) { const sc = collection(db, "streams"); return onSnapshot(isAdmin() ? query(sc, limit(300)) : query(sc, where("ownerUid", "==", AUTH.user?.uid || "-"), limit(100)), s => cb(s.docs.map(d => d.data())), onErr); },
    watchStream(sid, cb, onErr) { return onSnapshot(doc(db, "streams", sid), d => cb(d.exists() ? d.data() : null), onErr); },
    async setStream(st) { const isNew = !!st._new; const body = clone(st); delete body._new; await track(setDoc(doc(db, "streams", st.id), body));
      if (isNew) { delete st._new; const code = newCode(); await track(setDoc(doc(db, "streams", st.id, "private", "code"), { code })); SCODES[st.id] = code; render(); } },
    // the same for a standalone stream's desk: only live and updated change (all a desk-link phone may change)
    changeStream(sid, fn) { const ref = doc(db, "streams", sid);
      return track(trackTx(async (tx, still) => { const d = await tx.get(ref); still(); if (!d.exists()) throw Object.assign(new Error("This stream is gone."), { code: "not-found" });
        const prev = d.data().live || null; const L = fn(prev); if (!L) return { L: prev, wrote: false };
        const updated = Date.now(); tx.update(ref, { live: clone(L), updated }); return { L, wrote: true, updated }; })); },
    async deleteStream(sid) { try { await deleteDoc(doc(db, "streams", sid, "private", "code")); } catch {} await deleteDoc(doc(db, "streams", sid)); },
    setLive(tid, mid, L) { return trackDay(setDoc(doc(db, "tournaments", tid, "live", mid), clone(L))); },
    // a live desk tap applied to the server's latest live score (fn(prev) gives the new score, or null for no change), so two
    // phones on one desk both count; resolves to { L: the score now saved, wrote }. Online only: transactions need the server.
    changeLive(tid, mid, fn) { const ref = doc(db, "tournaments", tid, "live", mid);
      return track(trackTx(async (tx, still) => { const d = await tx.get(ref); still(); const prev = d.exists() ? d.data() : null; const L = fn(prev);
        if (!L) return { L: prev, wrote: false }; tx.set(ref, clone(L)); return { L, wrote: true }; })); },
    setMatch(tid, m) { return trackDay(setDoc(doc(db, "tournaments", tid, "matches", m.id), clone(m))); },
    // a draw: all its games and the competition in one batch (Firestore allows 500 writes per batch; the competition goes in the last one)
    // patch: the competition's changed fields only (an update), else the whole competition
    // draws: the draws this makes ([{ id, label }]); their claims go first in the first batch, so if another phone already
    // drew one of them, nothing of this draw is saved and it rejects with code "already-drawn" (offline: a toast on reconnect)
    async setMatches(tid, list, t, patch, draws = []) {
      const by = AUTH.user?.uid || "", at = Date.now();
      const ops = draws.map(d => [drawnRef(tid, d.id), { by, at }]);
      ops.push(...list.map(m => [doc(db, "tournaments", tid, "matches", m.id), clone(m)]));
      if (t && patch) ops.push([doc(db, "tournaments", t.id), fieldPatch(patch), true]);
      else if (t) { const body = clone(t); delete body._new; body.updated = Date.now(); ops.push([doc(db, "tournaments", t.id), body]); }
      const refused = async e => { const d = e?.code === "permission-denied" && draws.length ? await claimedElsewhere(tid, draws) : null;
        return d ? Object.assign(new Error(`${d.label} was already drawn on another phone.`), { code: "already-drawn", draw: d }) : e; };
      const offline = e => refused(e).then(r => { if (r.code === "already-drawn") drawRefusedToast(r.draw); else toast("A change made offline couldn't be saved."); });
      for (let i = 0; i < ops.length; i += 500) { const b = writeBatch(db); ops.slice(i, i + 500).forEach(([r, d, upd]) => upd ? b.update(r, d) : b.set(r, d));
        try { await trackDay(b.commit(), i === 0 && draws.length ? offline : undefined); } catch (e) { throw await refused(e); } }
    },
    // before drawing (online): has another phone drawn any of these already? Then don't write at all, so this phone never
    // shows its own round for a moment. A claim left behind by an Undo cut short (the draw isn't on the competition any
    // more, and the claim is over a minute old) is cleared. Offline, or no answer within 3 s: null, and the rules decide.
    async drawTaken(tid, draws) {
      if (navigator.onLine === false || S.weak || !draws.length) return null;
      const check = async () => {
        const d = await claimedElsewhere(tid, draws); if (!d) return null;
        const [c, comp] = await Promise.all([getDocFromServer(drawnRef(tid, d.id)), getDocFromServer(doc(db, "tournaments", tid))]);
        const listed = (comp.exists() && comp.data().draws || []).some(x => x.id === d.id);
        if (!listed && c.exists() && Date.now() - (c.data().at || 0) > 60000) { await deleteDoc(drawnRef(tid, d.id)); return this.drawTaken(tid, draws); }
        return d;
      };
      return Promise.race([check().catch(() => null), new Promise(r => setTimeout(() => r(null), 3000))]);
    },
    // Undo: the draw can be made again
    dropDraws(tid, ids) { return Promise.all(ids.map(id => trackDay(deleteDoc(drawnRef(tid, id))))); },
    // a result (race-scores): a patch with ver (this phone's ver + 1) is sent with verAt = the server's clock, and the rules
    // refuse it unless the server's game is still on the ver this phone saw. A refusal because another phone saved first
    // rejects with code "score-conflict" (offline: S.onScoreConflict once the phone reconnects); anything else as before
    updateMatch(tid, id, patch) {
      const ref = doc(db, "tournaments", tid, "matches", id);
      if (patch.ver == null) return trackDay(updateDoc(ref, clone(patch)));
      const conflict = async e => {
        if (e?.code !== "permission-denied") return e;
        try { const d = await getDocFromServer(ref); if (d.exists() && (d.data().ver || 0) >= patch.ver) return Object.assign(new Error("Another phone saved this game first."), { code: "score-conflict", tid, id, server: matchData(d), mine: clone(patch) }); } catch {}
        return e;
      };
      const offline = e => conflict(e).then(r => { if (r.code === "score-conflict" && S.onScoreConflict) S.onScoreConflict(r); else toast("A change made offline couldn't be saved."); });
      return trackDay(updateDoc(ref, Object.assign(clone(patch), { verAt: serverTimestamp() })), offline).catch(async e => { throw await conflict(e); });
    },
    // pistes (race-pistes): tournaments/{tid}/pistes/{courtId} = { mid, at }, the game that last took the piste. A piste is free
    // when its document is missing, or its game is finished, gone or no longer on it. takePiste gives game mid piste cid only if,
    // on the server, nobody else holds the piste and the game isn't finished or already on a piste (move: it may be on another
    // one). Resolves true when it did. Online only: transactions need the server.
    takePiste(tid, mid, cid, at = Date.now(), { move = false } = {}) {
      const pref = doc(db, "tournaments", tid, "pistes", cid), mref = id => doc(db, "tournaments", tid, "matches", id);
      return track(trackTx(async (tx, still) => {
        const p = await tx.get(pref), g = await tx.get(mref(mid)); if (!g.exists()) return false; const gm = g.data();
        if (gm.done || gm.court === cid || (gm.court && !move)) return false;
        const holder = p.exists() ? p.data().mid : null;
        if (holder && holder !== mid) { const h = await tx.get(mref(holder)); if (h.exists() && !h.data().done && h.data().court === cid) return false; }
        still(); tx.set(pref, { mid, at }); tx.update(mref(mid), { court: cid, courtAt: at, courtHand: false }); return true;
      }));
    },
    // offline: the piste's document as it is, alongside the game's own court (it syncs when the phone is back online)
    setPiste(tid, cid, mid, at) { return trackDay(setDoc(doc(db, "tournaments", tid, "pistes", cid), { mid, at })); },
    // two games on one piste (an offline phone's pistes arriving on top of newer ones): game mid leaves piste from for the
    // first free piste in cands, or goes back to waiting; keep (the game that got the piste first) holds from. Once only:
    // if mid is no longer on from (another phone fixed it), nothing is written. Resolves { moved, to }.
    movePiste(tid, mid, from, keep, cands) {
      const pref = c => doc(db, "tournaments", tid, "pistes", c), mref = id => doc(db, "tournaments", tid, "matches", id);
      return track(trackTx(async (tx, still) => {
        const g = await tx.get(mref(mid)); if (!g.exists()) return { moved: false, to: null }; const gm = g.data();
        if (gm.done || gm.court !== from) return { moved: false, to: gm.done ? null : gm.court || null };
        const k = await tx.get(mref(keep)); let to = null;
        for (const c of cands) {
          if (c === from) continue;
          const p = await tx.get(pref(c)); const h = p.exists() ? p.data().mid : null;
          if (h && h !== mid) { const hg = await tx.get(mref(h)); if (hg.exists() && !hg.data().done && hg.data().court === c) continue; }
          to = c; break;
        }
        still(); const at = Date.now();
        if (k.exists() && !k.data().done && k.data().court === from) tx.set(pref(from), { mid: keep, at: k.data().courtAt || at });
        if (to) { tx.set(pref(to), { mid, at }); tx.update(mref(mid), { court: to, courtAt: at, courtHand: false }); }
        else tx.update(mref(mid), { court: null, courtAt: null });
        return { moved: true, to };
      }));
    },
    // several games' fields in one go (a round's clock): [{ id, patch }], 450 updates per batch
    async updateMatches(tid, list) {
      for (let i = 0; i < list.length; i += 450) { const b = writeBatch(db); list.slice(i, i + 450).forEach(({ id, patch }) => b.update(doc(db, "tournaments", tid, "matches", id), clone(patch))); await trackDay(b.commit()); }
    },
    deleteMatch(tid, id) { return trackDay(deleteDoc(doc(db, "tournaments", tid, "matches", id))); }
  };
}

// a field update for Firestore: a field that's gone is deleted
const fieldPatch = p => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, v === undefined ? deleteField() : clone(v)]));
// matches as the app uses them: a proposal's server timestamp becomes milliseconds (an estimate until the server confirms it)
const matchData = d => { const m = d.data({ serverTimestamps: "estimate" }); const at = m.proposal?.at; if (at && typeof at.toMillis === "function") m.proposal.at = at.toMillis();
  if (m.verAt && typeof m.verAt.toMillis === "function") m.verAt = m.verAt.toMillis(); return m; }; // verAt: when a result was saved (race-scores)
const isOwner = t => !!(AUTH.user && t && t.ownerUid === AUTH.user.uid);
// TEMPORARY, one competition only: Movember in December (Sun 13 Dec 2026) was made before organiser login and its organiser has
// no code, so the device that made it keeps running it until the end of Monday 14 Dec (matches oneOffOwner in firestore.rules).
// Remove both after the event.
const ONE_OFF_OWNER = { t9jw2j7e: Date.UTC(2026, 11, 15) };
const oneOffOwner = t => isOwner(t) && Date.now() < (ONE_OFF_OWNER[t.id] || 0);
S.permFn = t => {
  if (!AUTH.user || !t) return { edit: false, score: false };
  // open testing lets guests run competitions they open, except the examples (listed), which stay view-only.
  // With organiser login on, only a logged-in organiser (for competitions made with their code), the admin, and organiser-link holders can change things.
  const r = isAdmin() ? "edit" : loginMode() ? (byMyOrg(t) || oneOffOwner(t) ? "edit" : ROLE[t.id])
    : isOwner(t) || (SITE.openTesting && !t.listed) ? "edit" : ROLE[t.id];
  return { edit: r === "edit", score: r === "edit" || r === "score" };
};
// this person runs the competition (made it, has its organiser link, or its organiser code): a featured one stays under "Your competitions"
S.isMine = t => !!t && (isOwner(t) || ROLE[t.id] === "edit" || byMyOrg(t));
S.canCreate = () => !!AUTH.user && (!loginMode() || isAdmin() || orgActive());
// Hall of Fame: only the competition's organiser (the device that made it, an organiser link, or an organiser code that
// made it) or the admin can publish its winners, even while open testing lets everyone run it (enforced in firestore.rules)
S.hofCanPublish = t => !!(AUTH.user && t) && (isAdmin() || (!t.archived && !t.listed && (isOwner(t) || ROLE[t.id] === "edit" || byMyOrg(t))));
// Season Calendar: the same people list a competition (enforced in firestore.rules, match /calendar/{cid})
S.calCanPublish = t => S.hofCanPublish(t);
// the Season Calendar page: the admin can hide a listing, or show it again (firestore.rules lets only the admin change hidden)
S.calAdmin = () => isAdmin();
// Hall of Fame: only the admin gives an entry the International level (hof-international-level, enforced in firestore.rules)
S.hofAdmin = () => isAdmin();
// an event run elsewhere: its organisers are the device that added it (organiser login off) or the organiser code it was added
// with (login on), devices that joined with its organiser link, and the admin (enforced in firestore.rules, evOrg)
S.calJoined = calJoined;
S.calCanEdit = e => !!(AUTH.user && e && e.kind === "event") && (isAdmin() || calJoined().includes(e.id)
  || (loginMode() ? byMyOrg(e) : e.ownerUid === AUTH.user.uid));
// Season Calendar online entry is a site switch: Off / Admin only / Everyone (config/site.calendarEntry, enforced in firestore.rules)
S.calEntryOn = () => SITE.calendarEntry === true || (SITE.calendarEntry === "admin" && isAdmin());
// who publishes or lists something: the device, and the logged-in code's id (never the code: these documents are public)
S.hofWho = () => ({ byUid: AUTH.user?.uid || "", byOrg: orgId() });
// live desk: a phone that opened the live desk link (stream code) can run the desk for this competition's games, nothing else
S.liveRole = t => !!(t && ROLE[t.id] === "live");
// streaming is a site switch: Off / Admin only / Everyone (config/site.streaming, enforced in firestore.rules). It covers the
// Stream a game card, the Stream tab, stand-alone streams and the competition games' overlays and live desks.
S.streamingOn = () => SITE.streaming === true || (SITE.streaming === "admin" && isAdmin());
S.streamingKnown = () => SITE.loaded;
// standalone streams: the device that created one owns it; a phone with the desk link joins as 'live'
S.me = () => AUTH.user?.uid || ""; // this device, so the live desk can tell another phone's mène from its own
S.streamMine = st => isAdmin() || st.ownerUid === AUTH.user?.uid;
S.streamCan = st => !!AUTH.user && (isAdmin() || st.ownerUid === AUTH.user.uid || SROLE[st.id] === "live");
S.decorateStream = st => { st.ownerUid = AUTH.user.uid; st._new = true; };
S.streamDeskLink = st => `${base()}#s.${st.id}.desk${SCODES[st.id] ? "." + SCODES[st.id] : ""}`;
function watchStream(sid) {
  unsubSRole?.(); unsubSRole = null; unsubSCode?.(); unsubSCode = null; if (!FB || !AUTH.user || !sid) return;
  unsubSRole = onSnapshot(doc(FB.db, "streams", sid, "members", AUTH.user.uid), d => { SROLE[sid] = d.exists() ? d.data().role : undefined; render();
    const pj = S.pendingStreamJoin; if (pj && pj.sid === sid) { S.pendingStreamJoin = null; const st = S.streams[sid]; if (!d.exists() && !(st && st.ownerUid === AUTH.user.uid) && !isAdmin()) joinStream(sid, pj.code); } }, () => {});
  unsubSCode = onSnapshot(doc(FB.db, "streams", sid, "private", "code"), d => { if (d.exists()) { SCODES[sid] = d.data().code; render(); } }, () => {});
}
async function joinStream(sid, code) {
  try { await setDoc(doc(FB.db, "streams", sid, "members", AUTH.user.uid), { role: "live", code, joinedAt: Date.now() }); SROLE[sid] = "live"; render(); toast("This phone can now run this live desk."); }
  catch (e) { console.error(e); toast("That live desk link didn't work. Ask for a new one."); }
}
S.deskLink = (t, mid) => `${base()}#${t.id}.desk.${mid}${LIVECODE[t.id] ? "." + LIVECODE[t.id] : ""}`;
function watchLiveCode(tid) {
  if (unsubLiveCode || tid !== S.tid) return; const t = S.tournaments[tid]; if (!t || !S.permFn(t).edit) return;
  unsubLiveCode = onSnapshot(doc(FB.db, "tournaments", tid, "private", "livecode"), d => {
    if (d.exists() && d.data().code) { LIVECODE[tid] = d.data().code; render(); return; }
    // organisers create the stream code the first time they look at Setup (also allowed for a plain visitor in open testing)
    if (!LIVECODE[tid] && S.permFn(S.tournaments[tid] || t).edit) { const code = newCode(); setDoc(doc(FB.db, "tournaments", tid, "private", "livecode"), { code }).catch(e => console.warn("stream code", e)); }
  }, () => {});
}
// team score entry has three site states: off, admin only (the admin picks competitions; registered in config/site), everyone
S.teamScoringSetup = t => SITE.teamScoring === true || (SITE.teamScoring === "admin" && isAdmin());
S.teamScoringOn = t => SITE.teamScoring === true || (SITE.teamScoring === "admin" && (isAdmin() || !!(t && SITE.teamComps[t.id])));
S.onFieldSet = async (t, k, v) => {
  if (k !== "scoreMode" || SITE.teamScoring !== "admin" || !isAdmin()) return;
  try { await setDoc(doc(FB.db, "config", "site"), { teamScoringComps: { [t.id]: v !== "organiser" } }, { merge: true }); }
  catch (e) { console.error(e); toast("Couldn't register this competition for team score entry."); }
};
S.viewAllTabs = t => !!t.listed; // examples show every tab, locked
S.myTeam = t => TEAM[t.id] || null;
// a proposal's time is the server's (the rules insist), so a phone can't backdate it to skip the other team's wait
S.teamPropose = async (t, m, sa, sb, time) => {
  const me = TEAM[t.id]; if (!me) return false;
  const proposal = { sa, sb, by: me, at: serverTimestamp(), status: "pending" }; if (time) proposal.time = true;
  await track(updateDoc(doc(FB.db, "tournaments", t.id, "matches", m.id), { proposal })); S.matches[m.id].proposal = { ...proposal, at: Date.now() }; return true;
};
S.teamRespond = async (t, m, status) => {
  const me = TEAM[t.id]; const p = m.proposal; if (!me || !p) return false;
  const proposal = { ...p, status, confirmedBy: me, respondedAt: Date.now() };
  await track(updateDoc(doc(FB.db, "tournaments", t.id, "matches", m.id), { proposal })); S.matches[m.id].proposal = proposal; return true;
};
// team links: #<competition>.t-<team id>-<code>
async function makeTeamCodes(tid) {
  const t = S.tournaments[tid]; if (!t) return; const have = TEAMCODES[tid] || {}; const add = {};
  (t.teams || []).filter(e => e.active !== false && !have[e.id]).forEach(e => add[e.id] = newCode());
  if (!Object.keys(add).length) { toast("Every team already has a link."); return; }
  try { await setDoc(doc(FB.db, "tournaments", tid, "private", "teamcodes"), add, { merge: true }); TEAMCODES[tid] = { ...have, ...add }; toast(`${Object.keys(add).length} team links created.`); render(); }
  catch (e) { console.error(e); toast("Couldn't create the team links. Check your connection and try again."); }
}
function watchTeamCodes(tid) {
  if (unsubTeamCodes || tid !== S.tid || !S.teamScoringSetup(S.tournaments[tid])) return;
  const t = S.tournaments[tid]; if (!t || !S.permFn(t).edit) return;
  unsubTeamCodes = onSnapshot(doc(FB.db, "tournaments", tid, "private", "teamcodes"), d => { TEAMCODES[tid] = d.exists() ? d.data() : {}; render(); }, () => {});
}
const teamLink = (t, id) => `${base()}#${t.id}.t-${id}-${TEAMCODES[t.id][id]}`;
// QR codes: the generator (public/qr.js) is loaded the first time one is needed, then works offline
let qrLoad = null;
const loadQr = () => window.qrcode ? Promise.resolve(window.qrcode) : (qrLoad = qrLoad || new Promise((res, rej) => { const el = document.createElement("script"); el.src = "qr.js"; el.onload = () => res(window.qrcode); el.onerror = () => { qrLoad = null; rej(new Error("qr.js")); }; document.head.appendChild(el); }));
const qrSvg = url => { const q = window.qrcode(0, "M"); q.addData(url); q.make(); return q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); };
S.teamQr = null; // team whose QR code is showing
function teamLinksPanel(t) {
  if (!S.teamScoringSetup(t) || !(t.scoreMode === "teams" || t.scoreMode === "teams-auto") || (t.entry !== "teams")) return "";
  watchTeamCodes(t.id);
  const codes = TEAMCODES[t.id] || {}; const teams = (t.teams || []).filter(e => e.active !== false); const missing = teams.filter(e => !codes[e.id]).length;
  return `<div class="panel stack" id="team-links"><div class="spread"><h3>Team links</h3>${teams.length ? `<span class="small muted">${teams.length - missing}/${teams.length} ${t.system === "eurocup" ? "clubs" : "teams"} have a link</span>` : ""}</div>
    <p class="small muted">Give each team its own link or QR code (for example at check-in). It sets up their phone to enter scores for their games only, and to confirm their opponents' scores.</p>
    ${missing ? `<div><button class="btn primary sm" data-act="team-links-make">${missing === teams.length ? "Create team links" : `Create ${missing} more`}</button></div>` : ""}
    ${teams.filter(e => codes[e.id]).map(e => { const name = e.name || (e.players || []).join(", "); const open = S.teamQr === e.id; return `<div class="erow"><div class="who"><b>${esc(name)}</b></div><input id="tl-${e.id}" value="${esc(teamLink(t, e.id))}" readonly style="flex:1;min-width:160px" class="small"><button class="btn sm" data-act="copy" data-target="tl-${e.id}">Copy</button><button class="btn sm ${open ? "primary" : ""}" data-act="team-qr" data-id="${e.id}" aria-expanded="${open}">${open ? "Hide QR" : "QR code"}</button></div>
      ${open ? `<div class="qr-card" data-notr><div class="qr-name">${esc(name)}</div><div class="qr-box">${window.qrcode ? qrSvg(teamLink(t, e.id)) : `<p class="muted small">Loading…</p>`}</div><p class="small muted">Scan with the phone that will enter this team's scores. It opens SN Pétanque already set up for ${esc(name)}.</p></div>` : ""}`; }).join("")}
  </div>`;
}
// organisers archive; only the admin can delete a competition (also enforced in firestore.rules)
// the admin's archive and restore in #admin do what the organiser's buttons do (hofMarkGone in the page): an archived
// competition's Hall of Fame entry stays, without its link; restoring links it again. No entry is fine.
async function hofGone(tid, gone) {
  await calMarkGone(tid, gone); // its Season Calendar listing too
  const e = S.hof?.[tid]; if (e === null || (e && !!e.gone === gone)) return;
  try { await S.store.updateHof(tid, { gone }); if (e) e.gone = gone; if (S.hofPage) S.hofPage.cache = {}; }
  catch (err) { if (!["not-found", "permission-denied"].includes(err?.code)) console.error(err); }
}
S.canDelete = () => isAdmin();
S.pickAdmin = () => isAdmin(); // only the admin sets up a Pick the Winner game (pick-game-admin-only; the rules agree)
S.canSeeArchived = () => isAdmin();
S.decorateNew = nt => { nt.ownerUid = AUTH.user.uid; nt.device = deviceLabel(); nt.listed = false; nt._new = true; if (loginMode() && orgId() && !isAdmin()) nt.orgId = orgId(); remember(nt.id); };
// a rough "what kind of device" label so the admin can tell creators apart (no personal data)
function deviceLabel() {
  const u = navigator.userAgent || "";
  const dev = /iPad/.test(u) ? "iPad" : /iPhone/.test(u) ? "iPhone" : /Android/.test(u) ? (/Mobile/.test(u) ? "Android phone" : "Android tablet") : /Macintosh/.test(u) ? (navigator.maxTouchPoints > 1 ? "iPad" : "Mac") : /Windows/.test(u) ? "Windows PC" : /CrOS/.test(u) ? "Chromebook" : /Linux/.test(u) ? "Linux PC" : "Device";
  const br = /Edg\//.test(u) ? "Edge" : /OPR\//.test(u) ? "Opera" : /Firefox\//.test(u) ? "Firefox" : /CriOS|Chrome\//.test(u) ? "Chrome" : /Safari\//.test(u) ? "Safari" : "";
  return br ? `${dev} · ${br}` : dev;
}
// the admin's own competition menu only shows their competitions and the examples; everything else lives in #admin
S.menuFilter = t => !isAdmin() || t.listed || t.featured || isOwner(t);

const base = () => `${location.origin}${location.pathname}`;
const links = t => ({ watch: `${base()}#${t.id}`, edit: CODES[t.id] ? `${base()}#${t.id}.${CODES[t.id].edit}` : "", score: CODES[t.id] ? `${base()}#${t.id}.${CODES[t.id].score}` : "" });
S.headerExtra = () => {
  if (CONFIGURED && loginMode() && !isAdmin() && !S.liveRoute) {
    const who = orgActive() ? `<button class="btn sm ghost" data-act="org-page" title="${esc(ORG.info.label || "")}"><span class="pill done">Organiser</span></button>` : `<button class="btn sm ghost" data-act="org-page">Organiser login</button>`;
    const t = T(); if (!t) return who;
    const p = S.permFn(t);
    if (orgActive() && p.edit) return who;
    if (t.listed) return `<span class="pill" title="Example competition, view only">Example</span>` + who;
    if (TEAM[t.id]) return `<span class="pill done">Team</span>`;
    if (p.edit) return `<span class="pill done">Organiser</span>`;
    if (p.score) return `<span class="pill done">Scorer</span>`;
    return who;
  }
  const t = T(); if (!CONFIGURED || !t) return "";
  const p = S.permFn(t);
  if (isAdmin()) return `<span class="pill done">Admin</span>`;
  if (t.listed) return `<span class="pill" title="Example competition, view only">Example</span>`; // examples stay view-only, with open testing on or off
  if (SITE.openTesting) return `<span class="pill playing" title="Open testing">Test mode</span>`;
  if (isOwner(t)) return `<span class="pill done">Organiser</span>`;
  if (TEAM[t.id]) return `<span class="pill done">Team</span>`;
  if (p.edit) return `<span class="pill done">Organiser</span>`;
  if (p.score) return `<span class="pill done">Scorer</span>`;
  return `<button class="btn sm ghost code-btn" data-act="enter-code" aria-label="Organiser code" title="Organiser code"><svg class="code-ic" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3M14 9l2 2"/></svg><span class="hide-sm">Organiser code</span></button>`;
};
// start screen when this visitor can't create: with organiser login on, running a competition starts by logging in
S.startLogin = () => loginMode() ? `<button type="button" class="start-card go" data-act="org-page"><b>Run a competition</b><span>Log in with your organiser code</span></button>` : "";
const copyRow = (id, label, value, note) => `<div class="stack" style="gap:6px"><div class="eyebrow">${label}</div>
  <div class="row" style="flex-wrap:nowrap"><input type="text" id="${id}" readonly value="${esc(value)}" aria-label="${label}"><button class="btn" data-act="copy" data-target="${id}">Copy</button></div>
  <p class="small muted">${note}</p></div>`;
S.setupExtra = t => { if (S.permFn(t).edit && S.streamingOn()) watchLiveCode(t.id); return S.permFn(t).edit ? teamLinksPanel(t) + sharingPanel(t) : ""; }; // view-only examples: no sharing box
const sharingPanel = t => {
  if (!CONFIGURED) return "";
  const l = links(t);
  if (SITE.openTesting && !loginMode()) return `<div class="panel stack">
    <h3>Sharing</h3>
    <div class="notice">Open testing is on: everyone who opens a competition can run it, including registration, setup, draws and scores. Spectator and organiser links are switched off while it's on.</div>
    ${copyRow("share-watch", "Link to this competition", l.watch, "Anyone with this link can run this competition while open testing is on.")}
  </div>`;
  return `<div class="panel stack">
    <h3>Sharing</h3>
    ${copyRow("share-watch", "Link for players and spectators", l.watch, "Anyone with this link can follow the draw, results, standings and big screen live. They can't change anything.")}
    ${l.edit ? `${copyRow("share-edit", "Organiser link", l.edit, `Gives full control, including registration, setup, draws and scores. Keep it to your organising team, and keep a copy for yourself in case you change device. Organiser code: <b>${esc(CODES[t.id].edit)}</b>`)}` : `<p class="small muted">Loading the private codes…</p>`}
    <label class="chk"><input type="checkbox" data-check="featured" ${t.featured ? "checked" : ""}> Show this competition on the site's front page</label>
    <p class="small muted">It's listed under Featured, above the examples. Nothing else changes: you run it as before, and spectators can't change anything.</p>
  </div>`;
};
S.extraAction = async (act, a) => {
  if (act.startsWith("adm-") && await adminAction(act, a)) return;
  if (act === "install-app") { await installApp(); return; }
  if (act === "install-dismiss") { try { localStorage.setItem("carreau-install-dismissed", "1"); } catch {} render(); toast("You can add it later from the competition menu."); return; }
  if (act === "install-close") { INSTALL.help = false; try { localStorage.setItem("carreau-install-dismissed", "1"); } catch {} render(); return; }
  if (act === "copy") { const el = document.getElementById(a.dataset.target); try { await navigator.clipboard.writeText(el.value); toast("Copied."); } catch { el.select(); } }
  if (act === "enter-code") openCodeBox();
  if (act === "admin-exit") { history.replaceState(null, "", S.tid ? "#" + S.tid : location.pathname); S.overlayView = null; render(); return; }
  if (act === "admin-example") { const t = S.tournaments[a.dataset.id]; try { await updateDoc(doc(FB.db, "tournaments", a.dataset.id), { listed: !t?.listed }); } catch (e) { console.error(e); toast("That change didn't save. Check your connection and try again."); } return; }
  if (act === "admin-del") { S.adminConfirm = a.dataset.id; render(); return; }
  if (act === "admin-del-yes") { const id = a.dataset.id; S.adminConfirm = null; try { await S.store.deleteTournament(id); delete S.tournaments[id]; if (S.tid === id) S.tid = null; toast("Competition deleted."); } catch (e) { console.error(e); toast("That change didn't save. Check your connection and try again."); } render(); return; }
  if (act === "admin-restore") {
    try { await updateDoc(doc(FB.db, "tournaments", a.dataset.id), { archived: false, archivedAt: null }); await hofGone(a.dataset.id, false); toast("Competition restored."); } catch (e) { console.error(e); toast("That change didn't save. Check your connection and try again."); }
    return;
  }
  if (act === "open-testing") {
    const on = a.dataset.on === "1";
    try { await setDoc(doc(FB.db, "config", "site"), { openTesting: on, updated: Date.now() }, { merge: true }); toast(on ? "Open testing is on." : "Open testing is off."); }
    catch (e) { console.error(e); toast("That setting didn't save."); }
    return;
  }
  if (act === "team-scoring") {
    const mode = a.dataset.mode; const on = mode === "all" ? true : mode === "admin" ? "admin" : false;
    try { await setDoc(doc(FB.db, "config", "site"), { teamScoring: on, updated: Date.now() }, { merge: true }); toast(on === true ? "Team score entry is available to every organiser." : on === "admin" ? "Team score entry is available to you only." : "Team score entry is switched off."); }
    catch (e) { console.error(e); toast("That setting didn't save."); }
    return;
  }
  if (act === "streaming-mode") {
    const mode = a.dataset.mode; const on = mode === "all" ? true : mode === "admin" ? "admin" : false;
    try { await setDoc(doc(FB.db, "config", "site"), { streaming: on, updated: Date.now() }, { merge: true }); toast(on === true ? "Streaming is on for everyone." : on === "admin" ? "Streaming is on for you only." : "Streaming is switched off."); }
    catch (e) { console.error(e); toast("That setting didn't save."); }
    return;
  }
  if (act === "cal-entry-mode") {
    const mode = a.dataset.mode; const on = mode === "all" ? true : mode === "admin" ? "admin" : false;
    try { await setDoc(doc(FB.db, "config", "site"), { calendarEntry: on, updated: Date.now() }, { merge: true }); toast(on === true ? "Season Calendar online entry is on for everyone." : on === "admin" ? "Season Calendar online entry is on for you only." : "Season Calendar online entry is switched off."); }
    catch (e) { console.error(e); toast("That setting didn't save."); }
    return;
  }
  if (act === "org-login") { await orgLogin(document.getElementById("org-code")?.value); return; }
  if (act === "org-logout") { await orgLogout(); return; }
  if (act === "org-page") { location.hash = "#login"; return; }
  if (act === "guide-play") { openGuide(a.dataset.id); return; }
  if (act === "guide-close") { closeGuide(); return; }
  if (act === "org-new") { S.overlayView = null; history.replaceState(null, "", location.pathname); render(); document.querySelector('#tsel [data-act="new-t"], [data-act="new-t"]')?.click(); return; }
  if (act === "org-back") { history.replaceState(null, "", S.tid ? "#" + S.tid : location.pathname); S.overlayView = null; render(); return; }
  if (act === "organiser-login") {
    const on = a.dataset.on === "1";
    try { await setDoc(doc(FB.db, "config", "site"), { organiserLogin: on, updated: Date.now() }, { merge: true }); toast(on ? "Organiser login is live. Only organisers with a code can create competitions." : "Organiser login is off."); }
    catch (e) { console.error(e); toast("That setting didn't save."); }
    return;
  }
  if (act === "org-make") { await makeOrgCode(); return; }
  if (act === "org-never") {
    try { await updateDoc(doc(FB.db, "orgcodes", a.dataset.code), { expiresAt: new Date(ORG_NEVER) }); toast(`Code ${a.dataset.code} never expires now.`); } // i18n-ok: admin only
    catch (e) { console.error(e); toast("That change didn't save."); }
    return;
  }
  if (act === "org-revoke" || act === "org-extend" || act === "org-restore") {
    const ref = doc(FB.db, "orgcodes", a.dataset.code);
    const patch = act === "org-revoke" ? { revoked: true } : act === "org-restore" ? { revoked: false } : { expiresAt: new Date(Math.max(Date.now(), +a.dataset.exp || 0) + ORG_DAYS * 864e5) };
    try { await updateDoc(ref, patch); toast(act === "org-revoke" ? "Code revoked. It stops working straight away." : act === "org-restore" ? "Code restored." : +a.dataset.exp ? `Code extended by ${ORG_DAYS} days.` : `Code now ends in ${ORG_DAYS} days.`); } // i18n-ok: admin only
    catch (e) { console.error(e); toast("That change didn't save."); }
    return;
  }
  if (act === "pc-switch") {
    const on = SITE.practice !== true;
    try { await setDoc(doc(FB.db, "config", "site"), { practice: on, updated: Date.now() }, { merge: true }); }
    catch (e) { console.error(e); toast("That setting didn't save."); render(); }
    return;
  }
  if (act === "pc-make") { await makePlayerCode(); return; }
  if (act === "pc-new") { await makePlayerCode(a.dataset.code); return; }
  if (act === "pc-revoke" || act === "pc-restore") {
    try { await updateDoc(doc(FB.db, "playercodes", a.dataset.code), { revoked: act === "pc-revoke" }); }
    catch (e) { console.error(e); toast("That change didn't save."); }
    return;
  }
  if (act === "team-links-make") { await makeTeamCodes(S.tid); return; }
  if (act === "team-qr") {
    const id = a.dataset.id; if (S.teamQr === id) { S.teamQr = null; render(); return; }
    try { await loadQr(); } catch { toast("Couldn't load the QR code generator. The link next to the team still works."); return; }
    S.teamQr = id; render(); setTimeout(() => document.querySelector(".qr-card")?.scrollIntoView({ block: "nearest", behavior: "smooth" }), 0); return;
  }
  if (act === "admin-in") { try { await signInWithPopup(FB.auth, new GoogleAuthProvider(), browserPopupRedirectResolver); } catch (e) { if (e?.code !== "auth/popup-closed-by-user" && e?.code !== "auth/cancelled-popup-request") toast("Sign-in didn't complete. Allow pop-ups for this site and try again."); return; }
    if (!isAdmin()) { toast("That Google account isn't an admin for this site."); await signOut(FB.auth); } else { toast("Signed in as admin."); render(); } }
  if (act === "admin-out") { await signOut(FB.auth); toast("Signed out."); }
  if (act === "code-close") closeCodeBox();
  if (act === "code-submit") { const v = document.getElementById("code-input").value; if (await joinWithCode(S.tid, v)) closeCodeBox(); }
};
function openCodeBox() {
  document.getElementById("modal").innerHTML = `<div class="scrim"><div class="modal" role="dialog" aria-modal="true" aria-label="Enter a code">
    <div class="spread"><h3>Enter a code</h3><button type="button" class="btn ghost" data-act="code-close" aria-label="Close">✕</button></div>
    <p class="muted">Organisers get a code from the person running the competition.</p>
    <input type="text" id="code-input" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="e.g. K7RM2QXP" style="font-size:22px;letter-spacing:.12em;text-transform:uppercase">
    <div><button class="btn primary" type="button" data-act="code-submit">Join</button></div>
  </div></div>`;
  localize(document.getElementById("modal"));
  document.getElementById("code-input").focus();
}
function closeCodeBox() { document.getElementById("modal").innerHTML = ""; }
document.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.id === "code-input") { e.preventDefault(); document.querySelector('[data-act="code-submit"]')?.click(); } });

// a phone that already runs the competition (owner, organiser link or code, admin) keeps that role when it opens a team link
async function runsComp(tid) {
  if (isAdmin() || ROLE[tid] === "edit") return true;
  let t = S.tournaments[tid];
  if (!t) { try { const d = await getDocFromServer(doc(FB.db, "tournaments", tid)); t = d.exists() ? d.data() : null; } catch {} }
  if (t && ((isOwner(t) && !loginMode()) || byMyOrg(t))) return true;
  try { const d = await getDocFromServer(doc(FB.db, "tournaments", tid, "members", AUTH.user.uid)); return d.exists() && d.data().role === "edit"; } catch { return false; }
}
async function joinTeam(tid, teamId, code) {
  const ref = doc(FB.db, "tournaments", tid, "members", AUTH.user.uid);
  if (await runsComp(tid)) { S.tab = "draw"; render(); toast("You run this competition, so this phone stays an organiser. Open the team link on the team's phone."); return true; }
  try { await setDoc(ref, { role: "team", teamId, code, joinedAt: Date.now() }); TEAM[tid] = teamId; remember(tid); restart(); S.tab = "draw"; render();
    const t = S.tournaments[tid]; const nm = t?.teams?.find(e => e.id === teamId)?.name; toast(`This phone now enters scores for ${nm || "your team"}.`); return true; }
  catch (e) { console.error(e); toast("That team link didn't work. Ask the organiser for a new one."); return false; }
}
// quiet: say nothing when the code doesn't work (the organiser login page tries a competition's code after its own, login-takes-comp-code)
async function joinWithCode(tid, raw, quiet = false) {
  const tm = /^t-([A-Za-z0-9]+)-([A-Z0-9]+)$/.exec(String(raw || "")); if (tm && tid && AUTH.user) return joinTeam(tid, tm[1], tm[2]);
  const pk = /^pk-([A-Z0-9]+)-([A-Z0-9]+)$/.exec(String(raw || "")); if (pk && tid && AUTH.user) return joinPick(tid, pk[1], pk[2]);
  const code = String(raw || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (!code || !tid || !AUTH.user) return false;
  const ref = doc(FB.db, "tournaments", tid, "members", AUTH.user.uid);
  for (const role of ["edit", "score", "live"]) {
    try {
      await setDoc(ref, { role, code, joinedAt: Date.now() });
      ROLE[tid] = role; remember(tid); restart(); render();
      toast(role === "edit" ? "You're now an organiser for this competition." : role === "score" ? "You can now enter scores for this competition." : "This phone can now run the live desk for this competition.");
      return true;
    } catch (e) { /* not this role: try the next */ }
  }
  if (!quiet) toast("That code didn't work. Check it with the organiser.");
  return false;
}

// ---------- Pick the Winner (pick-game) ----------
// A player is pickers/{pid} (name, public) with a private key in pickkeys/{pid} (never readable). A device plays as that
// player once it has proved the key in pickdev/{its uid} (like a team link, but kept out of members, so a player never gets
// any scoring rights). The private link (#<competition>.pk-<pid>-<key>) does that on another phone. Cost: one listener on
// this device's pickdev doc, one on its player's name, one on its own picks; nothing on anyone else's.
const BOARD = { tid: null, pickers: null, at: 0, busy: false, rounds: {}, asking: {}, failed: {}, live: [], liveKey: "", liveUnsub: null, liveTimer: null };
const PICK = { tid: null, uid: null, ready: false, me: null, picks: {}, unsubs: [], unsubMe: null };
function pickStop() { PICK.unsubs.forEach(u => u()); PICK.unsubs = []; PICK.unsubMe?.(); PICK.unsubMe = null; Object.assign(PICK, { tid: null, uid: null, ready: false, me: null, picks: {} }); }
function pickPlayer(tid, pid, key) {
  PICK.unsubMe?.(); PICK.unsubMe = null; PICK.picks = {};
  if (!pid) { PICK.me = null; return; }
  PICK.me = { pid, key, name: PICK.me?.pid === pid ? PICK.me.name : "" };
  const u1 = onSnapshot(doc(FB.db, "tournaments", tid, "pickers", pid), d => { if (PICK.me?.pid === pid) { PICK.me.name = d.exists() ? d.data().name || "" : ""; render(); } }, () => {});
  const u2 = onSnapshot(query(collection(FB.db, "tournaments", tid, "picks"), where("pid", "==", pid)), s => {
    const m = {}; s.docs.forEach(d => { const x = d.data(); if (x.round) m[x.round] = x.team; }); PICK.picks = m; render(); }, e => console.warn("picks", e?.code || e));
  PICK.unsubMe = () => { u1(); u2(); };
}
function pickWatch(t) {
  if (!FB || !AUTH.user || !t?.pick?.on) { if (PICK.tid) pickStop(); return; }
  if (PICK.tid === t.id && PICK.uid === AUTH.user.uid) return;
  pickStop(); PICK.tid = t.id; PICK.uid = AUTH.user.uid; const tid = t.id;
  // the server's copy only: a device's own pickdev write shows locally before the server has it, and the rules would refuse
  // the picks listener started on it (and it wouldn't start again)
  PICK.unsubs.push(onSnapshot(doc(FB.db, "tournaments", tid, "pickdev", AUTH.user.uid), { includeMetadataChanges: true }, d => {
    if (PICK.tid !== tid || d.metadata.hasPendingWrites) return; const v = d.exists() ? d.data() : null;
    if ((v?.pid || null) !== (PICK.me?.pid || null)) pickPlayer(tid, v?.pid, v?.key); else if (v && PICK.me) PICK.me.key = v.key;
    PICK.ready = true; render(); }, () => { PICK.ready = true; render(); }));
}
// a game whose competition belongs to an event page gets the event's address (https://snpetanque.com/worlds2026#…)
const pickLink = t => { if (!PICK.me) return ""; const ev = EVENTS.find(e => (e.tabs || []).some(x => x.tid === t.id));
  return `${ev ? `${location.origin}/${ev.slug}` : base()}#${t.id}.pk-${PICK.me.pid}-${PICK.me.key}`; };
S.pickGame = {
  state(t) { pickWatch(t); const on = PICK.tid === t.id; return { ready: on && PICK.ready, me: on && PICK.me ? { pid: PICK.me.pid, name: PICK.me.name } : null, picks: on ? PICK.picks : {}, link: on ? pickLink(t) : "" }; },
  // a new player: the name, the private key and this device's proof of it, in one batch (the rules check each against the others).
  // One player per device (pick-game-join-once): a join already under way, or a player this device already has, is returned
  // instead of making another (repeated taps on a slow phone made four players at once)
  join(t, name) {
    if (PICK.tid === t.id && PICK.me) return Promise.resolve({ pid: PICK.me.pid, name: PICK.me.name });
    if (PICK.joining?.tid === t.id && PICK.joining.uid === AUTH.user.uid) return PICK.joining.p;
    const p = (async () => {
      const dev = await getDocFromServer(doc(FB.db, "tournaments", t.id, "pickdev", AUTH.user.uid)).catch(() => null);
      if (dev?.exists() && dev.data().pid) { const v = dev.data(); pickWatch(t); if (PICK.me?.pid !== v.pid) pickPlayer(t.id, v.pid, v.key); PICK.ready = true; return { pid: v.pid, name: PICK.me?.name || "" }; }
      const pid = newCode(), key = newCode() + newCode(), b = writeBatch(FB.db), now = serverTimestamp();
      b.set(doc(FB.db, "tournaments", t.id, "pickers", pid), { name, at: now });
      b.set(doc(FB.db, "tournaments", t.id, "pickkeys", pid), { key });
      b.set(doc(FB.db, "tournaments", t.id, "pickdev", AUTH.user.uid), { pid, key, at: now });
      await b.commit();
      pickWatch(t); if (PICK.me?.pid !== pid) pickPlayer(t.id, pid, key); PICK.me.name = name; PICK.ready = true;
      return { pid, name };
    })();
    PICK.joining = { tid: t.id, uid: AUTH.user.uid, p };
    p.finally(() => { if (PICK.joining?.p === p) PICK.joining = null; }).catch(() => {});
    return p;
  },
  // the leaderboard (pick-game-leaderboard): the players, read once and again at most every 2 minutes while the page is
  // drawn, and each closed round's picks read once (they can't change after the close). Picks are public as soon as they're
  // saved (pick-game-picks-public): one live listener covers the open rounds only (round in [...], up to 10), and a round
  // stays in it for a minute after its close, so a pick the server took just before its close isn't missed by a device
  // whose clock runs ahead. Then it's read once like any closed round.
  board(t) {
    if (BOARD.tid !== t.id) { BOARD.liveUnsub?.(); Object.assign(BOARD, { tid: t.id, pickers: null, at: 0, busy: false, rounds: {}, asking: {}, failed: {}, live: [], liveKey: "", liveUnsub: null }); }
    { const now = Date.now(), close = t.pickClose || {}, tid = t.id;
      const ids = (t.pick?.rounds || []).filter(r => now < (close[r.id] || Infinity) + 60e3).sort((a, b) => (close[a.id] || 0) - (close[b.id] || 0)).slice(0, 10).map(r => r.id);
      const key = ids.join(",");
      if (key !== BOARD.liveKey) {
        BOARD.liveUnsub?.(); BOARD.liveUnsub = null; BOARD.liveKey = key;
        if (ids.length) BOARD.liveUnsub = onSnapshot(query(collection(FB.db, "tournaments", tid, "picks"), where("round", "in", ids)), s => {
          if (BOARD.tid !== tid || BOARD.liveKey !== key) return; BOARD.live = s.docs.map(d => d.data()); render(); }, e => console.warn("open picks", e?.code || e));
        // the next round to leave the live query: draw again then, so it moves to a one-off read
        const next = ids.map(id => (close[id] || Infinity) + 60e3).filter(v => v > now && v - now < 864e5).sort((a, b) => a - b)[0];
        clearTimeout(BOARD.liveTimer); if (next) BOARD.liveTimer = setTimeout(() => S.tab === "pick" && render(), next - now + 500);
      } }
    const now = Date.now(), tid = t.id;
    if (!BOARD.busy && now - BOARD.at > 120e3) { BOARD.busy = true;
      getDocs(collection(FB.db, "tournaments", tid, "pickers")).then(s => { if (BOARD.tid !== tid) return; const m = {}; s.docs.forEach(d => { m[d.id] = d.data(); }); BOARD.pickers = m; BOARD.at = Date.now(); BOARD.busy = false; render(); },
        e => { console.warn("pickers", e?.code || e); BOARD.busy = false; BOARD.at = Date.now() - 90e3; if (!BOARD.pickers) BOARD.pickers = {}; render(); }); }
    const close = t.pickClose || {};
    (t.pick?.rounds || []).forEach(r => {
      // a device clock running ahead of the server's is refused until the close has really passed: try again after 30 s
      if (now < (close[r.id] || Infinity) + 60e3 || BOARD.rounds[r.id] || BOARD.asking[r.id] || now - (BOARD.failed[r.id] || 0) < 30e3) return;
      BOARD.asking[r.id] = true;
      getDocs(query(collection(FB.db, "tournaments", tid, "picks"), where("round", "==", r.id))).then(s => { if (BOARD.tid !== tid) return; BOARD.rounds[r.id] = s.docs.map(d => d.data()); BOARD.asking[r.id] = false; render(); },
        e => { console.warn("picks", r.id, e?.code || e); BOARD.asking[r.id] = false; BOARD.failed[r.id] = Date.now(); setTimeout(() => S.tab === "pick" && render(), 31e3); });
    });
    const live = new Set(BOARD.liveKey ? BOARD.liveKey.split(",") : []);
    return { pickers: BOARD.pickers, picks: [...Object.entries(BOARD.rounds).filter(([id]) => !live.has(id)).flatMap(([, l]) => l), ...(BOARD.live || []).filter(p => live.has(p.round))] };
  },
  // the organiser hides an unsuitable name (the rules let them change only hidden)
  async hide(t, pid, hidden) {
    await track(updateDoc(doc(FB.db, "tournaments", t.id, "pickers", pid), { hidden }));
    if (BOARD.tid === t.id && BOARD.pickers?.[pid]) BOARD.pickers[pid] = { ...BOARD.pickers[pid], hidden };
  },
  // the admin deletes a player (pick-game-admin-delete): the player, every pick of theirs, their private key and every
  // device linked to them, in one batch (a player has at most a few picks and devices). Their own phone sees its pickdev
  // doc go and shows the join form again.
  canDelete() { return isAdmin(); },
  async deletePicker(t, pid) {
    const tid = t.id, db = FB.db;
    const [pk, dv] = await Promise.all([getDocs(query(collection(db, "tournaments", tid, "picks"), where("pid", "==", pid))),
      getDocs(query(collection(db, "tournaments", tid, "pickdev"), where("pid", "==", pid)))]);
    const b = writeBatch(db); pk.docs.forEach(d => b.delete(d.ref)); dv.docs.forEach(d => b.delete(d.ref));
    b.delete(doc(db, "tournaments", tid, "pickkeys", pid)); b.delete(doc(db, "tournaments", tid, "pickers", pid));
    await track(b.commit());
    if (BOARD.tid === tid) { if (BOARD.pickers) { BOARD.pickers = { ...BOARD.pickers }; delete BOARD.pickers[pid]; }
      BOARD.live = (BOARD.live || []).filter(p => p.pid !== pid); for (const k in BOARD.rounds) BOARD.rounds[k] = BOARD.rounds[k].filter(p => p.pid !== pid); }
  },
  // the time is the server's; the rules refuse a pick once its round has closed
  async pick(t, rid, team) {
    const pid = PICK.me?.pid; if (!pid) throw new Error("not joined");
    const before = PICK.picks[rid]; PICK.picks = { ...PICK.picks, [rid]: team };
    try { await track(setDoc(doc(FB.db, "tournaments", t.id, "picks", `${pid}_${rid}`), { pid, round: rid, team, at: serverTimestamp() })); }
    catch (e) { PICK.picks = { ...PICK.picks }; if (before) PICK.picks[rid] = before; else delete PICK.picks[rid]; throw e; }
  }
};
// the private link on another phone: prove the key, then play as that player (a wrong key is refused by the rules)
async function joinPick(tid, pid, key) {
  try { await setDoc(doc(FB.db, "tournaments", tid, "pickdev", AUTH.user.uid), { pid, key, at: serverTimestamp() }); remember(tid); S.tab = "pick"; render(); return true; }
  catch (e) { console.warn("pick link", e?.code || e);
    // the admin deleted this player (pick-game-admin-delete): say so, and show the join form
    let gone = false; try { gone = !(await getDocFromServer(doc(FB.db, "tournaments", tid, "pickers", pid))).exists(); } catch {}
    if (gone) { S.tab = "pick"; render(); toast("This player has been removed. Join again with your name."); }
    else toast("That private link didn't work. Check it and try again."); return false; }
}


// ---------- guides: walk-through videos, served from the site itself (no YouTube, so no cookies or tracking) ----------
const GUIDES = [
  { id: "first", title: "Your first competition", len: "2½ min", file: "videos/first-competition",
    desc: "From a blank page to round 1 on the pistes: create a competition, add teams, check in, share the link, draw and enter scores.",
    cta: "New to the desk? Watch the 2-minute walk-through." },
  { id: "shooting", title: "Running a shooting competition", len: "3 min", file: "videos/shooting-competition",
    desc: "Tir de précision: qualifying scorecards with the live scorer, then a knockout to the final and the podium.",
    cta: "Running a shooting day? Watch how it works (3 min)." },
  { id: "team-scores", title: "Teams enter their own scores", len: "1 min", file: "videos/team-scores",
    desc: "Team links and QR codes, then one team enters the score on its phone, the other confirms, and the next game goes onto the free piste.",
    cta: "Teams entering scores? Watch how it works (1 min)." },
  { id: "stream", title: "Streaming a game", len: "2 min", file: "videos/stream-a-game",
    desc: "Set up a stream, add the overlay to your phone's streaming app, then tap in the game on the live desk: boules, holding, mènes and stats.",
    cta: "Filming a game? Watch how to stream it (2 min)." },
  { id: "calendar", title: "Putting your competition on the calendar", len: "2 min", file: "videos/season-calendar",
    desc: "For regional organisers: log in, list your competition on the Season Calendar, take entries online, add them to Registration, make a poster, and add events run elsewhere.",
    cta: "Organising a competition? Watch how to list it (2 min)." },
  // for followers, not organisers: opened from the Pick the Winner page and /worlds2026#guide (pick-game-guide-video); no sound
  { id: "pick", title: "How to play Pick the Winner", len: "1½ min", file: "videos/pick-the-winner", desc: "",
    cta: "Watch how to play" },
  // for players: opened from My game's landing page and hub, and /practice/#practice.guide (practice-guide-video); no sound
  { id: "mygame", title: "How My game works", len: "2 min", file: "videos/my-game",
    desc: "For players: enter your player code, pick a session, log every boule with one tap and watch your chart grow.",
    cta: "Watch how My game works" },
];
const guideOf = id => GUIDES.find(g => g.id === id);
S.guideLink = id => { const g = guideOf(id); return g ? `<button type="button" class="btn sm ghost guide-btn" data-act="guide-play" data-id="${g.id}"><span class="gi" aria-hidden="true">▶</span><span>${g.cta}</span></button>` : ""; };
function guidesView() {
  return `<div class="stack" style="max-width:900px"><div class="spread"><h2>Guides</h2><button class="btn sm" data-act="org-back">Back to competitions</button></div>
    <p class="muted">Short videos that walk you through the competition desk, step by step.</p>
    <div class="guide-grid">${GUIDES.filter(g => g.id !== "stream" || S.streamingOn()).map(g => `<div class="panel stack guide-card" id="guide-${g.id}">
      <button type="button" class="guide-thumb" data-act="guide-play" data-id="${g.id}" aria-label="Play: ${g.title}"><img src="${g.file}.jpg" alt="" loading="lazy" width="960" height="600"><span class="gp" aria-hidden="true">▶</span></button>
      <div class="guide-body"><b>${g.title}</b><span class="small muted">${g.len}</span>${g.desc ? `<p class="small muted" style="margin:4px 0 0">${g.desc}</p>` : ""}</div></div>`).join("")}</div>
    ${I18N.lang !== "en" ? `<p class="small muted">The videos are in English.</p>` : ""}
  </div>`;
}
// the video plays in a dialog: the page behind can't be reached until it closes, then focus goes back to the button that opened it
let guideBack = null;
function openGuide(id) {
  const g = guideOf(id); if (!g) return; closeGuide(); guideBack = `[data-act="guide-play"][data-id="${id}"]`;
  const el = document.createElement("div"); el.id = "guide-modal";
  el.innerHTML = `<div class="scrim"><div class="modal guide stack" role="dialog" aria-modal="true" aria-label="${esc(g.title)}" style="gap:10px">
    <div class="spread"><h3>${g.title}</h3><button type="button" class="btn ghost" data-act="guide-close" aria-label="Close">✕</button></div>
    <video class="guide-video" src="${g.file}.mp4" poster="${g.file}.jpg" controls autoplay playsinline preload="metadata"></video>
    ${I18N.lang !== "en" ? `<p class="small muted">The videos are in English.</p>` : ""}</div></div>`;
  el.addEventListener("click", e => { if (e.target.classList.contains("scrim")) closeGuide(); });
  document.body.appendChild(el); localize(el); guideInert(true); el.querySelector('[data-act="guide-close"]').focus();
}
const guideInert = on => document.querySelectorAll(".skip, header.app, #main, #foot").forEach(n => { n.inert = on; });
function closeGuide() {
  const el = document.getElementById("guide-modal"); if (!el) return; el.querySelector("video")?.pause(); el.remove(); guideInert(false);
  const back = guideBack && document.querySelector(guideBack); guideBack = null; if (back && back.getClientRects().length) back.focus({ preventScroll: true });
  // opened from #practice.guide: closing it leaves My game's own address, so a reload doesn't play it again
  if (S.liveRoute?.guide) { history.replaceState(null, "", "#practice"); S.liveRoute = parseLiveHash(); }
}
// #practice.guide (practice-guide-video): My game with its video playing, over the landing page or the player's hub
const mgGuide = () => { if (S.liveRoute?.guide && !document.getElementById("guide-modal")) openGuide("mygame"); };
document.addEventListener("keydown", e => { if (e.key === "Escape" && document.getElementById("guide-modal")) closeGuide(); });

/* ---------- organiser login ---------- */
// The admin creates codes (orgcodes/{code}: label, id, expiresAt, revoked). An organiser types one in on #login; the device
// records it in organisers/{uid} (the rules only accept a valid, unexpired code) and can then create competitions, which
// carry the code's id (orgId), so any device logged in with the same code can run them. Codes stop working when they expire.
// The code itself never goes on a public document: anyone could read it there and log in with it (orgcode-private).
const msOf = v => v == null ? 0 : typeof v === "number" ? v : v.toMillis ? v.toMillis() : +new Date(v);
function watchOrg() {
  unsubOrg?.(); unsubOrg = null; if (!FB || !AUTH.user) return;
  unsubOrg = onSnapshot(doc(FB.db, "organisers", AUTH.user.uid), d => {
    ORG.seen = true; // this device's login is known (the login link waits for it)
    const code = d.exists() ? d.data().code : null;
    if (code !== ORG.code) { ORG.code = code; ORG.info = null; unsubOrgCode?.(); unsubOrgCode = null;
      if (code) unsubOrgCode = onSnapshot(doc(FB.db, "orgcodes", code), c => { ORG.info = c.exists() ? { label: c.data().label || "", expiresAt: msOf(c.data().expiresAt), revoked: !!c.data().revoked, id: c.data().id || "" } : { label: "", expiresAt: 0, revoked: true, id: "" }; startWatching(); render(); }, () => { ORG.info = null; render(); });
      startWatching(); }
    render();
  }, () => { ORG.seen = true; });
}
async function orgLogin(raw) {
  const code = String(raw || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (!code) { ORG.err = "Type the code you were given."; render(); return; }
  ORG.busy = true; ORG.err = ""; render();
  try { await setDoc(doc(FB.db, "organisers", AUTH.user.uid), { code, at: Date.now() }); ORG.busy = false; toast("You're logged in as an organiser."); history.replaceState(null, "", "#login"); render(); }
  catch (e) {
    // not an organiser login code: it may be the organiser (or scorer) code of the competition this device came from, which Sharing
    // shows ("Organiser code: …") and which can't be typed anywhere else while organiser login is on (login-takes-comp-code)
    const tid = S.tid, t = tid ? S.tournaments[tid] : null;
    if (t && !S.permFn(t).edit && await joinWithCode(tid, code, true)) {
      ORG.busy = false; ORG.err = ""; ORG.prefill = ""; S.overlayView = null; history.replaceState(null, "", "#" + tid); render(); return;
    }
    console.error(e); ORG.busy = false; ORG.err = "That code isn't valid or has expired. Check it with the SN Pétanque admin."; render();
  }
}
async function orgLogout() {
  try { await deleteDoc(doc(FB.db, "organisers", AUTH.user.uid)); } catch (e) { console.error(e); }
  ORG.code = null; ORG.info = null; unsubOrgCode?.(); unsubOrgCode = null; startWatching(); toast("Logged out. Your competitions are kept; log in again with the same code to run them."); render();
}
// how long a code has left, and when it ends, in the visitor's language (translations-leftovers)
const until = ms => { const h = Math.max(0, Math.round((ms - Date.now()) / 36e5)), loc = LOCALES[I18N.lang] || "en-GB";
  const unit = (n, u) => { try { return new Intl.NumberFormat(loc, { style: "unit", unit: u, unitDisplay: "long" }).format(n); } catch { return `${n} ${u}${n === 1 ? "" : "s"}`; } };
  return h >= 48 ? unit(Math.round(h / 24), "day") : h >= 1 ? unit(h, "hour") : tr("less than an hour"); };
const dayTime = ms => new Date(ms).toLocaleString(LOCALES[I18N.lang], { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
function loginView() {
  const back = `<button class="btn sm" data-act="org-back">Back to competitions</button>`;
  if (!loginMode() && !isAdmin()) return `<div class="stack" style="max-width:560px"><div class="spread"><h2>Organiser login</h2>${back}</div>
    <div class="panel stack"><p>Organiser login isn't switched on yet. For now, anyone can create a competition from the competition menu.</p></div></div>`;
  const mine = Object.values(S.tournaments).filter(t => byMyOrg(t) && !t.archived).sort((a, b) => (b.created || 0) - (a.created || 0));
  if (ORG.code && ORG.info) {
    const ok = orgActive();
    return `<div class="stack" style="max-width:640px"><div class="spread"><h2>Organiser</h2>${back}</div>
      <div class="panel stack ${ok ? "" : "rp-live"}">
        ${ORG.info.label ? `<div class="eyebrow" data-notr>${esc(ORG.info.label)}</div>` : ""}
        <p class="org-state">${ok ? `${trAround("You're logged in with code {x}.", `<b data-notr>${esc(ORG.code)}</b>`)} ${neverEnds(ORG.info.expiresAt) ? `<span>Your code doesn't expire.</span>` : trAround2("It works until {x} ({x} left).", `<b data-notr>${esc(dayTime(ORG.info.expiresAt))}</b>`, `<span data-notr>${esc(until(ORG.info.expiresAt))}</span>`)}`
          : ORG.info.revoked ? trAround("Code {x} has been switched off by the admin.", `<b data-notr>${esc(ORG.code)}</b>`)
          : trAround2("Code {x} expired on {x}.", `<b data-notr>${esc(ORG.code)}</b>`, `<span data-notr>${esc(dayTime(ORG.info.expiresAt))}</span>`)}</p>
        <p class="small muted">${ok ? "You can create competitions and run them. Log in with the same code on another phone or laptop and you'll see the same competitions there." : "Your competitions are kept and everyone can still follow them, but they can't be changed any more. Ask the admin for a new code if you need more time."}</p>
        <div class="row">${ok ? `<button class="btn primary" data-act="org-new">Create a competition</button>` : ""}<button class="btn" data-act="org-logout">Log out</button></div>
        ${ok ? `<div>${S.guideLink("first")}</div>` : ""}
      </div>
      ${mine.length ? `<div class="panel stack" style="gap:6px"><h3>Your competitions</h3>${mine.map(t => `<div class="erow"><div class="who"><b data-notr>${esc(t.name)}</b><span class="small muted">${esc(statusOf(t))}</span></div><a class="btn sm" href="#${t.id}">Open</a></div>`).join("")}</div>` : ""}
    </div>`;
  }
  return `<div class="stack" style="max-width:560px"><div class="spread"><h2>Organiser login</h2>${back}</div>
    <div class="panel stack">
      ${!loginMode() ? `<div class="notice">Organiser login is switched off, so this page isn't live yet. You're seeing it because you're the admin.</div>` : ""}
      <p>Enter the organiser code you were given.</p>
      <input type="text" id="org-code" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="e.g. K7RM2QXP" value="${esc(ORG.prefill || "")}" style="font-size:22px;letter-spacing:.12em;text-transform:uppercase">
      ${ORG.err ? `<div class="notice">${esc(ORG.err)}</div>` : ""}
      <div><button class="btn primary" data-act="org-login" ${ORG.busy ? "disabled" : ""}>${ORG.busy ? "Checking…" : "Log in"}</button></div>
      <p class="small muted">Just following a competition? You don't need a code: open the link the organiser sent you.</p>
      ${ORG_HELP.wa ? `<div class="stack org-need" style="gap:6px"><b>Need a code?</b><div class="row" style="align-items:center"><a class="btn" href="https://wa.me/${ORG_HELP.wa}" target="_blank" rel="noopener" style="color:inherit;text-decoration:none"><span>Message SN Pétanque on WhatsApp</span></a><span class="small muted" data-notr>${esc(ORG_HELP.show)}</span></div></div>` : ""}
    </div></div>`;
}
document.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.id === "org-code") { e.preventDefault(); document.querySelector('[data-act="org-login"]')?.click(); } });
// admin: organiser codes
function watchOrgCodes() {
  if (unsubOrgCodes || !isAdmin() || !FB) return;
  unsubOrgCodes = onSnapshot(query(collection(FB.db, "orgcodes"), limit(300)), s => { ORGCODES.list = s.docs.map(d => ({ code: d.id, ...d.data(), expiresAt: msOf(d.data().expiresAt), createdAt: msOf(d.data().createdAt) }));
    // codes made before orgcode-private have no id yet: give each one (the admin only; logged-in devices pick it up from orgcodes/{code})
    s.docs.filter(d => !d.data().id).forEach(d => updateDoc(d.ref, { id: newOrgId() }).catch(e => console.error(e)));
    if (S.overlayView) render(); }, e => { console.error(e); ORGCODES.list = []; });
}
async function makeOrgCode() {
  const label = (document.getElementById("org-label")?.value || "").trim().slice(0, 60);
  const code = newCode(); const now = Date.now(), never = document.getElementById("org-lasts")?.value === "never";
  try { await setDoc(doc(FB.db, "orgcodes", code), { label, id: newOrgId(), createdAt: new Date(now), expiresAt: new Date(never ? ORG_NEVER : now + ORG_DAYS * 864e5), revoked: false, by: AUTH.user.email || "" });
    ORGCODES.made = code; ORGCODES.label = ""; ORGCODES.never = false; toast(never ? `Code ${code} created. It never expires.` : `Code ${code} created, valid for ${ORG_DAYS} days.`); render(); } // i18n-ok: admin only
  catch (e) { console.error(e); toast("Couldn't create the code."); }
}
document.addEventListener("change", e => { if (e.target.id === "org-lasts") ORGCODES.never = e.target.value === "never"; }); // kept through a redraw
function orgAdminPanel() {
  watchOrgCodes();
  const list = (ORGCODES.list || []).slice().sort((a, b) => b.createdAt - a.createdAt); const now = Date.now();
  const state = c => c.revoked ? ["Revoked", ""] : neverEnds(c.expiresAt) ? ["Never expires", "playing"] : c.expiresAt > now ? [`${until(c.expiresAt)} left`, "playing"] : ["Expired", ""];
  return `<div class="panel stack" id="adm-org">
      <div class="spread"><h3>Organiser login</h3><span class="pill ${loginMode() ? "playing" : ""}">${loginMode() ? "Live" : "Off"}</span></div>
      <p class="muted">${loginMode() ? "Live: only organisers who log in with a code you give them can create competitions. Everyone else can follow competitions and view the examples. Open testing doesn't apply while this is on." : `Off: nothing changes for visitors (${SITE.openTesting ? "open testing applies" : "open testing is off"}). You can make codes now and test the login page at <a href="#login">#login</a> before going live.`}</p>
      <div><button class="btn ${loginMode() ? "" : "primary"}" data-act="organiser-login" data-on="${loginMode() ? "0" : "1"}">${loginMode() ? "Turn organiser login off" : "Make organiser login live"}</button></div>
      <h3 style="margin-top:8px">Organiser codes</h3>
      <p class="small muted" data-notr>A code works for ${ORG_DAYS} days from when you create it, or until you revoke it if you choose Never expires. Competitions are saved against the code, so the organiser sees them on any device they log in on. Give the organiser the code or the login link.</p>
      <div class="row" data-notr style="flex-wrap:wrap;gap:6px"><input type="text" id="org-label" placeholder="Who it's for, e.g. Bristol PC · Spring Triples" value="${esc(ORGCODES.label)}" style="max-width:320px"><select id="org-lasts" aria-label="How long the code lasts" style="width:auto"><option value="days">Lasts ${ORG_DAYS} days</option><option value="never" ${ORGCODES.never ? "selected" : ""}>Never expires</option></select><button class="btn primary" data-act="org-make">Create a code</button></div>
      ${ORGCODES.made ? `<div class="notice stack" style="gap:6px"><b>New code: <span data-notr style="letter-spacing:.12em">${esc(ORGCODES.made)}</span></b>${copyRow("org-link", "Login link", `${base()}#login.${ORGCODES.made}`, "Opens the organiser login with the code filled in.")}</div>` : ""}
      ${ORGCODES.list === null ? `<p class="small muted">Loading codes…</p>` : !list.length ? `<p class="small muted">No codes yet.</p>` : list.map(c => { const [st, cls] = state(c); return `<div class="erow">
        <div class="who"><b data-notr style="letter-spacing:.08em">${esc(c.code)}</b><span class="small muted"><span data-notr>${esc(c.label || "No label")}</span> · created ${when(c.createdAt)} · ${neverEnds(c.expiresAt) ? "never expires" : `${c.expiresAt > now ? "expires" : "expired"} ${when(c.expiresAt)}`} · ${Object.values(S.tournaments).filter(t => c.id && t.orgId === c.id).length} competitions</span>${noteText("codes", c.code)}</div>
        <span class="pill ${cls}">${st}</span>
        ${noteBtn("codes", c.code)}
        ${c.revoked ? `<button class="btn sm" data-act="org-restore" data-code="${esc(c.code)}">Restore</button>` : `${neverEnds(c.expiresAt) ? `<button class="btn sm" data-act="org-extend" data-code="${esc(c.code)}" data-exp="0">End in ${ORG_DAYS} days</button>` : `<button class="btn sm" data-act="org-extend" data-code="${esc(c.code)}" data-exp="${c.expiresAt}">+${ORG_DAYS} days</button><button class="btn sm" data-act="org-never" data-code="${esc(c.code)}">Never expires</button>`}<button class="btn sm danger" data-act="org-revoke" data-code="${esc(c.code)}">Revoke</button>`}
        ${noteEdit("codes", c.code)}</div>`; }).join("")}
    </div>`;
}
// admin: My game player codes (player-codes). playercodes/{code} = { id, name, at, revoked }; players/{pid} = { name, at }
let unsubPlayerCodes = null; const PCODES = { list: null, made: null, err: "" };
const newPlayerId = () => "p" + newOrgId().slice(1);
function watchPlayerCodes() {
  if (unsubPlayerCodes || !isAdmin() || !FB) return;
  unsubPlayerCodes = onSnapshot(query(collection(FB.db, "playercodes"), limit(500)), s => { PCODES.list = s.docs.map(d => ({ code: d.id, ...d.data() })); if (S.overlayView) render(); },
    e => { console.error(e); PCODES.list = []; });
}
async function makePlayerCode(old) {
  let name, id;
  if (old) { const c = (PCODES.list || []).find(x => x.code === old); if (!c) return; name = c.name; id = c.id; }
  else { name = (document.getElementById("pc-name")?.value || "").trim().slice(0, 40); if (!name) { PCODES.err = "Enter the player's name first."; render(); document.getElementById("pc-name")?.focus(); return; } id = newPlayerId(); }
  const code = newCode(), now = Date.now(), b = writeBatch(FB.db);
  b.set(doc(FB.db, "playercodes", code), { id, name, at: now, revoked: false });
  if (old) b.update(doc(FB.db, "playercodes", old), { revoked: true }); else b.set(doc(FB.db, "players", id), { name, at: now });
  try { await b.commit(); PCODES.made = { code, name }; PCODES.err = ""; if (!old) { const el = document.getElementById("pc-name"); if (el) el.value = ""; } render(); }
  catch (e) { console.error(e); toast("That change didn't save."); }
}
function playerAdminPanel() {
  watchPlayerCodes();
  const on = SITE.practice === true, list = (PCODES.list || []).slice().sort((a, b) => (b.at || 0) - (a.at || 0)), m = PCODES.made;
  const msg = m ? trAround("Your SN Pétanque player code is {x}. Open snpetanque.com/#practice and enter it to start your player profile.", m.code) : "";
  return `<div class="panel stack" id="adm-practice">
      <div class="spread"><h3>My game</h3><span class="pill ${on ? "playing" : ""}">${on ? "On" : "Off"}</span></div>
      <p class="muted">Players track their practice and build a player profile. Each player needs a player code from you.</p>
      <label class="chk"><input type="checkbox" data-act="pc-switch" ${on ? "checked" : ""}> My game is on</label>
      <div class="row" style="flex-wrap:wrap;gap:6px"><input id="pc-name" maxlength="40" autocomplete="off" placeholder="Player's name" aria-label="Player's name" style="max-width:320px;font-size:16px"><button class="btn primary" data-act="pc-make">Make a code</button></div>
      ${PCODES.err ? `<div class="notice" id="pc-err">${esc(PCODES.err)}</div>` : ""}
      ${m ? `<div class="notice stack" style="gap:8px" id="pc-made">
        <div>${trAround("Code for {x}:", `<b data-notr>${esc(m.name)}</b>`)}</div>
        <div data-notr style="font-size:28px;font-weight:700;letter-spacing:.14em" id="pc-made-code">${esc(m.code)}</div>
        <input type="hidden" id="pc-code-val" value="${esc(m.code)}">
        <div><button class="btn" data-act="copy" data-target="pc-code-val">Copy code</button></div>
        <textarea id="pc-msg" readonly rows="3" style="font-size:16px;width:100%;box-sizing:border-box">${msg}</textarea>
        <div><button class="btn" data-act="copy" data-target="pc-msg">Copy message</button></div></div>` : ""}
      <h3 style="margin-top:8px">Player codes</h3>
      ${PCODES.list === null ? `<p class="small muted">Loading…</p>` : !list.length ? `<p class="small muted">No player codes yet.</p>` : list.map(c => `<div class="erow">
        <div class="who"><b data-notr>${esc(c.name || "")}</b><span class="small muted"><span data-notr style="letter-spacing:.08em">${esc(c.code)}</span> · ${when(c.at)}</span></div>
        <span class="pill ${c.revoked ? "" : "playing"}">${c.revoked ? "Revoked" : "Active"}</span>
        ${c.revoked ? `<button class="btn sm" data-act="pc-restore" data-code="${esc(c.code)}">Restore</button>` : `<button class="btn sm danger" data-act="pc-revoke" data-code="${esc(c.code)}">Revoke</button><button class="btn sm" data-act="pc-new" data-code="${esc(c.code)}">New code</button>`}</div>`).join("")}
    </div>`;
}
document.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.id === "pc-name") { e.preventDefault(); document.querySelector('[data-act="pc-make"]')?.click(); } });

// My game page (my-game-page): this device's link to a player (playerdev/{uid} = { code, at }), checked once per page open:
// the device's own doc, then the code, then the profile. A refused profile read means the code was revoked or replaced.
const PRACTICE = { checked: false, loading: true, name: "", revoked: false, pid: "" };
async function practiceProfile(id) {
  try { const p = await getDocFromServer(doc(FB.db, "players", id)); PRACTICE.name = p.exists() ? p.data().name || "" : ""; PRACTICE.revoked = !p.exists(); PRACTICE.pid = p.exists() ? id : ""; }
  catch (e) { if (e?.code !== "permission-denied") throw e; PRACTICE.name = ""; PRACTICE.revoked = true; }
}
// My game opens fast (practice-fast-start): a phone with a copy of its hub (mygame-hub, kept by the page) knows its player
// already, so its link, the profile and the sessions are read together. Without one (or if that player turns out not to be
// this phone's any more): the link, then the code, then the profile and the sessions together. The web tests read the order.
const mgRead = (k, p) => { if (window.__CARREAU_EMULATOR) (window.__mgReads ||= []).push([k, "start", performance.now()]);
  return p.finally(() => { if (window.__CARREAU_EMULATOR) window.__mgReads.push([k, "end", performance.now()]); }); };
async function practiceCheck() {
  if (PRACTICE.checked || !FB || !AUTH.user) return; PRACTICE.checked = true;
  const uid = AUTH.user.uid, h = hubRead(), dev = () => mgRead("playerdev", getDocFromServer(doc(FB.db, "playerdev", uid)));
  try {
    let d = null;
    if (h && h.uid === uid) {
      [d] = await Promise.all([dev(), mgRead("players", practiceProfile(h.pid)), mgRead("sessions", watchSessions(h.pid))]);
      if (!d.exists()) { PRACTICE.name = ""; PRACTICE.pid = ""; PRACTICE.revoked = false; }
    }
    if (!d || (d.exists() && !PRACTICE.pid)) {
      if (!d) d = await dev();
      PRACTICE.revoked = false;
      if (d.exists()) {
        const c = await mgRead("playercodes", getDocFromServer(doc(FB.db, "playercodes", String(d.data().code || "-")))).catch(e => { if (mgNoAnswer(e)) throw e; return null; });
        if (c?.exists() && c.data().revoked !== true && c.data().id) await Promise.all([mgRead("players", practiceProfile(c.data().id)), mgRead("sessions", watchSessions(c.data().id))]); else PRACTICE.revoked = true;
      }
    }
    if (!PRACTICE.pid) S.practice.stopSessions();
  } catch (e) {
    console.warn("my game", e?.code || e);
    // the server couldn't be reached (practice-offline-open): that's no answer, not "not linked". The page keeps showing the
    // hub's copy (with "Offline"), or says it couldn't connect; this asks again when the phone is back online, or in 20 s.
    if (mgNoAnswer(e)) { PRACTICE.failed = "offline: " + (e?.code || e); PRACTICE.checked = false; clearTimeout(PRACTICE.retry); PRACTICE.retry = setTimeout(practiceCheck, 20000); S.practicePaint?.(); return; }
  }
  PRACTICE.failed = ""; PRACTICE.loading = false; S.practicePaint?.();
}
// a refusal or a missing document is an answer; anything else (unavailable, offline, a timeout) means the server wasn't reached
const mgNoAnswer = e => !["permission-denied", "not-found", "invalid-argument"].includes(e?.code);
addEventListener("online", () => { if (PRACTICE.failed && !PRACTICE.checked) practiceCheck(); });
// the player sessions are saved to: the checked one, or while the check couldn't reach the server, the hub's copy of it
const pidNow = () => PRACTICE.pid || (h => h && AUTH.user && h.uid === AUTH.user.uid ? h.pid : "")(hubRead());
// the linked player's sessions, newest first, live while My game is open (practice-chart); null until the first answer.
// Resolves once that first answer (or a refusal) is in.
function watchSessions(pid) {
  return new Promise(res => {
    if (PSESS.unsub && PSESS.pid === pid) { if (PSESS.list) res(); else PSESS.wait.push(res); return; }
    PSESS.unsub?.(); PSESS.pid = pid; PSESS.list = null; PSESS.wait = [res];
    const done = () => { const w = PSESS.wait; PSESS.wait = []; w.forEach(f => f()); if (PRACTICE.pid === pid) S.practicePaint?.(); };
    PSESS.unsub = onSnapshot(query(collection(FB.db, "players", pid, "sessions"), orderBy("at", "desc"), limit(200)), snap => {
      PSESS.list = snap.docs.map(d => { const x = d.data({ serverTimestamps: "estimate" }); return Object.assign(x, { id: d.id, at: x.at?.toMillis?.() || Date.now() }); }); done();
    }, e => { console.warn("my game sessions", e?.code || e); PSESS.list = []; done(); });
  });
}
S.practice = {
  state: () => { practiceCheck(); return { loading: !SITE.loaded || PRACTICE.loading, on: SITE.practice === true, name: PRACTICE.name, revoked: PRACTICE.revoked, pid: PRACTICE.pid, uid: AUTH.user?.uid || "", failed: PRACTICE.failed || "" }; },
  async link(code) {
    const fail = e => { const err = new Error("link"); err.code = e?.code === "permission-denied" || e?.code === "invalid-argument" ? "bad" : "net"; return err; };
    let c; try { c = await getDocFromServer(doc(FB.db, "playercodes", code)); } catch (e) { throw fail(e); }
    if (!c.exists() || c.data().revoked === true) throw fail({ code: "permission-denied" });
    try { await setDoc(doc(FB.db, "playerdev", AUTH.user.uid), { code, at: serverTimestamp() }); } catch (e) { throw fail(e); }
    try { await practiceProfile(c.data().id); } catch (e) { throw fail(e); }
  },
  async unlink() { await deleteDoc(doc(FB.db, "playerdev", AUTH.user.uid)); PRACTICE.name = ""; PRACTICE.revoked = false; PRACTICE.pid = ""; },
  // a finished practice session (practice-logger): players/{pid}/sessions/{sid}, written once. The id is made on the phone, so
  // saving again (after a reload, or when the first try did reach the server) finds the session there instead of a second copy.
  async save(d, sid) {
    const pid = pidNow(), ref = sid ? doc(FB.db, "players", pid, "sessions", sid) : doc(collection(FB.db, "players", pid, "sessions"));
    try { await setDoc(ref, Object.assign({}, d, { at: serverTimestamp() })); } // "at" is the server's time
    catch (e) { if (e?.code !== "permission-denied" || !(await getDocFromServer(ref).then(x => x.exists(), () => false))) throw e; }
    return { id: ref.id };
  },
  async del(sid) { await deleteDoc(doc(FB.db, "players", pidNow(), "sessions", sid)); },
  // the linked player's sessions, newest first, live while #practice is open (practice-chart); null until the first answer
  sessions() {
    if (!PRACTICE.pid || !FB) return [];
    if (!PSESS.unsub || PSESS.pid !== PRACTICE.pid) watchSessions(PRACTICE.pid);
    return PSESS.list;
  },
  stopSessions() { const w = PSESS.wait; PSESS.unsub?.(); PSESS.unsub = null; PSESS.list = null; PSESS.pid = ""; PSESS.wait = []; w.forEach(f => f()); }
};
const PSESS = { list: null, unsub: null, pid: "", wait: [] };

function watchRole() {
  unsubRole?.(); unsubRole = null; unsubCodes?.(); unsubCodes = null; unsubTeamCodes?.(); unsubTeamCodes = null; unsubLiveCode?.(); unsubLiveCode = null;
  if (!FB || !AUTH.user || !S.tid) return;
  const tid = S.tid;
  unsubRole = onSnapshot(doc(FB.db, "tournaments", tid, "members", AUTH.user.uid),
    d => { ROLE[tid] = d.exists() ? d.data().role : undefined; TEAM[tid] = d.exists() && d.data().role === "team" ? d.data().teamId : undefined; if (d.exists()) remember(tid); render(); watchCodes(tid);
      // a live desk link carries the stream code: phones with no role yet join as live desk helpers; organisers and teams keep what they have
      const pj = S.pendingLiveJoin; if (pj && pj.tid === tid) { S.pendingLiveJoin = null; if (!d.exists() && !isOwner(S.tournaments[tid]) && !isAdmin()) joinWithCode(tid, pj.code); } },
    () => { ROLE[tid] = undefined; render(); watchCodes(tid); });
}
function watchCodes(tid) {
  if (unsubCodes || tid !== S.tid) return;
  const t = S.tournaments[tid];
  // its organisers read the codes (the rules agree, canEdit): the device that made it, the admin, an organiser-link holder, and any
  // device logged in with the organiser code it was made with (org-link-second-device: a second phone had no organiser link)
  if (!(isOwner(t) || isAdmin() || ROLE[tid] === "edit" || byMyOrg(t))) return;
  unsubCodes = onSnapshot(doc(FB.db, "tournaments", tid, "private", "codes"), d => { if (d.exists()) { CODES[tid] = d.data(); render(); } }, () => {});
}
function restart() { if (!FB) return; startWatching(); watchRole(); renderFooter(); }
function renderFooter() { /* admin lives at #admin (the back end); nothing shown to guests */ }
const ADM = { filter: "all", q: "", creator: null, sel: new Set(), confirm: null, busy: "", names: {}, naming: null,
  notes: { codes: {}, comps: {} }, noting: null, noteDraft: "" }; // admin-notes: private notes on organiser codes and competitions
let unsubNames = null;
function watchNames() {
  if (unsubNames || !isAdmin()) return;
  unsubNames = onSnapshot(doc(FB.db, "config", "creators"), d => { ADM.names = d.exists() ? d.data() : {}; if (S.overlayView) render(); }, () => {});
}
const entriesOf = t => (t.entry === "melee" || t.entry === "shooting" ? (t.players || []) : (t.teams || [])).length;
function statusOf(t) {
  if (t.archived) return "Archived";
  if ((t.brackets || []).length) return "Knockout";
  if ((t.pools || []).length) return "Pools";
  if ((t.draws || []).length) return `Round ${(t.draws || []).length}`;
  return entriesOf(t) ? "Registration" : "Empty";
}
const when = ms => { if (!ms) return "–"; const d = new Date(ms); return d.toLocaleDateString(undefined, { day: "numeric", month: "short" }) + " " + d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" }); };
function creators(all) {
  const by = {};
  all.forEach(t => { const k = t.ownerUid || "unknown"; (by[k] = by[k] || { uid: k, list: [], first: Infinity, last: 0, device: "" }).list.push(t);
    const c = by[k]; c.first = Math.min(c.first, t.created || 0); c.last = Math.max(c.last, t.created || 0); if (t.device) c.device = t.device; });
  const list = Object.values(by).sort((x, y) => x.first - y.first);
  let n = 0; list.forEach(c => { c.label = ADM.names[c.uid] || (c.uid === AUTH.user?.uid ? "You (admin)" : c.uid === "unknown" ? "Unknown" : `Visitor ${++n}`); });
  return list;
}
/* ---------------- admin: usage and limits (Google Cloud Monitoring, read with the admin's own Google sign-in) ---------------- */
// Google only shares these figures with projects that have billing switched on (the Blaze plan). Blaze keeps the same free
// daily allowance; use above it is charged instead of the database stopping, so the panel also estimates the charge.
// It shows today's use against the free allowance, the last seven days, this month's estimated charge, how many devices are
// connected, and which competitions hold the most games. Figures come from Google's own monitoring (2–4 minutes behind) and
// need a short-lived "view monitoring data" permission granted at the click of a button.
const FREE = { reads: 50000, writes: 20000, deletes: 20000, storage: 1024 ** 3 };
// Google's standard list prices (US$ per 100,000 above the free allowance); the London region can differ slightly and the
// billing page has the exact amount
const PRICE = { reads: 0.03, writes: 0.09, deletes: 0.01 };
const dayCost = d => ["reads", "writes", "deletes"].reduce((a, k) => a + Math.max(0, (d[k] || 0) - FREE[k]) / 1e5 * PRICE[k], 0);
const fmtUsd = v => v == null ? "–" : `$${v < 0.005 ? "0.00" : v.toFixed(2)}`;
const MON_SCOPE = "https://www.googleapis.com/auth/monitoring.read";
const MON = {
  reads: ["firestore.googleapis.com/document/read_ops_count", "firestore.googleapis.com/document/read_count"],
  writes: ["firestore.googleapis.com/document/write_ops_count", "firestore.googleapis.com/document/write_count"],
  deletes: ["firestore.googleapis.com/document/delete_ops_count", "firestore.googleapis.com/document/delete_count"],
  live: ["firestore.googleapis.com/network/active_connections"],
};
const USAGE = { token: null, exp: 0, today: null, days: null, live: null, storage: null, at: 0, err: null, busy: false, timer: null, histAt: 0, types: {},
  games: null, counting: "", estimate: null, hist: null, monthStart: null, cost: null, errMsg: "" };
// start of the Pacific-time day containing d (Firestore's free limits reset then)
function ptMidnight(d = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" })
    .formatToParts(d).map(x => [x.type, x.value]));
  const off = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - Math.floor(d.getTime() / 1000) * 1000;
  return new Date(Date.UTC(+p.year, +p.month - 1, +p.day) - off);
}
const usageLive = () => !!USAGE.token && USAGE.exp > Date.now();
async function monGet(path, params) {
  const u = new URL(`https://monitoring.googleapis.com/v3/projects/${firebaseConfig.projectId}/${path}`);
  Object.entries(params).forEach(([k, v]) => u.searchParams.set(k, v));
  const r = await fetch(u, { headers: { Authorization: "Bearer " + USAGE.token } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const det = (j.error && j.error.details) || []; const reason = (det.find(d => d.reason) || {}).reason || (j.error && j.error.status) || "";
    throw Object.assign(new Error((j.error && j.error.message) || r.statusText || "request failed"), { status: r.status, reason });
  }
  return j;
}
// one metric, summed over all its series, as [{ t (end of each period), v }]
async function monSeries(kind, start, end, period, gauge) {
  const tries = USAGE.types[kind] ? [USAGE.types[kind]] : MON[kind];
  for (const type of tries) {
    const j = await monGet("timeSeries", { filter: `metric.type="${type}"`, "interval.startTime": start.toISOString(), "interval.endTime": end.toISOString(),
      "aggregation.alignmentPeriod": period + "s", "aggregation.perSeriesAligner": gauge ? "ALIGN_MEAN" : "ALIGN_SUM", "aggregation.crossSeriesReducer": "REDUCE_SUM" });
    const pts = (j.timeSeries || []).flatMap(ts => ts.points || []).map(p => ({ t: Date.parse(p.interval.endTime), v: +(p.value.int64Value ?? p.value.doubleValue ?? 0) }));
    if (pts.length || type === tries[tries.length - 1]) { if (pts.length) USAGE.types[kind] = type; return pts; }
  }
  return [];
}
// stored data: Google lists no storage metric for every project, so look for one once and otherwise estimate it
async function monStorage() {
  if (USAGE.types.storage === undefined) {
    const j = await monGet("metricDescriptors", { filter: 'metric.type = starts_with("firestore.googleapis.com/")' }).catch(() => ({}));
    const d = (j.metricDescriptors || []).find(m => /storage|bytes/i.test(m.type) && m.metricKind === "GAUGE" && /^(By|bytes)$/i.test(m.unit || ""));
    USAGE.types.storage = d ? d.type : null;
  }
  if (!USAGE.types.storage) return null;
  const now = new Date(); const j = await monGet("timeSeries", { filter: `metric.type="${USAGE.types.storage}"`, "interval.startTime": new Date(now - 6 * 3600e3).toISOString(), "interval.endTime": now.toISOString(),
    "aggregation.alignmentPeriod": "3600s", "aggregation.perSeriesAligner": "ALIGN_MAX", "aggregation.crossSeriesReducer": "REDUCE_SUM" });
  const pts = (j.timeSeries || []).flatMap(ts => ts.points || []).map(p => +(p.value.int64Value ?? p.value.doubleValue ?? 0));
  return pts.length ? pts[0] : null;
}
async function usageRefresh(full) {
  if (!usageLive() || USAGE.busy) return; USAGE.busy = true;
  try {
    const now = new Date(), today = ptMidnight(now);
    const sum = pts => pts.reduce((a, p) => a + p.v, 0);
    const [r, w, d, live] = await Promise.all([
      monSeries("reads", today, now, 60), monSeries("writes", today, now, 60), monSeries("deletes", today, now, 60),
      monSeries("live", new Date(now - 15 * 60e3), now, 60, true).catch(() => [])]);
    USAGE.today = { reads: sum(r), writes: sum(w), deletes: sum(d) };
    USAGE.live = live.length ? Math.round(live.sort((a, b) => b.t - a.t)[0].v) : null;
    if (full || !USAGE.hist || Date.now() - USAGE.histAt > 10 * 60e3) {
      // every Pacific-time day back to the first of this month (or a week, whichever is longer), hour by hour
      const pt = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit" }).formatToParts(now).map(x => [x.type, x.value]));
      const monthStart = ptMidnight(new Date(Date.UTC(+pt.year, +pt.month - 1, 1, 20)));
      const from = ptMidnight(new Date(Math.min(today.getTime() - 6 * 86400e3, monthStart.getTime()) + 12 * 3600e3));
      const [hr, hw, hd] = await Promise.all(["reads", "writes", "deletes"].map(k => from < today ? monSeries(k, from, today, 3600) : []));
      const hist = []; for (let st = from; st < today; st = ptMidnight(new Date(st.getTime() + 36 * 3600e3))) hist.push({ start: st, reads: 0, writes: 0, deletes: 0 });
      const put = (pts, k) => pts.forEach(p => { const day = ptMidnight(new Date(p.t - 1)).getTime(); const row = hist.find(x => x.start.getTime() === day); if (row) row[k] += p.v; });
      put(hr, "reads"); put(hw, "writes"); put(hd, "deletes");
      USAGE.hist = hist; USAGE.monthStart = monthStart; USAGE.histAt = Date.now();
      USAGE.storage = await monStorage().catch(() => null);
    }
    const all = [...USAGE.hist, Object.assign({ start: today }, USAGE.today)];
    USAGE.days = all.slice(-7);
    USAGE.cost = { today: dayCost(USAGE.today), month: all.filter(d => d.start >= USAGE.monthStart).reduce((a, d) => a + dayCost(d), 0) };
    USAGE.at = Date.now(); USAGE.err = null;
  } catch (e) {
    console.error(e);
    USAGE.err = e.status === 401 ? "expired" : /requires billing|BILLING_DISABLED/i.test(e.reason + " " + e.message) ? "billing"
      : /SERVICE_DISABLED|has not been used|is disabled/i.test(e.reason + " " + e.message) ? "api-off" : e.status === 403 ? "denied" : "failed";
    USAGE.errMsg = e.message || "";
    if (USAGE.err === "expired") USAGE.token = null;
  } finally { USAGE.busy = false; }
  if (S.overlayView) render();
}
function usageTimer(on) {
  clearInterval(USAGE.timer); USAGE.timer = null;
  if (on) USAGE.timer = setInterval(() => {
    if (!S.overlayView || !usageLive()) { if (!usageLive() && USAGE.token) { USAGE.token = null; USAGE.err = "expired"; if (S.overlayView) render(); } return; }
    if (document.visibilityState === "visible") usageRefresh();
  }, 60000);
}
async function usageConnect() {
  if (window.__testUsageToken) { USAGE.token = window.__testUsageToken; USAGE.exp = Date.now() + 55 * 60e3; }
  else {
    const p = new GoogleAuthProvider(); p.addScope(MON_SCOPE); p.setCustomParameters({ login_hint: AUTH.user.email });
    let res; try { res = await reauthenticateWithPopup(AUTH.user, p, browserPopupRedirectResolver); }
    catch (e) { if (!/popup-closed|cancelled-popup/.test(e?.code || "")) toast(e?.code === "auth/user-mismatch" ? "Choose the admin Google account to see usage." : "That didn't complete. Allow pop-ups for this site and try again."); return; }
    const cred = GoogleAuthProvider.credentialFromResult(res);
    if (!cred || !cred.accessToken) { toast("Google didn't grant access to the usage figures."); return; }
    USAGE.token = cred.accessToken; USAGE.exp = Date.now() + 55 * 60e3; // Google's access tokens last an hour
  }
  USAGE.err = null; render(); await usageRefresh(true); usageTimer(true);
}
// which competitions hold the most games: one count query per competition (about one read each)
async function usageCount() {
  const list = Object.values(S.tournaments); const out = []; let i = 0;
  const one = async t => { let n = null; try { n = (await getCountFromServer(collection(FB.db, "tournaments", t.id, "matches"))).data().count; } catch (e) { console.error(e); } out.push({ t, games: n }); USAGE.counting = `Counting… ${out.length} of ${list.length}`; if (S.overlayView) render(); };
  USAGE.counting = `Counting… 0 of ${list.length}`; render();
  const next = async () => { while (i < list.length) await one(list[i++]); };
  await Promise.all([next(), next(), next(), next()]);
  USAGE.games = out.sort((a, b) => (b.games || 0) - (a.games || 0)); USAGE.counting = "";
  // a rough size: competition records as stored, each game about 1.5 KB with its index entries, logos about 20 KB
  const comp = list.reduce((a, t) => a + JSON.stringify(t).length * 2, 0), games = out.reduce((a, x) => a + (x.games || 0), 0);
  USAGE.estimate = comp + games * 1500 + Object.keys(S.brand || {}).length * 20000;
  render();
}
const fmtN = n => n == null ? "–" : n.toLocaleString("en-GB");
const fmtB = b => b == null ? "–" : b < 1024 ** 2 ? `${Math.max(1, Math.round(b / 1024))} KB` : b < 1024 ** 3 ? `${(b / 1024 ** 2).toFixed(1)} MB` : `${(b / 1024 ** 3).toFixed(2)} GB`;
function meter(label, used, limit, note, fmt = fmtN) {
  const pct = used == null ? 0 : used / limit; const lvl = pct > 1 ? ["danger", "Above the free allowance, so the extra is charged"] : pct >= 0.8 ? ["danger", "Near the free allowance"] : pct >= 0.5 ? ["warn", "Getting close"] : ["ok", "Fine"];
  return `<div class="use-row"><div class="spread"><b>${label}</b><span class="small"><b>${fmt(used)}</b> of ${fmt(limit)}${note ? ` <span class="muted">· ${note}</span>` : ""}</span></div>
    <div class="use-bar" role="meter" aria-label="${label}" aria-valuemin="0" aria-valuemax="${limit}" aria-valuenow="${used || 0}"><i class="use-${lvl[0]}" style="width:${Math.min(100, Math.max(used ? 1 : 0, pct * 100)).toFixed(1)}%"></i></div>
    <span class="small use-lvl use-${lvl[0]}-t">${used == null ? "" : `${Math.round(pct * 100)}% · ${lvl[1]}`}</span></div>`;
}
function usagePanel() {
  const P = esc(firebaseConfig.projectId);
  const resetAt = new Date(ptMidnight().getTime() + 86400e3).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  const fixed = `<details class="use-fixed"><summary><b>What else runs the site</b></summary><ul class="small">
      <li><b>Firebase</b> (database and sign-in), Blaze plan: each day's first ${fmtN(FREE.reads)} reads, ${fmtN(FREE.writes)} writes and ${fmtN(FREE.deletes)} deletes and the first 1 GB stored cost nothing; anything above that is charged (estimated above when live usage is on). A budget alert in Google Cloud Billing emails you if spending passes the amount you set.</li>
      <li><b>GitHub Pages</b> (hosting snpetanque.com): free; site up to 1 GB, soft limit of 100 GB of downloads a month.</li>
      <li><b>GitHub Actions</b> (tests and publishing): free for a public repository.</li>
      <li><b>snpetanque.com</b>: domain name, paid yearly at GoDaddy (renewal date in your GoDaddy account).</li>
      <li>Fonts and the QR code generator are part of the site itself: no outside service, no cost.</li></ul>
      <div class="row"><a class="btn sm" href="https://console.firebase.google.com/project/${P}/usage" target="_blank" rel="noopener">Firebase usage and billing</a>
        <a class="btn sm" href="https://console.cloud.google.com/billing/linkedaccount?project=${P}" target="_blank" rel="noopener">Google Cloud billing</a></div></details>`;
  const biggest = `<div class="stack" style="gap:6px"><b>Biggest competitions</b>
      ${USAGE.games ? `${USAGE.games.length ? `<div class="tw"><table class="use-days"><thead><tr><th>Competition</th><th class="n">Games</th><th class="n">Entries</th><th>Made</th></tr></thead><tbody>
        ${USAGE.games.slice(0, 10).map(x => `<tr><td data-notr>${esc(x.t.name || "Untitled")}${x.t.listed ? ` <span class="pill">Example</span>` : ""}</td><td class="n">${fmtN(x.games)}</td><td class="n">${fmtN(entriesOf(x.t))}</td><td class="small">${x.t.created ? new Date(x.t.created).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : ""}</td></tr>`).join("")}</tbody></table></div>` : ""}
        <span class="small muted">${USAGE.games.length} competition${USAGE.games.length === 1 ? "" : "s"}, ${fmtN(USAGE.games.reduce((a, x) => a + (x.games || 0), 0))} game${USAGE.games.reduce((a, x) => a + (x.games || 0), 0) === 1 ? "" : "s"} in all.${USAGE.estimate != null && !(usageLive() && !USAGE.err) ? ` Stored data roughly ${fmtB(USAGE.estimate)} of the free 1 GB.` : ""}</span>`
      : `<span class="small muted">Counts the games in every competition: about one read each (${fmtN(Object.keys(S.tournaments).length)} reads now).</span>`}
      <div>${USAGE.counting ? `<span class="small muted">${esc(USAGE.counting)}</span>` : `<button class="btn sm" data-act="adm-usage-count">${USAGE.games ? "Count again" : "Count games"}</button>`}</div></div>`;
  const foot = biggest + fixed;
  const head = `<div class="spread"><h3>Usage and limits</h3>${usageLive() && USAGE.at && !USAGE.err ? `<span class="pill playing">Live</span>` : ""}</div>`;
  const wrap = body => `<div class="panel stack" id="adm-usage">${head}${body}${foot}</div>`;
  if (!usageLive()) {
    const why = USAGE.err === "expired" ? `<div class="notice">The hour's access ran out. Show live usage again to carry on.</div>` : "";
    return wrap(`${why}<p class="muted">See today's database reads, writes and deletes against the free daily allowance, the last 7 days, this month's estimated charge, and how many devices are connected now. The figures come from Google and run 2–4 minutes behind. Google asks you once an hour to let this page view the project's monitoring data.</p>
      <div><button class="btn primary" data-act="adm-usage-connect">Show live usage</button></div>`);
  }
  const msg = USAGE.errMsg ? `<span class="small muted">Google said: ${esc(USAGE.errMsg.slice(0, 200))}</span>` : "";
  if (USAGE.err === "billing") return wrap(`<div class="notice stack" style="gap:8px"><b>Billing needs to be on</b><span>Google only shares live usage figures with projects on the Blaze (pay as you go) plan. Upgrade in Firebase (Usage and billing → Modify plan), wait a few minutes, then try again. Blaze keeps the same free daily allowance.</span>
      <div class="row"><a class="btn sm primary" href="https://console.firebase.google.com/project/${P}/usage/details" target="_blank" rel="noopener">Open Firebase billing</a><button class="btn sm" data-act="adm-usage-refresh">Try again</button></div>${msg}</div>`);
  if (USAGE.err === "api-off") return wrap(`<div class="notice stack" style="gap:8px"><b>One switch to turn on first</b><span>Google's monitoring service (Cloud Monitoring API) is off for this project. Turn it on once, wait a minute, then try again.</span>
      <div class="row"><a class="btn sm primary" href="https://console.cloud.google.com/apis/library/monitoring.googleapis.com?project=${P}" target="_blank" rel="noopener">Open Google Cloud to turn it on</a><button class="btn sm" data-act="adm-usage-refresh">Try again</button></div>${msg}</div>`);
  if (USAGE.err === "denied" || USAGE.err === "failed") return wrap(`<div class="notice stack" style="gap:6px"><span>${USAGE.err === "denied" ? "Google refused access to the usage figures for this account." : "The usage figures couldn't be fetched just now."} <button class="btn sm" data-act="adm-usage-refresh">Try again</button></span>${msg}</div>`);
  const T0 = USAGE.today || {}; const days = USAGE.days || [];
  const wd = d => d.start.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", timeZone: "America/Los_Angeles" });
  const cell = (v, lim) => `<td class="n"><span class="use-cell"><span>${fmtN(v)}</span><b title="${Math.round((v || 0) / lim * 100)}% of the free daily allowance"><i style="width:${Math.min(100, (v || 0) / lim * 100).toFixed(1)}%"></i></b></span></td>`;
  const C = USAGE.cost;
  const stored = USAGE.storage != null ? { v: USAGE.storage, note: "" } : USAGE.estimate != null ? { v: USAGE.estimate, note: "rough estimate" } : null;
  return wrap(`<p class="small muted">Today so far (the free allowance resets at ${resetAt} your time). ${USAGE.at ? `Updated ${new Date(USAGE.at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}; Google's figures run 2–4 minutes behind.` : "Loading…"}${USAGE.live != null ? ` <b>${fmtN(USAGE.live)}</b> device${USAGE.live === 1 ? "" : "s"} connected now.` : ""}</p>
    ${meter("Reads", T0.reads, FREE.reads)}${meter("Writes", T0.writes, FREE.writes)}${meter("Deletes", T0.deletes, FREE.deletes)}
    ${stored ? meter("Stored data", stored.v, FREE.storage, stored.note, fmtB) : ""}
    ${C ? `<div class="spread use-cost"><span><b>Estimated charge</b> <span class="small muted">approximate, at Google's US-dollar list prices, before VAT</span></span><span>Today <b>${fmtUsd(C.today)}</b> · this month <b>${fmtUsd(C.month)}</b></span></div>` : ""}
    ${days.length ? `<div class="tw"><table class="use-days use-week"><caption class="small muted" style="text-align:left">Last 7 days (Pacific-time days, as Google counts them); each bar is the share of that day's free allowance</caption>
      <thead><tr><th>Day</th><th class="n">Reads</th><th class="n">Writes</th><th class="n">Deletes</th><th class="n">Charge</th></tr></thead>
      <tbody>${days.map((d, i) => `<tr><td>${i === days.length - 1 ? "Today" : wd(d)}</td>${cell(d.reads, FREE.reads)}${cell(d.writes, FREE.writes)}${cell(d.deletes, FREE.deletes)}<td class="n">${fmtUsd(dayCost(d))}</td></tr>`).join("")}</tbody></table></div>` : ""}
    <div class="row"><button class="btn sm" data-act="adm-usage-refresh" ${USAGE.busy ? "disabled" : ""}>Refresh now</button>
      <a class="btn sm" href="https://console.firebase.google.com/project/${P}/firestore/usage" target="_blank" rel="noopener">Firebase usage page</a></div>`);
}
// search ignores accents and capitals, folded as the picker does (hofNorm in the page): "melee" finds "Mêlée du jeudi"
const fold = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
function adminView() {
  if (isAdmin()) { watchNames(); watchNotes(); }
  const all = Object.values(S.tournaments);
  const cs = creators(all); const cOf = Object.fromEntries(cs.map(c => [c.uid, c]));
  const counts = { all: all.length, examples: all.filter(t => t.listed).length, visitors: all.filter(t => !t.listed).length, empty: all.filter(t => !t.listed && !entriesOf(t)).length, archived: all.filter(t => t.archived).length };
  const q = fold(ADM.q.trim());
  const shown = all.filter(t => (ADM.filter === "all" || (ADM.filter === "examples" && t.listed) || (ADM.filter === "visitors" && !t.listed) || (ADM.filter === "empty" && !t.listed && !entriesOf(t)) || (ADM.filter === "archived" && t.archived))
    && (!ADM.creator || (t.ownerUid || "unknown") === ADM.creator) && (!q || compSearch(t).includes(q)))
    .sort((x, y) => (!!y.listed - !!x.listed) || (y.created || 0) - (x.created || 0));
  [...ADM.sel].forEach(id => { if (!S.tournaments[id]) ADM.sel.delete(id); });
  const nSel = ADM.sel.size; const allShownSel = shown.length && shown.every(t => ADM.sel.has(t.id));
  const chip = (k, label) => `<button type="button" class="btn sm ${ADM.filter === k ? "primary" : ""}" data-act="adm-filter" data-k="${k}">${label} <span class="small">${counts[k]}</span></button>`;
  return `<div class="stack" style="max-width:900px">
    <div class="spread"><h2>Admin back end</h2><button class="btn sm" data-act="admin-exit">Back to competitions</button></div>
    ${!isAdmin() ? `<div class="panel stack"><p>Sign in with the admin Google account to change site settings.</p><div><button class="btn primary" data-act="admin-in">Sign in with Google</button></div></div>` : `
    <div class="panel spread"><span class="muted">Signed in as ${esc(AUTH.user.email)}</span><button class="btn sm ghost" data-act="admin-out">Sign out</button></div>
    <div class="panel stack">
      <div class="spread"><h3>Open testing</h3><span class="pill ${SITE.openTesting ? "playing" : ""}">${SITE.openTesting ? "On" : "Off"}</span></div>
      <p class="muted">${SITE.openTesting ? "Everyone can run every competition (beta testing). Spectator and organiser links are switched off." : "Off: spectators see the draw, results, standings and big screen; organisers use their organiser link or code."}</p>
      <div><button class="btn ${SITE.openTesting ? "" : "primary"}" data-act="open-testing" data-on="${SITE.openTesting ? "0" : "1"}">${SITE.openTesting ? "Turn open testing off" : "Turn open testing on"}</button></div>
    </div>
    ${orgAdminPanel()}
    ${playerAdminPanel()}
    <div class="panel stack">
      <div class="spread"><h3>Team score entry <span class="small muted">beta</span></h3><span class="pill ${SITE.teamScoring ? "playing" : ""}">${SITE.teamScoring === true ? "Everyone" : SITE.teamScoring === "admin" ? "Admin only" : "Off"}</span></div>
      <p class="muted">${SITE.teamScoring === true ? "Every organiser can choose, in a competition's Setup, to let teams enter scores on their phones with the other team confirming." : SITE.teamScoring === "admin" ? "Only you see the Score entry choice in Setup (on any competition you open while signed in here). Teams can only submit scores on competitions you switched on; other organisers can't turn it on." : "Hidden from everyone. Each team gets a link; the other team confirms the score; disputes come to the organiser."}</p>
      <div class="seg" role="group" aria-label="Team score entry">${[["off", "Off"], ["admin", "Admin only"], ["all", "Everyone"]].map(([m, l]) => `<button type="button" data-act="team-scoring" data-mode="${m}" aria-pressed="${(SITE.teamScoring === true ? "all" : SITE.teamScoring === "admin" ? "admin" : "off") === m}">${l}</button>`).join("")}</div>
    </div>
    <div class="panel stack">
      <div class="spread"><h3>Streaming <span class="small muted">beta</span></h3><span class="pill ${SITE.streaming ? "playing" : ""}">${SITE.streaming === true ? "Everyone" : SITE.streaming === "admin" ? "Admin only" : "Off"}</span></div>
      <p class="muted">Everything to do with streaming: the Stream a game card on the start screen, the Stream tab in competitions (stand-alone streams, and the competition's own games with overlays and live desks fed by its scores) and the streaming guide. ${SITE.streaming === true ? "Currently on for everyone." : SITE.streaming === "admin" ? "Currently only you see it." : "Currently off for everyone: the card, the tab and the guide are hidden (competitions show a Big screen tab instead), open overlays go blank, and the rules refuse new streams and live-score writes."}</p>
      <div class="seg" role="group" aria-label="Streaming">${[["off", "Off"], ["admin", "Admin only"], ["all", "Everyone"]].map(([m, l]) => `<button type="button" data-act="streaming-mode" data-mode="${m}" aria-pressed="${(SITE.streaming === true ? "all" : SITE.streaming === "admin" ? "admin" : "off") === m}">${l}</button>`).join("")}</div>
    </div>
    <div class="panel stack" id="adm-cal-entry">
      <div class="spread"><h3>Season Calendar online entry</h3><span class="pill ${SITE.calendarEntry ? "playing" : ""}">${SITE.calendarEntry === true ? "Everyone" : SITE.calendarEntry === "admin" ? "Admin only" : "Off"}</span></div>
      <p class="muted">Players enter a competition from its Season Calendar listing and see whether they have a place. ${SITE.calendarEntry === true ? "Currently on for everyone." : SITE.calendarEntry === "admin" ? "Currently only you see it." : "Currently hidden, and the rules refuse entries."}</p>
      <div class="seg" role="group" aria-label="Season Calendar online entry">${[["off", "Off"], ["admin", "Admin only"], ["all", "Everyone"]].map(([m, l]) => `<button type="button" data-act="cal-entry-mode" data-mode="${m}" aria-pressed="${(SITE.calendarEntry === true ? "all" : SITE.calendarEntry === "admin" ? "admin" : "off") === m}">${l}</button>`).join("")}</div>
    </div>
    ${usagePanel()}
    ${cleanupPanel()}
    <div class="panel stack" style="gap:6px" id="adm-creators">
      <h3>Who's creating <span class="muted small">${cs.length}</span></h3>
      <p class="small muted">Visitors don't sign in, so each device is one creator. Give them a nickname once you know who they are. Nicknames are only visible to you.</p>
      ${cs.map(c => `<div class="erow"><div class="who"><b>${esc(c.label)}</b><span class="small muted">${esc(c.device || "Device not recorded")} · ${c.list.length} competition${c.list.length === 1 ? "" : "s"} · last ${when(c.last)}</span></div>
        ${ADM.naming === c.uid ? `<input id="adm-name" data-uid="${esc(c.uid)}" value="${esc(ADM.names[c.uid] || "")}" placeholder="Nickname" style="max-width:180px"><button class="btn sm primary" data-act="adm-name-save" data-uid="${esc(c.uid)}">Save</button>`
          : c.uid !== "unknown" ? `<button class="btn sm ghost" data-act="adm-name" data-uid="${esc(c.uid)}">${ADM.names[c.uid] ? "Rename" : "Nickname"}</button>` : ""}
        <button class="btn sm ${ADM.creator === c.uid ? "primary" : ""}" data-act="adm-creator" data-uid="${esc(c.uid)}">${ADM.creator === c.uid ? "Showing ✓" : "Show theirs"}</button></div>`).join("")}
    </div>
    <div class="panel stack" style="gap:8px" id="adm-comps">
      <h3>Competitions</h3>
      <p class="small muted">Visitors only see the competitions they created on their own device, plus the examples (view-only). Your own competition menu shows just yours and the examples; everything else is managed here.</p>
      <div class="row" style="flex-wrap:wrap;gap:6px">${chip("all", "All")}${chip("visitors", "Visitors'")}${chip("empty", "Empty")}${chip("examples", "Examples")}${chip("archived", "Archived")}</div>
      <div class="row" style="flex-wrap:wrap;gap:6px;align-items:center">
        <input id="adm-q" type="search" placeholder="Search by name or note" value="${esc(ADM.q)}" style="max-width:220px">
        ${ADM.creator ? `<span class="pill">Creator: ${esc(cOf[ADM.creator]?.label || "?")} <button class="btn sm ghost" data-act="adm-creator" data-uid="${esc(ADM.creator)}" aria-label="Clear creator filter">✕</button></span>` : ""}
        <span class="muted small" id="adm-count">${shown.length} shown</span>
      </div>
      <div class="row" style="flex-wrap:wrap;gap:6px;align-items:center">
        <label class="chk"><input type="checkbox" data-act="adm-sel-all" ${allShownSel ? "checked" : ""}> Select all shown</label>
        ${nSel ? `<span class="small"><b>${nSel}</b> selected</span>
          ${ADM.confirm === "bulk-del" ? `<span class="err">Delete ${nSel} competition${nSel === 1 ? "" : "s"} and all their results for good?</span><button class="btn sm danger" data-act="adm-bulk-del-yes">Yes, delete</button><button class="btn sm" data-act="adm-bulk-cancel">Cancel</button>`
            : `<button class="btn sm danger" data-act="adm-bulk-del">Delete selected</button><button class="btn sm" data-act="adm-bulk-arch">Archive selected</button><button class="btn sm ghost" data-act="adm-sel-none">Clear</button>`}` : ""}
        ${ADM.busy ? `<span class="small muted">${esc(ADM.busy)}</span>` : ""}
      </div>
      <div>${shown.map(t => { const c = cOf[t.ownerUid || "unknown"]; return `<div class="erow" data-name="${esc(compSearch(t))}">
        <input type="checkbox" data-act="adm-sel" data-id="${t.id}" ${ADM.sel.has(t.id) ? "checked" : ""} aria-label="Select ${esc(t.name)}">
        <div class="who"><b>${esc(t.name)}</b><span class="small muted">${esc(c?.label || "Unknown")} · created ${when(t.created)}${t.updated ? ` · changed ${when(t.updated)}` : ""} · ${entriesOf(t)} ${t.entry === "melee" || t.entry === "shooting" ? "players" : "teams"}</span>${noteText("comps", t.id)}</div>
        <span class="pill ${statusOf(t) === "Empty" ? "" : "playing"}">${statusOf(t)}</span>
        ${t.listed ? `<span class="pill">Example</span>` : ""}
        ${t.archived ? `<button class="btn sm" data-act="admin-restore" data-id="${t.id}">Restore</button>` : ""}
        <button class="btn sm ${t.listed ? "primary" : ""}" data-act="admin-example" data-id="${t.id}" title="Examples are shown to every visitor, view only">${t.listed ? "Example ✓" : "Make example"}</button>
        ${noteBtn("comps", t.id)}
        <a class="btn sm" href="#${t.id}" data-act="admin-exit">Open</a>
        ${S.adminConfirm === t.id ? `<button class="btn sm danger" data-act="admin-del-yes" data-id="${t.id}">Confirm delete</button>` : `<button class="btn sm danger" data-act="admin-del" data-id="${t.id}">Delete</button>`}
        ${noteEdit("comps", t.id)}</div>`; }).join("") || `<p class="muted">Nothing matches.</p>`}</div>
    </div>`}
  </div>`;
}
/* ---------------- admin: clean-up of abandoned competitions ----------------
   A competition is abandoned when it has no teams or players, nothing drawn, and nobody has changed it for
   CLEAN_DAYS days. Examples and run-through templates are never touched. The site has no server code, so the
   clean-up runs from the admin's screen: a "Delete" button in #admin, and (switch config/site.cleanupAuto) on its
   own each time the admin opens #admin. Each one is re-read from the server first, so a stale offline copy can
   never delete a competition someone has since filled in. */
const CLEAN_DAYS = 7, DAY_MS = 864e5;
const CLEAN = { confirm: false, busy: "", ran: false, open: false, cal: null, calLoading: false };
const lastTouched = t => Math.max(t.updated || 0, t.created || 0);
// local date as "YYYY-MM-DD", the same form as t.date
const localDay = ms => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const isAbandoned = (t, now = Date.now()) => !!t && !t.listed && !t.example && !t.template && !entriesOf(t)
  && !(t.draws || []).length && !(t.pools || []).length && !(t.brackets || []).length && !(t.clubFix || []).length
  && !(t.date && t.date >= localDay(now)) // set up early for a day still to come: kept however long it waits
  && lastTouched(t) > 0 && now - lastTouched(t) >= CLEAN_DAYS * DAY_MS;
const abandoned = () => Object.values(S.tournaments).filter(t => isAbandoned(t)).sort((x, y) => lastTouched(x) - lastTouched(y));
// Season Calendar listings (hidden ones too) dated more than CAL_KEEP_DAYS days ago go with their entries and contact
// details, as the privacy section promises; a competition's listing goes, the competition stays (its own rules above)
const CAL_KEEP_DAYS = 30;
const oldCal = (all, now = Date.now()) => { const cut = localDay(now - CAL_KEEP_DAYS * DAY_MS);
  return all.filter(L => typeof L.date === "string" && /^\d{4}-\d\d-\d\d$/.test(L.date) && L.date < cut); };
// the count for the panel, read when #admin opens (CLEAN.cal: null = not read yet)
function calOldLoad() {
  if (CLEAN.calLoading || !isAdmin() || !S.store?.listAllCal) return;
  CLEAN.calLoading = true;
  S.store.listAllCal().then(all => { CLEAN.cal = oldCal(all).length; }, e => { console.error(e); CLEAN.cal = 0; })
    .finally(() => { CLEAN.calLoading = false; render(); });
}
async function runCleanup(auto) {
  if (!isAdmin() || CLEAN.busy) return;
  const ids = abandoned().map(t => t.id);
  let cal = []; try { cal = oldCal(await S.store.listAllCal()).map(L => L.cid); } catch (e) { console.error(e); }
  if (!ids.length && !cal.length) { CLEAN.cal = 0; if (!auto) toast("Nothing to tidy."); return; }
  const total = ids.length + cal.length;
  let ok = 0, kept = 0, failed = 0, calOk = 0; CLEAN.busy = `Tidying… 0 of ${total}`; render();
  const one = async id => {
    try {
      const d = await getDocFromServer(doc(FB.db, "tournaments", id)); // the server's copy, not the offline cache
      if (!d.exists()) { delete S.tournaments[id]; }
      else if (!isAbandoned(d.data())) kept++;
      else { await S.store.deleteTournament(id); delete S.tournaments[id]; ADM.sel.delete(id); if (S.tid === id) S.tid = null; ok++; }
    } catch (e) { console.error(e); failed++; }
    CLEAN.busy = `Tidying… ${ok + kept + failed + calOk} of ${total}`; render();
  };
  const queue = ids.slice(); await Promise.all(Array.from({ length: Math.min(4, ids.length) }, async () => { while (queue.length) await one(queue.shift()); }));
  for (const cid of cal) {
    try { await S.store.purgeCal(cid); calOk++; } catch (e) { console.error(e); failed++; }
    CLEAN.busy = `Tidying… ${ok + kept + failed + calOk} of ${total}`; render();
  }
  CLEAN.busy = ""; CLEAN.cal = cal.length - calOk;
  try { await setDoc(doc(FB.db, "config", "site"), { cleanupLast: { at: Date.now(), deleted: ok, cal: calOk, auto: !!auto }, updated: Date.now() }, { merge: true }); } catch (e) { console.error(e); }
  render();
  const done = [ids.length || !cal.length ? `${ok} empty competition${ok === 1 ? "" : "s"} deleted.${kept ? ` ${kept} kept (changed since).` : ""}` : "",
    cal.length ? `${calOk} old Season Calendar listing${calOk === 1 ? "" : "s"} deleted.` : ""].filter(Boolean).join(" ");
  if (ok || calOk || failed || !auto) toast(failed ? `${done} ${failed} didn't go. Check your connection and try again.` : `${auto ? "Clean-up: " : ""}${done}`);
}
// automatic: once per visit to #admin, after the site settings and the full competition list have arrived
function autoCleanup() {
  if (S.overlayView !== adminView) { CLEAN.ran = false; return; }
  if (CLEAN.ran || !SITE.loaded || !SITE.cleanupAuto || !isAdmin() || !S.fullList) return;
  CLEAN.ran = true; runCleanup(true);
}
async function cleanupAction(act, a) {
  if (act === "adm-clean-auto") { const on = a.dataset.on === "1";
    try { await setDoc(doc(FB.db, "config", "site"), { cleanupAuto: on, updated: Date.now() }, { merge: true }); toast(on ? "Automatic clean-up is on." : "Automatic clean-up is off."); }
    catch (e) { console.error(e); toast("That change didn't save. Check your connection and try again."); } return; }
  if (act === "adm-clean-list") { CLEAN.open = !CLEAN.open; render(); return; }
  if (act === "adm-clean") { CLEAN.confirm = true; render(); return; }
  if (act === "adm-clean-cancel") { CLEAN.confirm = false; render(); return; }
  if (act === "adm-clean-yes") { CLEAN.confirm = false; await runCleanup(false); }
}
function cleanupPanel() {
  const list = abandoned(), n = list.length, L = SITE.cleanupLast;
  if (CLEAN.cal === null) calOldLoad(); const c = CLEAN.cal || 0;
  const what = [n ? `${n} empty competition${n === 1 ? "" : "s"}` : "", c ? `${c} old Season Calendar listing${c === 1 ? "" : "s"}` : ""].filter(Boolean).join(" and ");
  const day = t => t.date ? `· ${new Date(t.date + "T12:00").toLocaleDateString(LOCALES[I18N.lang], { day: "numeric", month: "short", year: "numeric" })} ` : "";
  const ago = t => { const d = Math.floor((Date.now() - lastTouched(t)) / DAY_MS); return `${d} day${d === 1 ? "" : "s"}`; };
  return `<div class="panel stack" id="adm-clean">
    <div class="spread"><h3>Clean-up</h3><span class="pill ${SITE.cleanupAuto ? "playing" : ""}">${SITE.cleanupAuto ? "Automatic" : "Manual"}</span></div>
    <p class="muted">Competitions with no teams or players, nothing drawn, and no changes for ${CLEAN_DAYS} days are deleted with their settings and codes. Examples and run-through templates are never touched.
      ${SITE.cleanupAuto ? "Automatic is on: they're deleted each time you open this page." : "Automatic is off: nothing is deleted until you press the button."}</p>
    <div class="seg" role="group" aria-label="Automatic clean-up">${[["0", "Manual"], ["1", "Automatic"]].map(([v, l]) => `<button type="button" data-act="adm-clean-auto" data-on="${v}" aria-pressed="${(SITE.cleanupAuto ? "1" : "0") === v}">${l}</button>`).join("")}</div>
    <div class="row" style="flex-wrap:wrap;gap:6px;align-items:center" id="adm-clean-now">
      ${CLEAN.busy ? `<span class="small muted">${esc(CLEAN.busy)}</span>`
        : !n && !c ? `<span class="small muted">Nothing to tidy right now.</span>`
        : CLEAN.confirm ? `<span class="err">Delete ${what} for good?</span><button class="btn sm danger" data-act="adm-clean-yes">Yes, delete</button><button class="btn sm" data-act="adm-clean-cancel">Cancel</button>`
        : !n ? `<button class="btn sm danger" data-act="adm-clean">Delete now</button>`
        : `<span><b>${n}</b> ready to delete</span><button class="btn sm danger" data-act="adm-clean">Delete ${n} now</button><button class="btn sm ghost" data-act="adm-clean-list" aria-expanded="${CLEAN.open}">${CLEAN.open ? "Hide list" : "Show list"}</button>`}
    </div>
    ${c && !CLEAN.busy ? `<p class="small" id="adm-clean-cal" style="margin:0">Season Calendar: ${c} listings from more than ${CAL_KEEP_DAYS} days ago, with their entries and contact details</p>` : ""}
    ${n && CLEAN.open && !CLEAN.busy ? `<ul class="small" id="adm-clean-list" style="margin:0;padding-left:18px">${list.slice(0, 50).map(t => `<li><span data-notr>${esc(t.name || "Untitled")}</span> <span class="muted">${esc(day(t))}· untouched ${ago(t)}${t.archived ? " · archived" : ""}</span></li>`).join("")}${n > 50 ? `<li class="muted">and ${n - 50} more</li>` : ""}</ul>` : ""}
    ${L ? `<p class="small muted" id="adm-clean-last">Last clean-up ${esc(when(L.at))}: ${L.deleted} deleted${L.auto ? " (automatic)" : ""}.${L.cal ? ` ${L.cal} old Season Calendar listing${L.cal === 1 ? "" : "s"} deleted.` : ""}</p>` : ""}
  </div>`;
}
/* ---------------- admin: private notes on organiser codes and competitions (admin-notes) ----------------
   The admin hands out organiser codes and organiser links, and writes down who has each one. The notes live in config/notes,
   { codes: { <code>: text }, comps: { <competition id>: text } }, which only the admin can read or write (firestore.rules:
   everything in config but config/site is the admin's). They're kept out of orgcodes/{code}, which the code's holder can read. */
const NOTE_MAX = 300, NOTE_KINDS = ["codes", "comps"];
let unsubNotes = null;
function watchNotes() {
  if (unsubNotes || !isAdmin() || !FB) return;
  unsubNotes = onSnapshot(doc(FB.db, "config", "notes"), d => { const n = d.exists() ? d.data() : {}; ADM.notes = { codes: n.codes || {}, comps: n.comps || {} }; if (S.overlayView) render(); }, () => {});
}
const noteOf = (k, id) => (ADM.notes[k] || {})[id] || "";
// the competitions search looks at the name and the note, accents and capitals folded
const compSearch = t => fold(`${t.name || ""}\n${noteOf("comps", t.id)}`);
// the note under the row's details (inside .who, where every <b> is a block, so none here)
const noteText = (k, id) => { const v = noteOf(k, id); return v ? `<span class="small adm-note" style="display:block;margin-top:2px;white-space:pre-wrap;overflow-wrap:anywhere"><span class="muted">Note:</span> <span data-notr>${esc(v)}</span></span>` : ""; };
const noteBtn = (k, id) => ADM.noting === `${k}:${id}` ? "" : `<button class="btn sm ghost" data-act="adm-note" data-k="${k}" data-id="${esc(id)}">${noteOf(k, id) ? "Edit note" : "Add note"}</button>`;
// the box, on its own line at the foot of the row; what's typed (ADM.noteDraft) survives a redraw while it's open
function noteEdit(k, id) {
  if (ADM.noting !== `${k}:${id}`) return "";
  const ph = k === "codes" ? "Who has this code, e.g. club secretary, Bristol PC · sent on WhatsApp" : "Who has the organiser link, e.g. club secretary, Bristol PC · sent on WhatsApp";
  return `<div class="stack adm-note-edit" style="flex:1 1 100%;gap:6px">
      <textarea id="adm-note" rows="2" maxlength="${NOTE_MAX}" aria-label="Note" placeholder="${ph}" style="min-height:64px">${esc(ADM.noteDraft)}</textarea>
      <div class="row" style="flex-wrap:wrap;gap:6px;align-items:center"><button class="btn sm primary" data-act="adm-note-save" data-k="${k}" data-id="${esc(id)}">Save note</button><button class="btn sm" data-act="adm-note-cancel">Cancel</button><span class="small muted">Only you see notes.</span></div></div>`;
}
async function noteAction(act, a) {
  if (act === "adm-note") { const k = a.dataset.k, id = a.dataset.id; if (!NOTE_KINDS.includes(k)) return;
    ADM.noting = `${k}:${id}`; ADM.noteDraft = noteOf(k, id); render();
    setTimeout(() => { const el = document.getElementById("adm-note"); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } }, 0); return; }
  if (act === "adm-note-cancel") { ADM.noting = null; ADM.noteDraft = ""; render(); return; }
  if (act === "adm-note-save") {
    const k = a.dataset.k, id = a.dataset.id; if (!NOTE_KINDS.includes(k) || !id) return;
    const v = (document.getElementById("adm-note")?.value ?? ADM.noteDraft).trim().slice(0, NOTE_MAX), was = noteOf(k, id);
    ADM.noting = null; ADM.noteDraft = "";
    const put = x => { ADM.notes = { ...ADM.notes, [k]: { ...ADM.notes[k] } }; if (x) ADM.notes[k][id] = x; else delete ADM.notes[k][id]; };
    put(v); render();
    try { await setDoc(doc(FB.db, "config", "notes"), { [k]: { [id]: v || deleteField() }, updated: Date.now() }, { merge: true }); if (v !== was) toast(v ? "Note saved." : "Note removed."); }
    catch (e) { console.error(e); put(was); render(); toast("That change didn't save. Check your connection and try again."); }
  }
}
// a deleted competition's note goes with it (deleteTournament); only when there is one, so bulk deletes don't queue empty writes
async function dropCompNote(tid) {
  if (!noteOf("comps", tid)) return;
  try { await setDoc(doc(FB.db, "config", "notes"), { comps: { [tid]: deleteField() }, updated: Date.now() }, { merge: true });
    const c = { ...ADM.notes.comps }; delete c[tid]; ADM.notes = { ...ADM.notes, comps: c }; }
  catch (e) { console.warn("note", e?.code || e); }
}
async function adminAction(act, a) {
  if (act.startsWith("adm-note")) { await noteAction(act, a); return true; }
  if (act.startsWith("adm-clean")) { await cleanupAction(act, a); return true; }
  if (act === "adm-usage-connect") { await usageConnect(); return true; }
  if (act === "adm-usage-refresh") { USAGE.err = USAGE.err === "expired" ? USAGE.err : null; await usageRefresh(true); return true; }
  if (act === "adm-usage-count") { await usageCount(); return true; }
  if (act === "adm-filter") { ADM.filter = a.dataset.k; ADM.sel.clear(); ADM.confirm = null; render(); return true; }
  if (act === "adm-creator") { ADM.creator = ADM.creator === a.dataset.uid ? null : a.dataset.uid; ADM.sel.clear(); ADM.confirm = null; render(); return true; }
  if (act === "adm-sel") { a.checked ? ADM.sel.add(a.dataset.id) : ADM.sel.delete(a.dataset.id); ADM.confirm = null; render(); return true; }
  if (act === "adm-sel-all") { const ids = [...document.querySelectorAll('#adm-comps .erow:not([hidden]) [data-act="adm-sel"]')].map(x => x.dataset.id); a.checked ? ids.forEach(i => ADM.sel.add(i)) : ids.forEach(i => ADM.sel.delete(i)); ADM.confirm = null; render(); return true; }
  if (act === "adm-sel-none") { ADM.sel.clear(); ADM.confirm = null; render(); return true; }
  if (act === "adm-bulk-del") { ADM.confirm = "bulk-del"; render(); return true; }
  if (act === "adm-bulk-cancel") { ADM.confirm = null; render(); return true; }
  if (act === "adm-bulk-del-yes" || act === "adm-bulk-arch") {
    const ids = [...ADM.sel]; ADM.confirm = null; let ok = 0, failed = 0; const del = act === "adm-bulk-del-yes";
    const one = async id => {
      try { if (del) { await S.store.deleteTournament(id); delete S.tournaments[id]; if (S.tid === id) S.tid = null; } else { await hofGone(id, true); await updateDoc(doc(FB.db, "tournaments", id), { archived: true }); } ok++; ADM.sel.delete(id); }
      catch (e) { console.error(e); failed++; }
      ADM.busy = `${del ? "Deleting" : "Archiving"}… ${ok + failed} of ${ids.length} done`; render();
    };
    ADM.busy = `${del ? "Deleting" : "Archiving"}… 0 of ${ids.length} done`; render();
    // four at a time: much quicker than one by one, without flooding the connection
    const queue = ids.slice(); await Promise.all(Array.from({ length: Math.min(4, ids.length) }, async () => { while (queue.length) await one(queue.shift()); }));
    ADM.busy = ""; render(); toast(failed ? `${ok} done, ${failed} didn't save. Check your connection and try again.` : `${ok} competition${ok === 1 ? "" : "s"} ${del ? "deleted" : "archived"}.`); return true;
  }
  if (act === "adm-name") { ADM.naming = a.dataset.uid; render(); setTimeout(() => document.getElementById("adm-name")?.focus(), 0); return true; }
  if (act === "adm-name-save") {
    const uid = a.dataset.uid, v = (document.getElementById("adm-name")?.value || "").trim().slice(0, 40); ADM.naming = null;
    try { await setDoc(doc(FB.db, "config", "creators"), { [uid]: v || deleteField() }, { merge: true }); ADM.names = { ...ADM.names }; if (v) ADM.names[uid] = v; else delete ADM.names[uid]; } catch (e) { console.error(e); toast("That change didn't save. Check your connection and try again."); }
    render(); return true;
  }
  return false;
}
S.overlayInput = el => {
  if (el.id === "adm-note") { ADM.noteDraft = el.value; return true; }
  if (el.id !== "adm-q") return false;
  ADM.q = el.value; const q = fold(ADM.q.trim()); let n = 0;
  document.querySelectorAll("#adm-comps [data-name]").forEach(r => { r.hidden = !!q && !r.dataset.name.includes(q); if (!r.hidden) n++; });
  const c = document.getElementById("adm-count"); if (c) c.textContent = `${n} shown`;
  return true;
};
S.overlayChange = async el => el.id === "adm-name" || el.id === "adm-q" || el.id === "adm-note";
let unsubSite = null;
async function backfillArchived() {
  if (!isAdmin() || S.backfilled) return; S.backfilled = true;
  for (const t of Object.values(S.tournaments)) if (t.archived === undefined) { try { await updateDoc(doc(FB.db, "tournaments", t.id), { archived: false }); } catch (e) { console.error(e); } }
}
// One-off move (Nov 2026). Ticking "Show this competition on the site's front page" used to set listed, which made the
// competition an Example (view-only). Inter Regionals 2026 (tai2wt9p) was listed that way by its organiser; it becomes
// featured instead. The 13 other listed competitions are the admin's examples and stay as they are. It runs once, from
// the admin's browser, and only changes the two flags on the competition document: its games and results live in the
// matches subcollection and aren't read or written. config/site.featuredMoved records that it ran (and what it moved),
// so it never runs again, even if the admin later makes the competition an example on purpose.
const FEATURED_MOVE = ["tai2wt9p"];
let featuredMoving = false;
async function moveToFeatured() {
  if (!FB || !isAdmin() || !SITE.loaded || SITE.featuredMoved || featuredMoving) return;
  featuredMoving = true; const moved = [];
  try {
    for (const id of FEATURED_MOVE) {
      const d = await getDocFromServer(doc(FB.db, "tournaments", id)); // the server's copy, not the offline cache
      if (d.exists() && d.data().listed === true && d.data().featured !== true) { await updateDoc(d.ref, { listed: false, featured: true }); moved.push(id); }
    }
    await setDoc(doc(FB.db, "config", "site"), { featuredMoved: { at: Date.now(), ids: moved } }, { merge: true });
    SITE.featuredMoved = { ids: moved };
  } catch (e) { console.error("featured move", e); }
  featuredMoving = false;
}
function watchSite() {
  if (unsubSite || !FB) return;
  unsubSite = onSnapshot(doc(FB.db, "config", "site"), d => {
    // My game (practice-offline-open): no settings in the phone's own cache isn't the server saying My game is off
    if (APP_MG && d.metadata.fromCache && !d.exists()) return;
    const was = SITE.openTesting, wasLogin = SITE.organiserLogin;
    SITE.organiserLogin = d.exists() ? d.data().organiserLogin === true : false;
    SITE.openTesting = d.exists() ? d.data().openTesting !== false : true; SITE.teamScoring = d.exists() ? (d.data().teamScoring === true ? true : d.data().teamScoring === "admin" ? "admin" : false) : false; SITE.teamComps = d.exists() ? (d.data().teamScoringComps || {}) : {}; SITE.streaming = d.exists() ? (d.data().streaming === true ? true : d.data().streaming === "admin" ? "admin" : false) : false;
    SITE.calendarEntry = d.exists() ? (d.data().calendarEntry === true ? true : d.data().calendarEntry === "admin" ? "admin" : false) : false;
    SITE.featuredMoved = d.exists() ? (d.data().featuredMoved || null) : null;
    SITE.practice = d.exists() ? d.data().practice === true : false; // My game (player-codes): plain on/off
    SITE.cleanupAuto = d.exists() ? d.data().cleanupAuto === true : false; SITE.cleanupLast = d.exists() ? (d.data().cleanupLast || null) : null; SITE.loaded = true;
    if (APP_MG) { S.practicePaint?.(); return; } // My game reads only its switch (practice-fast-start)
    autoCleanup(); moveToFeatured();
    if (was !== SITE.openTesting || wasLogin !== SITE.organiserLogin) startWatching();
    render();
  }, () => { SITE.loaded = true; });
}
S.onSelect = () => { history.replaceState(null, "", S.tid && !S.event ? "#" + S.tid : location.pathname); restart(); }; // an event page keeps its own address
S.onHome = () => history.replaceState(null, "", location.pathname); // the start screen has no competition in the address
S.onTournaments = () => { FIRST_DATA?.(); if (S.tid) watchCodes(S.tid); backfillArchived(); autoCleanup(); moveToFeatured(); };

// links look like #<competition id> or #<competition id>.<code>; stream overlays and live desks: #<competition id>.stream.<game> / .desk.<game>[.<stream code>]
function readHash() { const [tid, code] = location.hash.slice(1).split("?")[0].split("."); return { tid: tid || null, code: code || null }; }
// "Start a competition" on an event page opens the main site at #new: quick setup for a new competition, once the site
// settings say whether this visitor can make one (organiser login on: the login page instead)
function startNew() {
  history.replaceState(null, "", location.pathname);
  if (!SITE.loaded || !AUTH.user) { setTimeout(startNew, 200); return; }
  S.overlayView = null; S.liveRoute = null;
  if (S.canCreate()) { render(); document.querySelector('#tsel [data-act="new-t"]')?.click(); }
  else { S.overlayView = loginMode() ? loginView : null; render(); }
}
// the login link (#login.<code>) logs in by itself once the site settings and this device's own login are known
// (login-link-logs-in): checked straight away, organiser login still looked off, so the link only filled the code in
function loginWithLink(code, tries = 0) {
  const c = String(code || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (!c || S.overlayView !== loginView) return; // the visitor has moved on
  if (!SITE.loaded || !AUTH.user || !ORG.seen || (ORG.code && !ORG.info)) { if (tries < 150) setTimeout(() => loginWithLink(code, tries + 1), 100); return; }
  if (!loginMode() || orgActive() || ORG.code === c || ORG.busy) return; // already logged in (this code or another) or nothing to log in to
  orgLogin(c);
}
async function handleHash() {
  if (!BOOTED && !APP_MG) return; // a link tapped on the start screen before Firebase is in: boot() reads the address
  // an event page (event-page) reads only a Pick the Winner private link (#<competition>.pk-<pid>-<key>): it opens the
  // event's Pick the Winner tab as that player, and the address goes back to the event's own
  if (S.event) {
    // a tab's own address (#leaderboard, #triples…) opens that tab and stays (event-page-leaderboard-tab)
    // #guide: the Picks tab with the guide video playing; the address becomes #pick, where closing it leaves the visitor
    const guide = location.hash === "#guide";
    const tab = evFromHash(location.hash.slice(1));
    if (tab) { if (tab.key !== S.evTab || guide) evGo(tab.key); else render(); if (guide) openGuide("pick"); return; }
    const { tid, code } = readHash(), pk = /^pk-([A-Z0-9]+)-([A-Z0-9]+)$/.exec(String(code || ""));
    if (location.hash) history.replaceState(null, "", location.pathname);
    const x = S.event.tabs.find(y => y.tid === tid && y.view === "pick");
    if (pk && x && AUTH.user) { S.evTab = x.key; S.tab = "pick"; if (S.tid !== tid) { S.tid = tid; S.matches = {}; restart(); } await joinPick(tid, pk[1], pk[2]); }
    render(); return;
  }
  if (readHash().tid === "new") { startNew(); return; }
  const lr = parseLiveHash(); S.liveRoute = lr; S.overlayView = null; S.picker = false;
  if (lr) {
    if (lr.sid) { if (lr.code) { history.replaceState(null, "", location.hash.replace("." + lr.code, "")); S.pendingStreamJoin = { sid: lr.sid, code: lr.code }; } watchStream(lr.sid); liveWatch(); render(); return; }
    // an event's organiser link (#calendar.<id>.org.<code>): once signed in, join as one of its organisers, then open the listing
    if (lr.view === "cal" && lr.cid && lr.code && FB && AUTH.user) {
      history.replaceState(null, "", "#calendar." + lr.cid); S.liveRoute = parseLiveHash();
      try { await S.store.joinCal(lr.cid, lr.code); toast("You can now edit this listing."); }
      catch (e) { console.warn("organiser link", e?.code || e); toast("That organiser link didn't work. Ask for a new one."); }
      if (S.calPage) { S.calPage.deepFor = null; S.calPage.mine = null; S.calPage.codes = {}; }
    }
    if (lr.view === "streams" || lr.view === "hof" || lr.view === "cal" || lr.view === "practice") { liveWatch(); render(); mgGuide(); return; }
    if (lr.code) { history.replaceState(null, "", location.hash.replace("." + lr.code, "")); S.pendingLiveJoin = { tid: lr.tid, code: lr.code }; }
    if (lr.tid !== S.tid) { S.tid = lr.tid; S.matches = {}; restart(); } else if (S.pendingLiveJoin) watchRole();
    liveWatch(); render(); return;
  }
  const { tid, code } = readHash();
  if (tid === "admin") { CLEAN.ran = false; CLEAN.cal = null; S.overlayView = adminView; render(); autoCleanup(); return; }
  if (tid === "guides") { S.overlayView = guidesView; render(); return; }
  if (tid === "login") { S.overlayView = loginView; if (code) { ORG.prefill = code; history.replaceState(null, "", "#login"); loginWithLink(code); } render(); return; }
  if (!tid) { render(); return; }
  S.home = false;
  if (tid !== S.tid) { S.tid = tid; S.matches = {}; restart(); }
  liveWatch(); render();
  if (code && AUTH.user) { history.replaceState(null, "", "#" + tid); await joinWithCode(tid, code); }
}
window.addEventListener("hashchange", handleHash);

// the file's type follows its name: a calendar file (.ics) as text/calendar, so iPhone Safari offers "Add to Calendar"; CSVs as before.
// A Blob (the poster's PNG) is saved as it is.
S.downloads = { async save({ filename, data }) { const a = document.createElement("a"); const blob = data instanceof Blob ? data : new Blob([data], { type: /\.ics$/i.test(filename) ? "text/calendar;charset=utf-8" : "text/csv" });
  const url = URL.createObjectURL(blob); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60e3); } };
// the poster's QR code: the website's generator as a grid of modules (the app on its own has none, and prints the link instead)
S.qrMatrix = async url => { const q = (await loadQr())(0, "M"); q.addData(url); q.make(); return { n: q.getModuleCount(), dark: (r, c) => q.isDark(r, c) }; };

// ---------- install to home screen ----------
const INSTALL = { prompt: null, help: false };
const isStandalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const canInstall = () => !isStandalone() && (!!INSTALL.prompt || isIOS());
const installDismissed = () => { try { return localStorage.getItem("carreau-install-dismissed") === "1"; } catch { return false; } };
// My game's own app (practice-install) has its own card for this, in the page; the site's prompt never shows there
if (window.SN_APP !== "mygame") {
  window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); INSTALL.prompt = e; render(); });
  window.addEventListener("appinstalled", () => { INSTALL.prompt = null; render(); toast("SN Pétanque is on your home screen."); });
}
function installHelp() {
  return `<div class="stack" style="gap:6px"><b>Add SN Pétanque to your home screen</b>
    <ol class="small" style="margin:0;padding-left:20px"><li>In Safari, tap the <b>Share</b> button (the square with an arrow, at the bottom or top of the screen).</li>
    <li>Scroll down and tap <b>Add to Home Screen</b>.</li><li>Tap <b>Add</b>. SN Pétanque then opens full screen like an app.</li></ol>
    <span class="small muted">Using Chrome on iPhone? Tap the Share button in the address bar, then Add to Home Screen.</span></div>`;
}
S.topBanner = () => {
  if (!canInstall() || (installDismissed() && !INSTALL.help)) return "";
  if (INSTALL.help) return `<div class="notice stack install-banner" style="margin-bottom:16px;gap:10px">${installHelp()}<div><button class="btn sm" data-act="install-close">Done</button></div></div>`;
  if (!matchMedia("(max-width: 900px), (pointer: coarse)").matches) return "";
  return `<div class="notice spread install-banner" style="margin-bottom:16px"><span><b>Get the app.</b> Add SN Pétanque to your home screen for one-tap access, full screen.</span>
    <span class="row"><button class="btn primary sm" data-act="install-app">Add to home screen</button><button class="btn sm ghost" data-act="install-dismiss">Not now</button></span></div>`;
};
S.pickerFooter = () => canInstall() ? `<button type="button" class="pick-row" data-act="install-app"><span class="pr-main"><b>Add SN Pétanque to your home screen</b><span class="small muted">Opens full screen, one tap away</span></span></button>` : "";
async function installApp() {
  if (INSTALL.prompt) { const p = INSTALL.prompt; INSTALL.prompt = null; try { await p.prompt(); const c = await p.userChoice; if (c?.outcome !== "accepted") INSTALL.prompt = null; } catch (e) { console.error(e); } render(); return; }
  INSTALL.help = true; S.picker = false; render(); scrollTo({ top: 0, behavior: "smooth" });
}
if ("serviceWorker" in navigator && (location.protocol === "https:" || window.__CARREAU_TEST_SW)) {
  // My game's own app (practice-app) has its own worker, scoped to /practice/; every other page registers the site's
  addEventListener("load", () => (window.SN_APP === "mygame" ? navigator.serviceWorker.register("/practice/sw.js", { scope: "/practice/" }) : navigator.serviceWorker.register("sw.js")).catch(e => console.warn("Service worker not registered", e)));
}

// start-up-faster: the plain address on a device with no competitions of its own shows the start screen before any data
let BOOTED = false, FIRST_DATA = null;
S.startEarly = () => !APP_MG && !S.event && !S.tid && !S.liveRoute && !S.overlayView && !location.hash && lsGet("carreau-own") !== "1";
// "Run a competition" before it's known which card this visitor gets (set one up, or log in first): it shows straight away,
// and a tap is passed on to the real card as soon as that's there (20 s at most, or until they go somewhere else)
S.startWait = () => SITE.loaded && AUTH.ready ? "" : `<button type="button" class="start-card go" data-startwait><b>Run a competition</b><span>Set it up in four quick steps</span></button>`;
let startTap = false;
document.addEventListener("click", e => {
  if (!e.target.closest?.("[data-startwait]") || startTap) return; startTap = true; const t0 = Date.now();
  const go = () => { const hero = document.querySelector("#main .start-hero"), real = hero?.querySelector('.start-card.go:not([data-startwait])');
    if (real || !hero || Date.now() - t0 > 20000) { startTap = false; real?.click(); return; } setTimeout(go, 100); }; go();
});
function boot() {
  // a stream link (#s.<id>.stream, #streams, #halloffame, #calendar) names no competition: reading it as one ("s") watched a competition
  // that doesn't exist, which the rules refuse ("Missing or insufficient permissions")
  // an event page opens on its first tab whatever the address says (handleHash reads a private link)
  const h = readHash(), lr = S.event ? null : parseLiveHash(); if (!S.event && !lr && h.tid && !["admin", "login", "guides", "halloffame", "calendar", "new"].includes(h.tid)) S.tid = h.tid; if (!S.event) { if (h.tid === "admin") S.overlayView = adminView; if (h.tid === "login") S.overlayView = loginView; if (h.tid === "guides") S.overlayView = guidesView; }
  if (lr) { if (lr.tid) S.tid = lr.tid; S.liveRoute = lr; }
  if (!CONFIGURED) { startWatching(); setTimeout(() => toast("Firebase isn't set up yet, so this is saving on this device only."), 600); return; }
  const app = initializeApp(firebaseConfig);
  // keep a copy of what this device has seen (IndexedDB): competitions open instantly next time and keep working offline
  let db; try { db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) }); } catch (e) { console.warn("Offline cache unavailable", e); db = getFirestore(app); }
  // My game (practice-fast-start): Auth without the Google sign-in helper (no popupRedirectResolver, so nothing from
  // apis.google.com or the auth iframe), on the same storage getAuth uses, so it's the same anonymous user as on the full site
  // The full site does the same (start-up-faster): phones waited for that helper before loading anything, and only the admin
  // signs in with Google. On #admin it's there from the start, so Safari allows the pop-up straight after the tap.
  FB = { db, auth: initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence, ...(APP_MG ? [] : [browserSessionPersistence])],
    ...(!APP_MG && location.hash.startsWith("#admin") ? { popupRedirectResolver: browserPopupRedirectResolver } : {}) }) };
  if (window.__CARREAU_EMULATOR) { // local testing only
    connectFirestoreEmulator(FB.db, "127.0.0.1", 8080); connectAuthEmulator(FB.auth, "http://127.0.0.1:9099", { disableWarnings: true });
    window.__testGoogle = (email) => signInWithCredential(FB.auth, GoogleAuthProvider.credential(JSON.stringify({ sub: email, email, email_verified: true })));
    window.__testSetSite = data => setDoc(doc(FB.db, "config", "site"), data, { merge: true });
    window.__testDoc = (path, data) => setDoc(doc(FB.db, ...path.split("/")), data, { merge: true });
    window.__testOrg = () => ({ code: ORG.code, active: orgActive(), canCreate: S.canCreate() });
    window.__testUid = () => AUTH.user?.uid;
    // raw reads and writes, to check the security rules directly
    window.__testRaw = { set: (path, data) => setDoc(doc(FB.db, ...path.split("/")), data), update: (path, data) => updateDoc(doc(FB.db, ...path.split("/")), data),
      get: path => getDocFromServer(doc(FB.db, ...path.split("/"))).then(d => d.exists() ? d.data() : null), del: path => deleteDoc(doc(FB.db, ...path.split("/"))),
      // several writes in one batch: [[op, path, data]], op "set" | "update" | "del"; a value "__now" becomes the server time
      batch: ops => { const b = writeBatch(FB.db), now = v => v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, x === "__now" ? serverTimestamp() : x])) : v;
        ops.forEach(([op, path, data]) => { const r = doc(FB.db, ...path.split("/")); if (op === "del") b.delete(r); else if (op === "update") b.update(r, now(data)); else b.set(r, now(data)); }); return b.commit(); },
      list: path => getDocs(collection(FB.db, ...path.split("/"))).then(s => s.docs.map(d => d.id)),
      where: (path, field, value) => getDocs(query(collection(FB.db, ...path.split("/")), where(field, "==", value))).then(s => s.docs.map(d => d.id)),
      hofShown: () => getDocs(query(collection(FB.db, "hallOfFame"), where("hidden", "==", false), limit(20))).then(s => s.docs.map(d => d.id)),
      hofAll: () => getDocs(query(collection(FB.db, "hallOfFame"), limit(20))).then(s => s.docs.map(d => d.id)) };
  }
  S.store = fbStore();
  // competitions, games and site settings can be read without signing in: a link to one competition (or a stream)
  // starts loading it now, alongside the sign-in, instead of after it. The person's own competitions join once signed in.
  S.roleKnown = () => AUTH.ready;
  // My game (practice-fast-start): none of the competition desk's start-up. Signed in first, then its switch and this phone's
  // player are read together, so Firestore opens one connection instead of restarting it when the user arrives.
  if (APP_MG) {
    onAuthStateChanged(FB.auth, async u => {
      if (!u) { try { await signInAnonymously(FB.auth); } catch (e) { console.error(e); toast("Couldn't connect. Check your internet connection and reload."); } return; }
      if (AUTH.user?.uid !== u.uid) { PRACTICE.checked = false; PRACTICE.loading = true; }
      AUTH.user = u; AUTH.ready = true; watchSite(); practiceCheck(); S.practicePaint?.();
    });
    return;
  }
  // the start screen too (start-up-faster): its lists and the site settings need no sign-in either
  const early = !!S.tid || S.startEarly();
  // a device that has never signed in does so once that first data is on screen (3 s at most): a sign-in makes Firestore
  // restart its connection, which held the data back. Links that carry a code, and other pages, sign in straight away.
  const firstData = !early || h.code || lr ? null : Promise.race([new Promise(r => FIRST_DATA = r), new Promise(r => setTimeout(r, 3000))]);
  if (early) { watchSite(); startWatching(); }
  render();
  onAuthStateChanged(FB.auth, async u => {
    if (!u) { await firstData; try { await signInAnonymously(FB.auth); } catch (e) { console.error(e); toast("Couldn't connect. Check your internet connection and reload."); } return; }
    // an overlay or desk listener made before sign-in is made again now: Firestore restarts its connection when the
    // sign-in lands, and a listener caught by that restart could miss the desk's changes until a reload
    AUTH.user = u; AUTH.ready = true; S.liveRewatch?.(); watchSite(); watchOrg(); restart(); render();
    // changes made before a reload are still in this user's offline queue: count them until it has all reached the server
    if (NET.carried && !NET.watching) { NET.watching = true; waitForPendingWrites(FB.db).then(() => { NET.carried = 0; netChanged(); }, e => console.warn(e)); }
    await handleHash();
  });
}
// the page's language first (its own small file), so nothing shows in English and then switches
// My game (practice-fast-start) draws straight away, before Firebase is in; the full site waits for both, as before
// (if Firebase can't be loaded, the full site stays as it was: it says it couldn't connect rather than working on this device only)
const fbFailed = e => { console.error(e); toast("Couldn't connect. Check your internet connection and reload."); };
// My game never spins for ever: if Firebase can't load, or this phone's check hasn't answered in 15 s, Get started says it
// couldn't connect, with a Reload button and a short reason (it still fills in as normal if the answer comes later)
const mgFailed = why => { if (PRACTICE.loading || !SITE.loaded) { PRACTICE.failed = why; S.practicePaint?.(); } };
if (APP_MG) { S.liveRoute = parseLiveHash(); render(); loadLang(I18N.lang).finally(() => { render(); mgGuide(); }); // the video doesn't wait for Firebase
  FB_READY.then(boot, e => { console.error(e); mgFailed("load: " + String(e?.message || e).slice(0, 160)); });
  setTimeout(() => mgFailed(`timeout: firebase ${!!FB} | signed in ${!!AUTH.user} | settings ${SITE.loaded} | player ${PRACTICE.checked ? "asked" : "not asked"}`), 15000); }
else { const lang = loadLang(I18N.lang).then(() => { if (S.startEarly()) render(); }); // the start screen doesn't wait for Firebase
  Promise.all([lang, FB_READY]).then(() => { BOOTED = true; render(); boot(); }, fbFailed); }
