# My game: more match scenes for pressure boules

- **Status:** ready to build (Sam, 8 Dec 2026, 17:10: "let's build more practice scenarios")
- **Size:** one pull request: data and text only.
- **Touches:** src/carreau.html: the pressure scenes from specs/practice-logger.md (the scene list and the rule that picks one), their translations; tests/app-practice-logger.js, tests/run.js
- **Depends on:** specs/practice-logger.md merged first

## Why

Pressure boules (The 30's last six, and Sudden death) each come with a match scene. There are only 4 per kind, so a player who does Sudden death twice a week sees the same ones over and over and they stop feeling like pressure. Twenty scenes, used without repeats inside a session, keep them fresh.

## What changes

### 1. Six more scenes of each kind

Add these to the logger's scenes, after `p4` and `s4`. Each must read well at any distance the call gives (point 6–10 m, shoot 6–9 m), so none of them names a distance.

| id | Kind | Scene |
|---|---|---|
| `p5` | point | They're holding 2, both about 40 cm away. Beat them both. |
| `p6` | point | Your partner has pointed short twice. Get one in close. |
| `p7` | point | Their shooter has no boules left. Get close and it's yours. |
| `p8` | point | They've just shot your boule away. Point back in. |
| `p9` | point | Final. 12–10 up. Your last boule could finish it. |
| `p10` | point | Their boule is 10 cm away and your shooter has none left. Beat it. |
| `s5` | shoot | Their boule is just in front of the jack. Miss and they score 3. |
| `s6` | shoot | Your partner pointed short. Their boule is holding: clear it. |
| `s7` | shoot | Semi-final. They're holding 4. One shot saves the game. |
| `s8` | shoot | You've missed your first shot. Same boule, second chance. |
| `s9` | shoot | Last mène before time. 9–10 down: this boule keeps you in it. |
| `s10` | shoot | They have no boules left. Shoot their holder and the mène is yours. |

### 2. No repeats inside a session

Replace "no scene twice in a row within a session" with: **within a session, a scene isn't used again until every scene of its kind has been used**, picked at random from the ones left. With 10 per kind, The 30 (3 + 3) and Sudden death (4 + 4) never repeat one. Calls are still made once at Let's go and saved with the run, so a resumed session keeps the same scenes.

## Not changing

- The existing 8 scenes, their ids and wording.
- How pressure boules are made (half point, half shoot, distances), scored and counted on the chart.
- Saved data: `scene` is still the scene's id.

## Data and rules

None. Saved sessions already hold `scene` as a string; the new ids are `p5`–`p10` and `s5`–`s10`.

## New text

The 12 scenes in the table above, in all 8 languages, with each country's pétanque terms (mène, holding, shooter, pointed).

## Acceptance checks

Extend **tests/app-practice-logger.js**:

- `scenes: point 10 | shoot 10 | ids unique true`
- `sudden death x50: scene repeats in a session 0` (start Sudden death 50 times with the run's calls made fresh each time; no session has the same scene twice)
- `the30 x50: scene repeats in a session 0`
- `French scene p9: ` followed by the French text (checks the new scenes are translated)
- `errs []`

## Notes for the builder

- Keep the scenes in one list with their kind, as the logger has them; pick with a shuffled copy per kind so "until every scene has been used" falls out naturally.
- Look at a pressure boule screenshot at 390 px with the longest scene (`p10` and `s10`) in English, French and German: the scene is large type and must not push the input below the fold.

## Open questions

None.
