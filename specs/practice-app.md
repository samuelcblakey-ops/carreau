# My game as its own app at snpetanque.com/practice

- **Status:** ready to build (Sam, 9 Dec 2026, 10:52: "Lets run with A then": a second installable app on the same site, not a subdomain or a new domain; called "My game" on the home screen, with the site's mark on blue)
- **Size:** one pull request.
- **Touches:**
  - scripts/build.py: the practice page's head tags, `dist/practice/manifest.webmanifest`, `dist/practice/sw.js`
  - public/: `mygame-icon-192.png`, `mygame-icon-512.png`, `mygame-maskable-512.png`, `mygame-apple-touch-icon.png`, `mygame-favicon-32.png` (**already in this spec's pull request**: the site's boule-and-jack mark on blue `#185FA5` instead of green)
  - public/sw.js (the template, if the practice worker shares it)
  - src/carreau.html: a My game mode for the page shell (header, tabs, footer, routes), the landing's back button
  - src/web-boot.js: which service worker the page registers, and the full site's `#practice` redirect
  - tests: a new tests/app-practice-app.js, tests/web-practice-app.js, tests/run.js
- **Depends on:** specs/practice-drag-back.md merged first (it goes after the practice specs already queued). It touches the shell and the build, not the sessions.

## Why

Sam wants My game to feel separate from the competition tool, with its own "add to home screen" app. Today the whole site has one app definition, and it's the competition desk: adding snpetanque.com/practice to a home screen gives an icon called "SN Pétanque" that opens the competition start screen. And My game shows inside the competition layout, with the competition picker at the top and the Entries / Setup / Draw / Pistes / Table / Screen tabs at the bottom.

This makes snpetanque.com/practice its own app on the same site, with its own name, icon, start page, offline copy and layout. Same address and database, so player codes, sessions and the #admin My game panel all carry on as they are, and there's nothing new to pay for or set up.

## What changes

### 1. Its own app definition

`dist/practice/manifest.webmanifest`:

```json
{
  "name": "My game · SN Pétanque",
  "short_name": "My game",
  "description": "Pétanque practice sessions, one tap per boule, and a player chart that shows what to work on.",
  "id": "/practice/",
  "start_url": "/practice/",
  "scope": "/practice/",
  "display": "standalone",
  "orientation": "portrait",
  "background_color": "#eceeea",
  "theme_color": "#1d6a54",
  "lang": "en",
  "categories": ["sports"],
  "icons": [
    { "src": "/mygame-icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any" },
    { "src": "/mygame-icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any" },
    { "src": "/mygame-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
  ]
}
```

In `dist/practice/index.html` (built by `share_page`, which adds `<base href="/">`, so every path here is absolute):

- `<link rel="manifest" href="/practice/manifest.webmanifest">` in place of the site's manifest link
- `<meta name="apple-mobile-web-app-title" content="My game">`
- `<link rel="apple-touch-icon" href="/mygame-apple-touch-icon.png">` and `<link rel="icon" type="image/png" sizes="32x32" href="/mygame-favicon-32.png">`
- `window.SN_APP = "mygame"` set with the page's existing marker script

`dist/index.html` and the event pages keep the site's own manifest and icons.

### 2. Its own offline copy

`dist/practice/sw.js`, stamped like the site's worker:

- cache names start `mygame-` (the site's worker only clears `carreau-` caches, and this one only clears `mygame-` ones, so neither deletes the other's)
- its shell: `/practice/`, `/practice/index.html`, `/practice/manifest.webmanifest`, the five My game icons, `/firebase-config.js`, the fonts, the language files the phone has used and the Firebase libraries, as the site's worker does
- the page at /practice/ registers `/practice/sw.js` with `scope: "/practice/"` (instead of `/sw.js`). The browser gives a page to the worker with the closest scope, so the site's worker keeps the rest of the site and this one keeps My game. Every other page registers the site's worker exactly as now.

### 3. My game mode

When `window.SN_APP === "mygame"`:

- **Header:** the site's mark, then **My game**, with "SN Pétanque" in small type under it. On the right, only the language button and the light/dark button. No competition picker, no calendar, Hall of Fame, New or organiser-code buttons.
- **No competition tabs** at the bottom.
- **Routes:** only My game's: the landing (not linked), the hub, `#practice.how`, the guides (`#practice.<id>`), a session in play and a saved summary. /practice/ with no hash opens the hub when linked and the landing when not, as `#practice` does now. **Any other hash** (a competition, `#admin`, `#calendar`, `#hof`, …) opens that page on the full site: `location.href = "https://snpetanque.com/" + hash`.
- **The landing's "‹ Back"** (to the competition start screen) goes. "‹ Back to My game" on guides and summaries stays.
- **Footer:** as now, including "In loving memory of Steve Noel", the © lines, Privacy and Support the site, plus one link: **SN Pétanque competitions ↗** to https://snpetanque.com/.
- Everything else is shared with the full site: same address, so the theme, language and player code a phone already has carry over.

### 4. My game links on the full site open the app

- On the full site (no `SN_APP`), opening `#practice` or any `#practice.…` address goes to the app instead: `location.replace("/practice/" + location.hash)`. Old shared links keep working and always land in My game's own layout.
- Any link the full site shows to My game points at `/practice/` (with the same hash where it has one).
- `#admin` → My game (codes, the on/off switch) stays on the full site.

## Not changing

- The sessions, the logger, the chart, the landing's content and the guides.
- The full site's manifest, icons, service worker and layout.
- Player codes and the data: same Firebase project, same address, no new authorised domain.

## Data and rules

None.

## New text

- My game (already exists)
- SN Pétanque competitions

("SN Pétanque" stays as it is in every language, `data-notr`.)

## Acceptance checks

**tests/app-practice-app.js** (opens src/carreau.html with `window.SN_APP = "mygame"` set before the app starts, a linked test player as in the chart test):

- `app mode: header My game | competition picker false | tabs false | new button false`
- `app mode: footer link SN Pétanque competitions | Steve Noel line true`
- `app mode: #practice hub true | #practice.point-ladder guide true | landing back button false`
- `app mode: #draw goes to https://snpetanque.com/#draw` (capture the navigation)
- `full site: #practice goes to /practice/#practice | #practice.point-ladder goes to /practice/#practice.point-ladder`
- `phone 390: no sideways scroll true` (landing and hub in app mode), with screenshots `practice-app-landing-light.png`, `practice-app-hub-light.png`, `practice-app-hub-dark.png`

**tests/web-practice-app.js** (the built site on the emulators):

- `manifest: short_name My game | id /practice/ | start_url /practice/ | scope /practice/ | icons 3 mygame`
- `practice page: manifest /practice/manifest.webmanifest | apple title My game | apple icon /mygame-apple-touch-icon.png`
- `site page: manifest manifest.webmanifest | apple title SN Pétanque` (unchanged)
- `workers: /practice/ scope /practice/ | / scope /` and `caches: mygame- on practice, carreau- on site`
- `practice offline: opens true` (load /practice/, go offline, reload)

Plus `errs []` in each.

## Notes for the builder

- `share_page` already builds dist/practice/index.html; give it the extra head changes for the practice slug only.
- Generate dist/practice/sw.js from public/sw.js with the prefix, shell and scope swapped, so the two workers don't drift apart.
- Don't open the icons in an editor: they're final in this PR. If any size is missing for a platform, make it from `mygame-icon-512.png`.
- Look at the app-mode landing and hub at 390 px in light and dark, and check an installed copy opens on /practice/ with the blue icon (Chrome's Application panel shows the manifest and its icons).

## Open questions

None.
