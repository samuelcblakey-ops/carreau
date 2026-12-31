# Open from the saved copy when the signal is weak

- **Status:** built
- **Size:** one pull request.
- **Touches:** the page branch of the fetch handler in public/sw.js (My game's worker is made from it).
- **Depends on:** none

## Why

A phone that has visited before always waited for the newest copy of the page, with a blank screen on a weak signal. It used its saved copy only with no connection at all.

## What changes

- If the newest page hasn't arrived within 2 seconds, the saved copy opens. The newest is saved in the background for next time.
- Good connection: the newest opens. No connection: the saved copy opens. Nothing saved: it waits. All as before.

## Not changing

Live scores and draws, which always come from the database. Versioned files and videos.

## Data and rules

None.

## New text

None.

## Acceptance checks

`tests/web-page-timeout.js`; `web-pwa` and `web-offline` still pass.

## Open questions

None.
