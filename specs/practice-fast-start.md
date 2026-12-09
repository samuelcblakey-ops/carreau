# My game opens fast

- **Status:** ready to build (Sam, 9 Dec 2026, 14:25: "the page doesnt seem to load that well for the practice sessions"; "can you try in incognito also"; 14:32: "can you fix it")
- **Size:** one pull request (start-up and data loading for My game only).
- **Touches:**
  - scripts/build.py: a tiny redirect script at the very top of the full site's pages (`dist/index.html` and the event pages)
  - src/carreau.html: start-up and first render in My game mode (`APP_MG`), the practice page's loading states, the hub's cache, the "Updating…" note
  - src/web-boot.js: in My game mode, Auth without the Google sign-in helper, no competition listeners, reads in parallel, and the practice store's cache
  - tests: tests/app-practice-fast.js (new), tests/web-practice-app.js, tests/run.js
  - tools/measure-practice.js (**already in this spec's pull request**: the timing script used below)
- **Depends on:** specs/practice-ground.md merged (#251). Nothing else queued.

## Why

Measured on 9 Dec (tools/measure-practice.js): a fresh phone, nothing cached and not signed in (the same as incognito), on slow 4G (150 ms latency, 1.6 Mbit/s down, 750 kbit/s up) with the CPU 4× slower:

| Visit | Until My game shows |
|---|---|
| snpetanque.com/practice/, first visit | **8.5–9.0 s** |
| the same phone, second visit | 3.3 s |
| an old link, snpetanque.com/#practice | **9.7–10.0 s** |
| a tap inside My game (a guide, Before you start, the hub) | 0.1 s |

What the screen does on a first visit: "Loading competitions…" from 0.9 s to 4.7 s, an **empty page** from 4.7 s to 7.2 s, a "My game" loading state, then the landing page at 8.5 s. Moving around once it's open is instant; opening it is the problem. The causes:

1. My game still starts up like the competition desk: it waits for the competition start-up and for sign-in before it draws anything, though the landing page needs no data at all.
2. It loads Google's sign-in helper (apis.google.com and the firebaseapp.com auth iframe, about 1–1.5 s on a phone). Only the admin ever signs in with Google, and #admin is on the full site.
3. Firestore starts listening before the anonymous sign-up finishes, then restarts its connection when the new user arrives (the Listen channel restarts at 4.8, 6.8 and 7.5 s).
4. A linked phone reads four things one after another before it can draw the chart: its link (`playerdev`), the code (`playercodes`), the profile (`players`), then the sessions.
5. An old link loads the whole competition site first, then jumps to /practice/ and loads again.

## What changes

### 1. Old links jump before anything loads

In the full site's pages (`dist/index.html` and the event pages built by `share_page`, not dist/practice/), the first thing in `<head>`, before any style, preload or script:

```html
<script>if(/^#practice(\.|$)/.test(location.hash))location.replace("/practice/"+location.hash)</script>
```

`appRoute()` stays as the fallback (and for hash changes after load).

### 2. My game draws straight away

In My game mode the first render happens as soon as the page script runs, before sign-in and before any read:

- **Header and footer** as now.
- **The landing page** (no cached link, see 3): drawn in full at once (it's static). Only the **Get started** box waits: until the My game switch and this device's link are known it shows a quiet placeholder of the same height (a small spinner and "Checking…"), then the code box, "My game opens soon." or, if the device turns out to be linked, the hub.
- **A guide** (`#practice.<id>`): drawn at once from the session data. Its Start button shows as usual and, if tapped before the link is known, waits for it (a spinner in the button).
- **The hub** for a phone with a cached link: drawn at once from the cache (3).
- In My game mode the page **never** shows "Loading competitions…" and never an empty main area after the first paint.

### 3. The hub remembers itself

After the hub has loaded fresh data, the phone keeps a copy in `localStorage` key `mygame-hub` (try/catch round every read and write):

```js
{ v: 1, uid, pid, name, at, sessions: [ /* the session docs the chart, Next up, The 30 panel and Recent sessions use */ ] }
```

- Keep only what those need: the sessions inside the chart's 60-day window, plus the newest 20 if that's fewer. If the JSON would be over 400 KB, keep fewer sessions until it fits.
- **On opening My game** with a copy whose `uid` is this browser's last signed-in user: draw the hub from it at once, with a small muted **"Updating…"** after the greeting. When fresh data arrives, redraw quietly (keep the scroll position and any open area) and drop "Updating…".
- If the fresh check finds the phone **isn't linked any more** (code revoked, link removed, My game switched off for an unlinked phone), delete the copy and show the landing page or "Your player code has changed…" as now.
- **"Not you? Use a different code"** deletes the copy.
- A session saved or deleted on this phone updates the copy at once.

### 4. No competition start-up in My game

In My game mode, don't start anything only the competition desk needs: the competitions list and its listener, examples, featured competitions, Season Calendar, Hall of Fame and streams loaders. Read only `config/site` (for the My game switch) and the practice data.

### 5. No Google sign-in helper in My game

In My game mode, set up Firebase Auth with `initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] })` and **no** `popupRedirectResolver`, instead of `getAuth()`. That's the same storage `getAuth()` uses, so a browser keeps the same anonymous user (and its link) on /practice/ and on the full site. No request goes to apis.google.com or the firebaseapp.com auth iframe. The full site, and #admin with its Google sign-in, are unchanged.

### 6. Sign in first, then read

In My game mode, start Firestore reads once Auth has reported its user (the existing anonymous user, or the new one just signed up), so Firestore opens one connection instead of restarting it.

### 7. Read together

- **With a cached link** (`pid` from 3): right after sign-in, read `playerdev/{uid}`, `players/{pid}` and the sessions at the same time. If `playerdev` shows the link has gone, drop the results as in 3.
- **Without one:** `playerdev/{uid}` → `playercodes/{code}` (for the `pid`) → then `players/{pid}` and the sessions at the same time.
- `config/site` is read alongside the first of these, not before.

## Not changing

- What My game shows once loaded, the sessions, scoring and the chart.
- The rules: the reads are the same ones, just started earlier or together.
- The full site's start-up (it's measured below only for comparison).

## Data and rules

None. One `localStorage` key on the phone (`mygame-hub`), holding the player's own data.

## New text

- Checking…
- Updating…

## Targets

Measured with tools/measure-practice.js (fresh phone, slow 4G, CPU 4×) once it's live:

- /practice/, first visit: the landing page's heading within **3.5 s** (was 8.5–9.0 s)
- old link /#practice: within **4 s** (was 9.7–10.0 s)
- a returning linked phone: the hub with its chart from the cache within **1.5 s**, fresh data within 4 s
- no "Loading competitions…" and no empty main area at any point, and no request to apis.google.com or `/__/auth/iframe`, in My game mode

Code sessions can't reach snpetanque.com, so the project session runs the script on the live site after the release and reports the numbers.

## Acceptance checks

**tests/app-practice-fast.js** (new; app mode, Auth and reads held back by the test so the in-between states can be seen):

- `first paint, not linked: landing heading true | Get started Checking… | loading competitions false | main empty false`
- `first paint, guide: Why it matters true | start waits for link true`
- `cached hub: Hello, Test Player | chart true | Updating… true`, then after fresh data: `Updating… false | scroll kept true | open area kept true`
- `cache dropped when unlinked: landing true | mygame-hub gone true`
- `Not you?: mygame-hub gone true`
- `save a session: cache has it true`
- `cache over 400 KB: trimmed true`

**tests/web-practice-app.js** (built site on the emulators):

- `full site #practice: redirected before app script true` (the redirect runs before the main script loads)
- `app mode: requests to apis.google.com 0 | auth iframe 0 | competitions listener false`
- `app mode: same anonymous user as the full site true`
- `admin on the full site: Google sign-in still works true`
- `linked with cache: playerdev, players and sessions requested together true`

Plus `errs []` in each.

## Notes for the builder

- Look at the first-paint screenshots of the landing page, a guide and the cached hub at 390 px in light and dark, and check nothing jumps when the Get started box fills in.
- The Firebase modular SDK's `initializeAuth` can only be called once per app: in My game mode call it instead of `getAuth`, never as well.

## Open questions

None.
