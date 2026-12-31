# Nothing is lost when a phone has signal but no internet

- **Status:** built
- **Size:** one pull request.
- **Touches:** `saveT`, `mergeQueued`, `assignCourts`, `saveLive` in src/carreau.html; `track` and the competition's writes in src/web-boot.js.
- **Depends on:** none

## Why

At a venue a phone is often on wifi or 4G that passes no data. It says it's online, so the app waited for the server. Check-ins were lost if the app was closed, a knockout winner didn't move on, and the score box and draw buttons stuck (bug sweep, 30 Dec 2026).

## What changes

- A change to the competition (a check-in, a setting) is kept on the phone until the server has it, and sent again when the app reopens. It's always merged, never written over another organiser's change.
- A score, draw or piste with no answer after 4 seconds carries on as it does offline, and syncs later. A late refusal is handled as for an offline phone.
- The connection light says "Weak signal · {n} waiting to sync".

## Not changing

A phone that knows it's offline. Season Calendar entries, publishing and payments still wait for the server's answer, because people need to know they arrived.

## Data and rules

None. On the phone: one `carreau-mq:` entry per waiting change, removed once saved, or after 30 days.

## New text

"Weak signal · {n} waiting to sync"

## Acceptance checks

`tests/web-weak-signal.js`.

## Open questions

None.
