# Pick the Winner after the last pick has closed

- **Status:** built in the pull request that adds this file (bug sweep 8 Dec 2026, #9; Sam: "the rest can be fixed")
- **Size:** one pull request.
- **Touches:** `renderPickPage` and `renderEvent` (the event note) in src/carreau.html; one translation line per language next to the Pick the Winner block.
- **Depends on:** none

## Why

Two weeks after the World Championships, snpetanque.com/worlds2026 still opens on "Your name · Join the game", though every round's picks closed on 22–24 Nov. Its footer still says results "update about every hour".

## What changes

- **Pick the Winner, for anyone who hasn't joined:** once every round's picks have closed, there's no join form. In its place: "This game has finished: every round's picks have closed." The leaderboard (or the event page's Leaderboard tab) shows the result as before. Players who joined see their page as before.
- **Event pages:** the event's note ("Results come from the official FIPJP results site and update about every hour.") shows only until the event's last day (`live.to` in src/events/<slug>.json).

## Not changing

The rules: a join after the last close is still accepted, but there's nothing to pick. The leaderboard, How to play, and the event page's tabs.

## Data and rules

None.

## New text

"This game has finished: every round's picks have closed.", in all 8 languages.

## Acceptance checks

Extend `tests/app-pick-setup.js`:
- `final still open: join form true | over false`
- `all closed: join form false | This game has finished: every round's picks have closed. | leaderboard true`
- `all closed fr: Ce jeu est terminé : tous les pronostics sont clos.`
- `errs []`

Screenshot: test-results/pick-finished-390.png.

## Notes for the builder

None.

## Open questions

None.
