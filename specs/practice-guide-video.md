# My game: the "How My game works" guide video

- **Status:** ready to build. Sam, 10 Dec 2026, 11:07: "thats great can we upload it onto the practice site home page?"
- **Size:** one pull request.
- **Touches:**
  - public/videos/my-game.mp4 and public/videos/my-game.jpg (**already on this branch**)
  - the GUIDES list in src/web-boot.js
  - in src/carreau.html: `prLandingHtml` (the watch card), the hub's greeting row (a small link) and the `#practice.guide` route
  - the text in all 8 languages
  - tests: tests/web-guides.js, tests/web-practice-app.js, tests/app-practice-landing.js and tests/run.js
- **Depends on:** nothing queued.

## Why

A 2 min 8 s guide video was made on 10 Dec, in the same style as the other guides. It covers:
- entering a player code, playing The 30 and logging boules
- the chart growing over eight weeks of different training (pointing, then shooting, then awkward shots and pressure)
- how the chart compares with the three level lines
- Next up

The player in it is an invented example, and the chart scenes say "Example data". Sam wants it on My game's home page.

## What changes

### The video

- **Files:**
  - public/videos/my-game.mp4: 1280×800, 30 fps, 3.2 MB, no sound
  - public/videos/my-game.jpg: the 960×600 poster
  - Both are already committed on this branch.
- **A new GUIDES entry in web-boot.js, id `mygame`**, like the others: title **How My game works**, length **2 min**, the poster and the video. It shows on the full site's Guides page with the rest and plays in the same guide player (`data-act="guide-play"`).
- **Streaming:** guide videos already stream from the network and are never cached (public/sw.js, which dist/practice/sw.js is made from). Keep it that way, so the 3.2 MB file doesn't go into My game's offline cache.

### On the landing page (`prLandingHtml`)

What anyone sees at snpetanque.com/practice before entering a code, and a linked player at `#practice.how`:
- A watch card goes **in the hero, straight under the Enter your player code / See the sessions buttons**, inside `.pr-hero-t`.
- It uses the same style as the front page's "Watch how it works" card: `start-card watch` with the ▶.
- It reads **Watch how My game works**, with the line **A 2-minute video guide**.
- It opens the guide player with `data-act="guide-play" data-id="mygame"`.
- Show it only when the site's guide player exists (`S.guideLink`), as the front page does. The artifact version shows nothing.
- **In My game mode (`APP_MG`)**, check that the guide player works on /practice/: the overlay, closing it, and the video path from `<base href="/">`. My game no longer starts the competition desk (practice-fast-start), so check `S.guideLink` and the player are set up there too. If they aren't, set up just the guide player in My game mode. Don't start anything else the competition desk needs.
- It must fit at 390 px, with no sideways scroll. On desktop the hero's sample chart stays where it is.

### On the hub (a linked player's home)

- In the greeting row, after **How My game works**, add a small link **▶ Watch the video (2 min)** that opens the same player (`data-act="guide-play" data-id="mygame"`).
- Show it only when `S.guideLink` exists.

### A link straight to the video

- **snpetanque.com/practice/#practice.guide** opens My game with the guide player playing:
  - over the landing page for a phone that isn't linked
  - over the hub for a linked phone
- This is the link Sam can share.
- Closing the player leaves the visitor on that page, with the hash replaced by `#practice` (`history.replaceState`).
- An old snpetanque.com/#practice.guide link already redirects to /practice/#practice.guide (`appRoute`, practice-fast-start). Check it does.

## Not changing

- The landing page's other sections, the hub, the sessions, the other guides.

## Data and rules

None.

## New text

- Watch how My game works
- A 2-minute video guide
- Watch the video (2 min)
- How My game works (may already be in the tables, as the hub's link)

All in all 8 languages, using each country's pétanque terms.

## Acceptance checks

**tests/web-guides.js**, the same way as the existing guides:
- `my game guide: poster 200 | video 200 | listed "How My game works · 2 min" | plays true`

**tests/web-practice-app.js** (built site, /practice/):
- `landing: watch card true | opens player true | video src /videos/my-game.mp4 true`
- `hub: watch link true | opens player true`
- `#practice.guide: player open true | closing -> #practice true`
- `old link /#practice.guide -> /practice/#practice.guide with the player true`
- `practice sw: video not cached true`

**tests/app-practice-landing.js:**
- `artifact version: no watch card true`
- `390 px: no sideways scroll true`

Plus `errs []` in each.

## Notes for the builder

- Look at the landing hero and the hub's greeting row at 390 px, in light and dark, and on desktop.
- The video has no sound track. If the player or a test expects one, say so in the pull request.

## Open questions

None.
