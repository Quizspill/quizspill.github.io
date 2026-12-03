# Castle Defense: game spec

A new QuizSpill mini-game that replaces Connect 4 in the games list. It is a fantasy tower defense game in the same chunky retro pixel style as Asteroids (`games/asteroids.html`), with quiz questions built in. It is decided by the project owner, so don't change the decisions below without asking.

## Where it lives
- The game is one file, `games/towerdefense.html`, loaded in the app's game iframe like the other games (`?v=GAMES_V`).
- In `app.js`:
  - the GAMES list entry `connect4` is replaced by `{ id: 'towerdefense', name: 'Castle Defense', ... file: 'games/towerdefense.html' }`;
  - `GAME_DESC.towerdefense` is "Defend the castle".
- `games/connect4.html` is deleted, and the tests that used it switch to the new game.
- Old Connect 4 scores already saved in Firebase stay there untouched; they just stop showing up as a playable game.
- Shared code it uses:
  - `games/pixel.js` (`PX.map` for pixel sprites);
  - `games/quiz-modal.js` (`makeQuizModal` for the question popup);
  - the same postMessage contract as the other games: it receives `loadQuiz` and sends `gameEnd` with `{game:'towerdefense', quizId, won:false, score, answers}`.
- Canvas is drawn at 1/3 scale (chunky 3x3 pixels), like Asteroids. It must work on iPad (touch) and PC (mouse).
- No emoji in the UI.

## Core loop
- **One map:** a grass field with **one winding S-shaped dirt road** that runs from the left or top edge to the **castle**.
- **Enemies** walk along the road toward the castle.
  - The castle has **20 hearts**. Each enemy that reaches it removes hearts: 1 for normal enemies, more for brutes and bosses.
  - At 0 hearts the game is over.
- **Endless waves.** Each wave is harder than the last, and there is **a boss every 5 waves**. Score shows how far you got: the wave reached, plus points from kills.
- Between waves there is a short build phase with a "Start wave" button.

## Questions (both ways)
1. **Between waves:** after each wave, a few questions (3). Each right answer gives a big coin reward and each wrong answer a small one.
2. **"Get coins" button, usable anytime** (even mid-wave): the game pauses for 1 question. Right = big coins, wrong = small coins. This works like Asteroids ammo reloads.

With no quiz loaded (for example in tests), questions are skipped and count as right, the same as `quiz-modal.js` fallback.

## Defenders
- They are placed **anywhere on grass that's off the road**, not on fixed pads.
- They can't overlap each other or the road, and a ghost preview shows red where placement isn't allowed.
- They all stay where they are placed (none of them move).
- Every defender has the stats **range, damage, attack speed, and health**, and can be **upgraded with coins** (several levels; each upgrade raises those stats).
- Enemies can damage defenders. A defender at 0 health is destroyed, and you can rebuild it with coins.
- Health comes back two ways: a nearby **Healer**, or **paying coins to repair** it (a repair button on the selected defender).

| Defender | Role |
|---|---|
| Archer tower | Cheap, fast single shots. The basic tower. |
| Cannon tower | Slow, with splash damage that hits groups. Best against Orc Brutes. |
| Wizard | Magic bolt that also slows the enemy it hits. |
| Dragon | Expensive; fire breath that damages everything in a cone or area in front of it. Stays put. |
| Healer | Doesn't attack; slowly heals every defender in its range. |

The exact numbers (cost, damage, range, upgrade prices) are starting guesses for the balance pass.

## Enemies
| Enemy | Behavior |
|---|---|
| Slime | Slow, weak, comes in big groups. Splits into 2 small slimes when killed. |
| Goblin | Fast runner, low health. |
| Goblin Archer | Stops in range of a defender and shoots it, then keeps walking. |
| Orc Brute | Slow, lots of health and armor. Costs more hearts if it gets through. |
| Knight + army | Armored knight leading a squad of foot soldiers that march together. |

Killing an enemy gives a few coins and points.

## Bosses (every 5 waves, taking turns, tougher each time round)
The order is Dark Knight → Slime King → Orc Warlord → repeat. Each boss has a big health bar at the top of the screen.

- **Dark Knight:** charges fast in bursts and calls in a squad of knights.
- **Slime King:** splits into smaller slimes as it loses health.
- **Orc Warlord:** throws axes at defenders near the road and makes nearby orcs tougher.

The boss sprites are the redrawn 21x28 outlined designs the owner approved (tall and slim, dark outlines and shading, not squat). Option 1 (Troll King) was not picked.

## Look
- Fantasy castle: green grass, dirt road, a stone castle at the end, trees and rocks as decoration.
- All sprites are pixel-art drawn with `PX.map` and use dark outlines and shading, so they don't look low quality.
- HUD shows: hearts, coins, wave, score, the "Get coins" button, and the mute and new game buttons.
