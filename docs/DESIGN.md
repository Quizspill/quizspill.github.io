# QuizSpill design notes (main app, not the games)

**Current look (Dec 18):** the owner asked for the look from before the Dec 8 redesign back, with today's layout and features kept. `styles.css` is the old style again: Poppins and Lato, `--light` #F9F9F9 on `--grey` #eee, the brand blue #2F65C8, rounded cards with soft shadows, boxed tabs, pill badges, the curved active sidebar item and the blue-to-green Play buttons. Newer parts (class tabs, Analytics tab, Next up card, results card, Quiz Maker review, the one-sheet sign-in) are styled to match. The redesign notes below are kept for history only.

Direction: **a classroom, not a startup dashboard.** The app should feel like paper, rulers, a whiteboard marker and a highlighter on a teacher's desk. It was redesigned with the avoid-ai-design skill to drop the template look (soft shadows on every card, gradients, pill buttons, uppercase labels, curved active tabs, colored side stripes).

## Tokens (styles.css `:root`)
| Token | Light | Dark (chalkboard) | Use |
|---|---|---|---|
| `--font` | Atkinson Hyperlegible | same | Every UI string. Built for readability, suits a school app. `--poppins`/`--lato` now point to it. |
| `--light` | #FFFFFF | #26332D | Paper / surfaces |
| `--grey` | #E9ECEF | #1C2722 | The desk behind the paper |
| `--dark` | #24272C | #EEF1EA | Text |
| `--dark-grey` | #5F6670 | #A9B5AC | Secondary text |
| `--blue` / `--blue-press` | #2F65C8 / #1F48A0 | #4A7FDD / #2F5FB5 | Actions; `--blue-press` is the 3px bottom edge of buttons |
| `--light-blue` | #E7EEFA | #2E4A55 | Active nav item, focused inputs |
| `--rule` | #CBD7EC | #3C4C44 | Notebook-rule lines: borders and row dividers |
| `--red` | #C8392F | #F0857A | Errors, delete |
| `--hi` | #FFE45C | #F0D75A | Highlighter: join codes and promo codes only |
| `--r` | 4px | same | One small radius for surfaces |

## Rules
- Surfaces are separated by a 1px `--rule` border, not shadows.
- Buttons: solid fill, radius 4, a 3px darker bottom edge that flattens on press. Sentence case, no pills.
- Labels and table headers are sentence case. Table headers get a 2px blue underline.
- Number tiles sit in one ruled strip with dividers, not separate floating cards.
- Tabs are underlined, not boxed. The sidebar's active item is a light-blue row with bold text.
- Join codes look highlighted with a marker (`--hi` background), in the normal font.
- Hover changes border color; nothing lifts or floats.
- Keyboard focus: a 3px blue outline on every interactive element.
- Sign-in is one sheet with a text link to switch between sign in and create account.
- Copy: commas instead of " · " separators, no em dashes in UI strings, empty states say what to do next.

## Kept on purpose (marked `avoid-ai-design-ignore` in code)
- C1: the reward cube gradients (they are the prize art).
- M4: the bounce when a pack opens (a reward moment).
- K2: the onboarding tour ring (it is a pointer, not a surface).
- K3: the blur behind the battle close button.
- SD4: the join-code input font.

## Scanner
`node <avoid-ai-design>/scripts/detect.mjs index.html styles.css app.js auth.js`
