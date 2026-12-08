# The organiser login link logs in by itself

- **Status:** built in the pull request that adds this file (bug sweep 8 Dec 2026, #11; Sam: "the rest can be fixed")
- **Size:** one pull request.
- **Touches:** `handleHash` (its `#login` line), new `loginWithLink`, and `watchOrg` (one flag) in src/web-boot.js. New tests/web-login-link.js.
- **Depends on:** none

## Why

The admin's "Login link" (`snpetanque.com/#login.<code>`) is meant to log the organiser in. On a phone opening it fresh, it only filled the code in, and they had to tap Log in (seen in the 8 Dec live check). `handleHash` checked `loginMode()` straight after sign-in, before the site settings had loaded, so organiser login still looked off.

## What changes

Opening the login link logs the organiser in as soon as the site settings and the device's own login are known (a second or two). Then the page shows "You're logged in with code …".
- A device already logged in (with that code or another) stays as it is, and the code is only filled in.
- With organiser login off, the code is only filled in, as before.

## Not changing

The login page, the codes, the admin's "Login link" text.

## Data and rules

None.

## New text

None.

## Acceptance checks

New `tests/web-login-link.js`, at 390 px on a fresh device:
- `login link: logged in true | within 15 s true | address #login | org {"active":true,"canCreate":true}`
- `second link on a logged-in phone: code kept true`
- `errs []`

## Notes for the builder

`loginWithLink` polls every 100 ms (up to 15 s) for `SITE.loaded`, `AUTH.user` and the first snapshot of `organisers/{uid}` (`ORG.seen`), like `startNew` does for `#new`. It stops if the visitor has left the login page.

## Open questions

None.
