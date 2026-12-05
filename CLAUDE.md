# QuizSpill: notes for Claude

Read `docs/roadmap.md` first. It holds the current state of the app and the planned upgrades, including decisions still marked TBD. Update it when the owner decides something.

## How the owner likes to work
- Ask questions one topic at a time until the goal is fully clear. Don't build on assumptions.
- Explain technical choices in plain language, and flag anything costly or hard to undo.
- Build in small stages the owner can review.
- Show screenshots before pushing visual changes.
- Commit locally. Push and open a pull request only when the owner says "push" or "push it".
- No emoji in the UI. Don't rename things that weren't asked about.
- Don't change Firebase rules or the data layout without asking.

## Checks
- Tests: `PW_CHROMIUM=/opt/pw-browsers/chromium npx playwright test --trace off` (Playwright; the full run takes a few minutes).
- After changing anything in `games/`, bump `GAMES_V` in `app.js`. After changing `app.js`, bump its `?v=` in `data.js` and `data.js`'s `?v=` in `index.html`. After changing `styles.css`, bump its `?v=` in `index.html`.
