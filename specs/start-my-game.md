# A My game tile on the start page

- **Status:** ready to build (Sam, 9 Dec 2026, 13:27: "can we add a link to it on the homepage of sn petanque also, under hall of fame?")
- **Size:** one small pull request.
- **Touches:** src/carreau.html (the start page's tiles in the start screen render, a new `MYGAME_ICON` next to `TROPHY_ICON`, translations), tests/app-start-screen.js, tests/run.js
- **Depends on:** specs/practice-app.md merged (#246), so the link opens the My game app at /practice/.

## Why

My game now lives at snpetanque.com/practice as its own app, but nothing on the competition site's start page points to it. Sam wants a link there, under Hall of Fame.

## What changes

On the start page, in the row of tiles (`start-actions`), add one tile **straight after Hall of Fame** (before Support the site):

- **Icon:** `MYGAME_ICON`, drawn with `thIc` like the others: an eight-sided outline with a smaller filled eight-sided shape inside (a small player chart), in the My game blue `#185FA5` (the way the trophy is gold).
- **Name:** My game
- **Line:** Practice sessions and your own player chart
- **Link:** `/practice/` (same tab: it's the same site), not marked as external.

It shows always, like Season Calendar and Hall of Fame. While My game is switched off in #admin, the link still works: visitors see the landing page and every session's guide, with "My game opens soon." where the code box goes.

## Not changing

- The other tiles and their order (Stream a game, Season Calendar, Hall of Fame, then My game, then Support the site).
- The header buttons, the My game app itself.

## Data and rules

None.

## New text

- Practice sessions and your own player chart

("My game" already exists.)

## Acceptance checks

In **tests/app-start-screen.js**:

- `tiles: Season Calendar,Hall of Fame,My game,Support the site` (with streaming off; Stream a game first when it's on)
- `my game tile: href /practice/ | external false | icon true`
- `French tile line: ` followed by the French text
- `phone 390: no sideways scroll true`, and look at the start page screenshot at 390 px and on desktop, light and dark: the row now has one more tile and should still wrap neatly.

Plus `errs []`.

## Open questions

None.
