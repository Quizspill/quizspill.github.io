# Asteroids redesign: screen and rocket (design)

Nothing here is built in the game yet. The pictures are mockups. The decisions, with what the owner said, are in `docs/roadmap.md`.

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

## Still open (ask the owner)
- Removing Bullet Speed, Magnet and Piercing was proposed; the owner has not objected but has not said yes in words.
- Starting ammo: about 20 instead of 10 was proposed.
- The special move charged by right answers: not chosen (Nova Blast or Dash were the ideas).
- Numbers for the six new upgrades.

## Keep working
The quiz flow, the `quizAnswer` and `gameEnd` messages, and the `window.__galaxy` test hook. Tests that check the old HUD, move pad and upgrade cards will need updating.
