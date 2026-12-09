# My game: "Add to your home screen" prompt

- **Status:** ready to build (Sam, 9 Dec 2026, 10:52: option A, My game as its own home-screen app)
- **Size:** one pull request.
- **Touches:** src/carreau.html (an install card on My game's landing and hub, in app mode only), src/web-boot.js (catching the browser's install event on the practice page, if that's where install code lives), tests/app-practice-install.js, tests/run.js
- **Depends on:** specs/practice-app.md merged first (the card installs the My game app it defines)

## Why

The My game app only helps if players add it to their phones. Android browsers can show an install button; iPhones can't, and most people don't know about Share → Add to Home Screen. A small card on the landing and the hub covers both.

## What changes

### 1. When the card shows

Only in My game mode (`window.SN_APP === "mygame"`), and only when all of these are true:

- the page isn't already running as an installed app: not `matchMedia("(display-mode: standalone)")` and not `navigator.standalone`
- it's a phone or tablet: `matchMedia("(pointer: coarse)")`
- the player hasn't tapped "Not now" on this device in the last 30 days (`localStorage` key `mygame-install-later`, the time they tapped it; wrap reads and writes in try/catch)
- either the browser has offered installation (a `beforeinstallprompt` event was caught and saved) **or** it's an iPhone or iPad (`/iPhone|iPad/` in the user agent, or a Mac user agent with touch)

Where:

- **Landing:** in "Get started", under the code box (or under "My game opens soon." when My game is switched off).
- **Hub:** under the "Hello, {name}" greeting.

### 2. What it says and does

A card in the hub's panel style, with the small blue My game icon on the left:

- **Heading:** "Add My game to your home screen"
- **Line:** "It opens straight into your practice, works without signal and sits next to your other apps."
- **When the browser can install** (Android, desktop Chrome on a touch device): a button **Add to home screen**. It calls the saved event's `prompt()`. If the player accepts, the card goes; if they dismiss the browser's box, the card stays.
- **iPhone and iPad:** no button, instead two steps with small icons: "1. Tap Share (□↑) at the bottom of Safari." "2. Choose Add to Home Screen." When the player is linked, a third line: "The home-screen app asks for your player code once more."
- **Not now:** a plain text button that hides the card for 30 days on this device.
- When the browser reports the app installed (`appinstalled`), the card goes.

The full site's own install prompt, if it has one, never shows in My game mode.

## Not changing

- The full site and its install behaviour.
- The landing's and hub's other content.

## Data and rules

None (one `localStorage` key on the device).

## New text

- Add My game to your home screen
- It opens straight into your practice, works without signal and sits next to your other apps.
- Add to home screen
- 1. Tap Share (□↑) at the bottom of Safari.
- 2. Choose Add to Home Screen.
- The home-screen app asks for your player code once more.
- Not now

Use each phone's own wording for Share and Add to Home Screen in every language (as iOS shows it in that language).

## Acceptance checks

**tests/app-practice-install.js** (app mode, a phone viewport with touch):

- `android: card true after beforeinstallprompt | button Add to home screen | click calls prompt true`
- `android accepted: card false`
- `iphone: card true | steps 2 | code line true (linked) | code line false (not linked)`
- `installed (standalone): card false`
- `not now: card false | after reload false | after 31 days true`
- `desktop (fine pointer): card false`
- `full site: card false`
- `phone 390: no sideways scroll true`, screenshots `practice-install-android-light.png`, `practice-install-iphone-light.png`, `practice-install-iphone-dark.png`

Plus `errs []`.

## Notes for the builder

- `beforeinstallprompt` fires early: catch it as soon as the page starts (call `preventDefault()` and keep it), then let the card use it.
- Look at both versions of the card on the landing and the hub at 390 px in light and dark.

## Open questions

None.
