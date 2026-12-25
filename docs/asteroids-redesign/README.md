# Asteroids redesign (design)

The pictures are mockups. Sections 1 and 2 are being built in the game; section 4 (enemies) is not built yet. The decisions, with what the owner said, are in `docs/roadmap.md`.

## Goal
Make Asteroids easier to read and make the rocket feel like the player's own. The screen and the rocket come first. Computer and iPad only.

## 1. Screen and controls (`layout-cockpit.png`)
- Dashboard along the bottom: lives, ammo count and bar, level and XP bar, score. The ship cannot fly behind it.
- Top left: stage name and progress bar (the boss health bar on boss stages, proposed). Top right: pause button, left of the app's close button (keep the top-right 64px clear).
- The HUD boxes, upgrade labels and key hints go away. Pause screen: resume, sound, New Game, owned upgrades and best score (key hints there are proposed).
- Computer: mouse and keyboard as now. iPad: drag anywhere to fly, hold FIRE at the right end of the dashboard. The move pad goes away. Check iPad portrait as well as landscape.
- Phones: hide Asteroids in the student game picker; an assigned Asteroids quiz says it needs a computer or iPad and opens the picker with the other games. This is in `app.js`. Teachers can still assign it from any device (proposed).

## 2. Rocket (`rocket-sheet.png`, rough art in `ship-mockup.js`)
- Same red and white rocket, bigger, leans when turning, one visible part per upgrade. Hit area unchanged.
- To fix from the mockup: make the Bouncing and Ice parts look clearly different. Fire Rate and Damage have no part drawn yet.

## 3. Upgrade screen (`up-cards2-pc.png`, `up-cards2-ipad.png`)
- Three equal cards centered above the dashboard; the player's own rocket wearing the part, new part outlined in gold (blinks, then snaps on when picked, proposed); NEW or LEVEL UP; level blocks. One click or tap picks. Keys 1 to 3 keep working.

## 4. Enemy fleet and damage (`fleet-scene.png`, `fleet-sheet.png`, `fleet-damage.gif`, `fleet-damage.png`; code in `fleet-mockup.js`, runs in `fleet-demo.html`)
What the owner asked for: no aliens; a Star Wars feel that matches the warships in the graveyard background; the boss smaller and facing the player; TIE-style fighters; bombers of the same family with obvious bombs; shield ships; damage that is accurate for every shot.

- Drawn with the graveyard's own shape tools, steel ramps, light and shadow rules, at the game's one art pixel. No cartoon outline, no purple. A 1px near-black edge keeps the ships apart from the wrecks.
- **Mothership** (100x68 art pixels, was 49x25): faces straight down, command tower, four twin guns, red main gun on the nose. The current boss hit box is too small for it.
- **Fighter:** flies across and shoots. **Bomber:** flies over and drops its two striped bombs; the bombs can be shot. **Shield ship:** its honeycomb field blocks shots for itself and whatever is behind it; pops after about 4 hits, comes back after a few seconds.
- **Enemy shots:** red laser bolts instead of pink orbs (see the scene).
- **Damage, shot by shot:** find the hull pixel the shot meets, add a hit there, redraw. The hit tears a ragged hole with burnt decks showing, some holes burn, and any piece no longer joined to the main part falls away. A gun that is shot off goes dark and stops firing. In the shield, the cells go out where the shot lands (the mockup's gap is placed by hand).
- The shot should stop at the first hull pixel left, not at a fixed box, or shots will burst in empty space where a wing used to be. Something must always be left to hit until health reaches 0.
- Hole size follows damage: bigger with the Damage upgrade, smaller on later bosses with more health, so the hull runs out about when the health does. The mockup uses radius 0.17 + 0.0025 per hit for 40 health, and 0.42 for a 3-health fighter.
- Redraw only when hit. One Mothership redraw took about 8 ms on the machine used here; test on a school laptop and join hits that land in the same frame..
- Proposed by the designer, shown to the owner without objection, to tune in play: the moves, the 4-hit shield, guns stopping, the numbers.
- The mockup never draws a damaged bomber or shield ship hull; pass `hits` through to `draw()` the same way as `scout()`.
- The owner was told the fighters look close to a real film design owned by Disney, and that changing the panel shape is easy if the site goes public or earns money.

## Still open (ask the owner)
- Do the fleet ships replace the aliens on every stage, or only near the graveyard? Only the graveyard has been tried.
- Removing Bullet Speed, Magnet and Piercing was proposed; the owner has not objected but has not said yes in words.
- Starting ammo: about 20 instead of 10 was proposed.
- The special move charged by right answers: not chosen (Nova Blast or Dash were the ideas).
- Numbers for the six new upgrades.

## Keep working
The quiz flow, the `quizAnswer` and `gameEnd` messages, and the `window.__galaxy` test hook. Tests that check the old HUD, move pad and upgrade cards will need updating.
