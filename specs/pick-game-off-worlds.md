# Pick the Winner comes off the World Championships page

- **Status:** built in the pull request that adds this file
- **Size:** one pull request.
- **Touches:** src/events/worlds2026.json, the Guides page's list (`drawPage` in src/carreau.html), the event's share image.
- **Depends on:** none

## Why

Sam's decision (27 Dec 2026): shut down Pick the Winner on the site. The World Championships finished on 24 Nov. The game is switched off in the Men's Triples Setup, so its two tabs on snpetanque.com/worlds2026 have nothing of their own to show.

## What changes

- snpetanque.com/worlds2026 has three tabs, Triples, Nations Cup and Shooting, and opens on Triples.
- The game's old addresses (#pick, #leaderboard, #guide and players' private links) open Triples.
- The Guides page lists "How to play Pick the Winner" only while an event has a Pick the Winner tab.
- The page's link preview (title, description, image) is about the results, not the game.

## Not changing

- The game itself, its admin-only switch in Setup, its players and picks, and the guide video's file. An event file with `pick` and `board` tabs brings it all back for the next championship.
- The three competitions and their results.

## Data and rules

None.

## New text

None in the app. The event's share title and description are in English, in its file.

## Acceptance checks

tests/web-event-page.js:
- `no game, tabs: Triples, Nations Cup, Shooting | opens on triples results`
- `no game, old links: triples results / triples results / triples results / triples results`

tests/web-guides.js: the Guides page's list has no Pick the Winner until an event has the tab.

## Open questions

None.
