# Tower Defence: game spec (3D rebuild)

This replaces the old pixel-art "Castle Defense" spec. The old game is still in git history (`games/towerdefense.html` before the rebuild).
Everything below was decided by the project owner, one question at a time. Don't change a decision without asking.
Items marked **(choice)** were filled in by Claude as sensible defaults; the owner can still change them.

## Summary
A brand-new **3D** tower defense game: **stone castle towers vs alien UFOs**, built from the free Kenney Tower Defense Kit (CC0, 3D models).
Students build towers on grass beside a path while UFOs fly to their castle. Quiz questions earn the coins that pay for towers and upgrades.

## Where it lives
- It replaces the old Castle Defense game: same file `games/towerdefense.html` and same game id `towerdefense`. Old assignments and saved scores keep working.
- The name shown in the games list is **"Tower Defence"** (owner's wording; confirm the spelling, "Defence" or "Defense").
- It uses the same postMessage contract as the other games.
  - It receives `loadQuiz`.
  - It sends `quizAnswer` per answer and `gameEnd` with `{game:'towerdefense', quizId, won:false, score, answers}`.
- The question popup is the shared `games/quiz-modal.js`.
- It must work on iPad (touch, Safari) and PC (mouse). No emoji in the UI.

## The Farm game is deleted (same change)
- Delete `games/farm.html`, `games/farm/`, the farm tests, and the Farm entry in the games list.
- Old assignments that name `farm` open Tower Defence instead (like `connect4` → `towerdefense`).
- Farm scores already saved in Firebase stay untouched.
- The roadmap's farm sections are marked as removed.

## Look
- Real 3D, drawn live with the Three.js library, using the kit's GLB models and its single shared color texture.
- **Camera: full control.** Rotate, tilt and zoom freely.
  - Touch: one finger rotates, two fingers pinch to zoom and drag to pan.
  - Mouse: left-drag rotates, wheel zooms, right-drag pans.
  - A "reset view" button returns to the default angled view of the whole map.
  - Tapping (not dragging) selects a tile or tower.

## Maps (3, all open from the start)
1. **Grass:** green meadow with a river crossed by the path on bridges.
2. **Autumn:** the kit's orange autumn colors (its "Variation A" texture).
3. **Snow:** the kit's snow tiles.
- Each map is a grid of kit tiles: a path from a UFO spawn pad to the castle, with trees, rocks and crystals as decoration.
- The exact path shapes are a **(choice)**, to be shown to the owner as screenshots.
- A map picker opens the game. You can **switch maps at any time** (from a button in the game), which starts that map fresh.

## Waves
- **Endless waves** on every map. Each wave is harder than the last.
- **Nothing is saved between plays.** Every map starts at wave 1, every time.
- Between waves there is a short build phase with a "Start wave" button.
- The castle has hearts **(choice: 20)**. A UFO that reaches it costs hearts. At 0 hearts the game is over: show the wave reached and score, send `gameEnd`, and offer "Play again".
- Score: wave reached plus points for UFOs shot down.

## Mothership boss: every 10 waves (waves 10, 20, 30...)
- A giant UFO (a scaled-up kit UFO) with a big health bar at the top of the screen.
- It drops smaller UFOs as it flies, and it gets tougher each time.

## Towers (5)
- Build on **any empty grass tile** next to the path or anywhere off it. Not on the path, water, trees or rocks.
- Placement: tap a tile, then pick a tower from a build menu. Invalid tiles show red.
- Each tower is a stone tower body from the kit with a weapon on top that **turns to aim**.

| Tower | Role |
|---|---|
| Ballista | Cheap, fast arrows, one UFO at a time. The basic tower. |
| Cannon | Slow cannonballs with splash damage that hit a group. |
| Catapult | Longest range, lobs boulders in an arc, slowest and hardest-hitting. |
| Turret | Rapid-fire bullets, short range. |
| Crystal tower | The kit's purple crystal tower: magic that slows UFOs. |

- Stats: range, damage, fire rate and health. All numbers are starting guesses for a balance pass.

### Upgrades: the stone changes color
- 4 levels: **grey → bronze → silver → gold**. Each costs coins and makes the tower stronger (damage, range, fire rate).
- Tower health and repair (because UFOs fight back): a selected tower shows its health. "Repair" costs coins. A destroyed tower is gone, and its tile is free to build on again.
- Selling a tower for part of its cost is a **(choice)**.

## UFOs: they fight back and abduct
The kit has 4 UFO designs (a, b, c, d), each also in an armed version, plus a tractor beam.
- They hover along the path to the castle.
- Kinds (which model plays which kind is a **(choice)**):
  - **Scout:** fast, weak.
  - **Saucer:** the basic UFO.
  - **Tank:** slow, lots of health.
  - **Gunship:** the armed model. It stops and zaps nearby towers, damaging them.
  - **Abductor:** uses the tractor beam to lift a tower away. The beam takes a few seconds; shoot the UFO down in time and the tower is saved. If not, the tower is lost.
- Each UFO shot down gives a few coins and points.

## Questions earn coins
1. **Between waves:** a few questions **(choice: 3)**. A right answer gives big coins, a wrong one small coins.
2. **"Get coins" button, usable any time:** the game pauses for 1 question, with the same rewards.
- With no quiz loaded (tests), questions are skipped and count as right, like `quiz-modal.js` already does.

## Built (Dec 2026)
- `games/towerdefense.html` (all game code), `games/td/lib/` (Three.js r170 and its GLTF loader and orbit controls, MIT), `games/td/models/` (the kit's GLB models and its two textures, CC0; license in `LICENSE-kenney.txt`).
- Numbers as built (to be balanced):
  - Start: 150 coins and 20 hearts.
  - Question rewards: right = 40 + 5 x wave, wrong = 10.
  - Upgrade costs: 70%, 100% and 140% of the tower's price. Selling gives back 60% of what was spent.
  - Gunships zap towers within 2.3 tiles every 2.4 s. Abductors beam for 4 s.
  - The mothership has 420 health the first time and +60% each time after; it drops a scout every 3.2 s.
- The name shows as "Tower Defence" (owner's spelling; change `GAMES` in `app.js` and the title in the game to switch to "Defense").
- On an upright phone the camera turns so the map's long side runs down the screen.
- Look update (owner's request, Dec 2026):
  - Each map is a floating island in the sky: soil and rock under the tiles, rocky spikes hanging below. There is no ground plane around the map.
  - The camera goes all the way round, including over the top and underneath. Panning stays over the island.
  - A loading screen with a progress bar and game tips.
  - The UI has glass panels, one stats bar, round icon buttons and a wave progress line.
  - Real 3D pictures of each tower in the build menu, and map previews in the map picker.
  - A range circle shows around a selected tower; on a computer, hovering over a tower in the build menu shows its range.
- Test hooks: `window.__td` (see the bottom of the game file).

## Open questions for the owner
- Spelling of the name: "Tower Defence" (used now) or "Tower Defense".
