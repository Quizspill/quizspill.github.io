# Kings and Pigs: build plan (game id `kingspigs`)

This plan is the contract for three builders working in parallel. Names, numbers and signatures here are fixed;
if you must change one, say so in your final report instead of silently changing it.
Art: "Kings and Pigs" by Pixel Frog (free pack), already renamed into `games/kingspigs/img/` (table in section 3.6).

## 1. Game design

The human King storms the pigs' castle, room by room. Side view, pixel platformer-brawler. 10 rooms; the last is
the throne room with the King Pig. Every room is closed: clear every pig and the exit door opens. No pits, no
backtracking (the entry door closes behind the King).

Units: world pixels at 1x art scale, tile = 32 px, y grows down, speeds in px/s, times in seconds.
Every entity's `x, y` is its **feet centre** (bottom middle of its hit box).

### 1.1 The King (player)
| Thing | Value |
|---|---|
| Hit box | 18 w x 26 h (feet centre anchored) |
| Run | max 150 px/s; ground accel 1800, air accel 1200, ground decel 2200 px/s² |
| Gravity / max fall | 1400 px/s² / 520 px/s |
| Jump | vy = -460 (about 2.3 tiles high); release while rising: `vy *= 0.45` once (variable height) |
| Coyote time / jump buffer | 0.10 s / 0.12 s |
| One-way planks (`=`) | land on them from above only; holding Down + Jump drops through (0.2 s ignore) |
| Hammer | anim `king/attack` 3 frames at 0.1 s. Hit box active in frames 0 and 1 only: from `x + face*6` to `x + face*40`, from `y-40` to `y` (34 x 40). Each entity can be hit once per swing. Next swing allowed 0.35 s after the last started. Works in the air. Costs 1 Power (see quiz). |
| Hearts | 3 (max 3). Shown in the pack's Live Bar |
| Getting hit | lose `dmg` hearts, anim `king/hit` 0.3 s with no control, knockback vx = 180 away from `fromX`, vy = -220, then 1.2 s of i-frames (sprite blinks every 0.08 s) |
| 0 hearts | anim `king/dead` (plays once, holds last frame 0.6 s), then the revive question (section 2) |
| Doors | arrive with `king/door-out` at the entry door; leave with `king/door-in` at the open exit door. No control during either. |
| Anims | idle (ground, still), run (ground, moving), jump (vy < 0), fall (vy >= 0 in air), ground (1 frame, 0.1 s after landing from a fall of > 0.25 s), attack, hit, dead, door-in, door-out |

Entering the exit door: standing on the ground, overlapping the open exit door (24 x 40 box), and pressing Jump/Up
enters it instead of jumping. A "Door" touch button is not needed.

### 1.2 Enemies and objects
Sheets face left (pigs, cannon) except the King (faces right). `face` is +1 right, -1 left.
"Sees the player" = |dx| < range and |dy| < dyMax (48 for `pig`, `boxhide`, `kingpig`; 160 for `boxpig`, `bombpig`; 24 for a cannon) and no solid tile on the straight line between their chests
(sample every 16 px with `KP.solidAt`). All pigs: when hit by the hammer they lose 1 HP, play `hit` 0.3 s,
get knockback vx = 140*face-of-King, vy = -160, and ignore further hits for 0.25 s. HP 0: play `dead` once,
then `dead = true`. Killing a pig: `KP.addScore(25)`, 50% chance to drop 1 `diamond`.

| Type (`t`) | HP | Behaviour |
|---|---|---|
| `pig` | 2 | Patrol 45 px/s, turns at walls and ledge edges (no floor 2 px ahead of its front foot). Sees player (range 160): bubble `bang` once, chase 75 px/s (still stops at ledges). Within 26 px horizontally: `attack` (5 frames at 0.07 s); damage box active on frames 2-3: from `x+face*4` to `x+face*24`, `y-20` to `y`, `KP.hurtPlayer(1, x)`. Attack cooldown 1.0 s. Loses sight for 2 s: bubble `question`, back to patrol. |
| `boxpig` | 2 | Stands with a box overhead (`boxpig/idle`), turns to face the player. Sees player (range 220): `boxpig/throw` (5 frames at 0.08 s), on frame 3 spawns `thrownbox` at (x+face*8, y-24) with vx = 160*face, vy = -220. After throwing it becomes a plain `pig` (switch its sheets to `pig/*`, keep HP and position, `t` stays `boxpig`). |
| `bombpig` | 2 | Stands still, faces the player. Sees player (range 260): every 2.4 s plays `bombpig/throw` (5 frames at 0.08 s); on frame 3 spawns `bomb` at (x+face*8, y-18) with vx = clamp(dx*1.1, -200, 200), vy = -260; then `bombpig/pick` (4 frames) and `idle`. 30% chance of bubble `boom` when throwing. |
| `boxhide` | 3 | A pig hiding in a box. Idle: `boxhide/look` plays once every 2 s, else frame 0. Player within 120 px: `anticipate` 0.2 s, then hop toward the player vy = -300, vx = 110*face (`jump` up, `fall` down), `ground` 0.15 s on landing, repeat after 0.8 s. Touching the player while airborne: `KP.hurtPlayer(1, x)`. On death: 4 `piece` entities fly out and it drops 1 `diamond`. |
| `cannon` | - | Not an enemy, cannot be hurt. Param `face` (default -1). When made it also spawns its `matchpig` 24 px behind it (opposite the muzzle), facing the cannon. Cycle while its match pig lives and sees the player on the muzzle side (range 400): every 3.0 s matchpig plays `light-match` then `light-cannon`; on the last frame the cannon plays `shoot` (4 frames at 0.08 s) and on shoot frame 1 spawns `ball` at muzzle (x + face*12, y - 10), vx = 240*face, no gravity. |
| `matchpig` | 1 | Only made by a cannon. Idle `match-on`. Is an enemy (counts for room clear). Dead: the cannon never fires again. Has no dead sheet: on death spawn 2 `piece`s and set `dead`. |
| `kingpig` (boss) | 12 | Drawn at 2x scale (hit box 36 x 40). Room start: bubble `hello`. Walks 60 px/s toward the player (85 px/s once HP <= 6). Within 40 px: `attack` (5 frames at 0.07 s), damage box frames 2-3, 44 px in front, dmg 1, cooldown 1.2 s. Every 4 s: jump toward the player vy = -380, vx = 140*face. Hit: knockback 60 (not 140), i-frames 0.4 s, bubble `wtf` on the first hit, `no` when HP reaches 3. HP <= 6 the first time: `KP.spawn` a `pig` at each `adds` tile (param, list of 2 tile x's, same floor as the boss). Player hurt by the boss: bubble `loser`. Sets `KP.boss = this` when made. On death anim end: `KP.onBossDead()`, `KP.addScore(500)`. |
| `box` | 1 | Crate, not solid, not an enemy. Hammer or bomb: `box/hit` 0.1 s then breaks into 4 `piece`s and drops its `drop` param: `'diamond'` (1), `'diamonds'` (3), `'heart'`, or nothing. |
| `diamond` / `heart` | - | Pickups. Optional `vx, vy` (pop out when dropped: default vy = -200, gravity on, land on floors). Player touches: anim `items/*-hit` 0.2 s then gone. Diamond: `KP.addDiamonds(1)`. Heart: `KP.addHeart()`. |
| `bomb` (made by B) | - | `bomb/on` from spawn, gravity, bounces off walls (vx *= -0.5), ground friction 400 px/s². Fuse 1.6 s from spawn, then `bomb/boom` (6 frames at 0.07 s) centred at (x, y-8): on frame 0, `KP.hurtPlayer(1, x)` if the King's centre is within 40 px, calls `hitBy(blastBox, sign)` on every other entity whose bbox overlaps the 80 x 80 blast box, `KP.shake(0.25)`. Hammer hit: kicked vx = 240*face, vy = -220 (fuse keeps running). |
| `thrownbox` (made by B) | - | `box/idle`, gravity. Touches player: hurt 1, breaks. Hits a wall/floor or the hammer: breaks into 4 `piece`s. |
| `ball` (made by B) | - | `cannon/ball`, radius 6, no gravity. Touches player: hurt 1, gone. Enters a solid tile: gone (spawn 2 `piece`s). Hammer can't hit it. |
| `piece` (made by B) | - | Box debris: random `box/piece1..4`, vx ±(40..120), vy -(120..220), gravity, fades out over 0.8 s, then `dead`. |
| `bubble` (made by B) | - | Speech bubble that follows an owner entity (see `KP.bubble`). In anim 3 frames at 0.1 s, holds the last In frame 1.0 s, Out anim 2 frames at 0.1 s, then `dead`. Tail sits 2 px above the owner's head. One bubble per owner at a time (a new one replaces the old). |

### 1.3 Rooms (Builder C designs the exact grids)
| # | Name | Content (minimum) |
|---|---|---|
| 1 | Gatehouse | 2 `pig`, 2 `box` (diamond, heart). Flat, one step. Teaches move, jump, hammer. |
| 2 | Barracks | 3 `pig`, one-way planks on two levels, `box` with `diamonds`. |
| 3 | Storeroom | 1 `boxpig` on a ledge, 2 `pig`, 3 `box`. |
| 4 | Powder room | 1 `bombpig` up high, 2 `pig`. |
| 5 | Crate hall | 3 `boxhide`, 3 `box` (one heart). |
| 6 | Gun deck | 1 `cannon` (with its match pig) firing along a long floor, 2 `pig` on planks above. |
| 7 | Armoury | 1 `boxpig`, 1 `bombpig` on two levels, 2 `pig`. |
| 8 | Tower stairs | Tall room (at least 16 tiles high), climb by planks; 2 `pig`, 1 `bombpig` at the top, 2 `box`. |
| 9 | Great hall | 2 `cannon`, 2 `boxhide`, 1 `bombpig`, 1 `pig`, 1 heart box. |
| 10 | Throne room | `kingpig` with `adds`, 2 heart `box`es. No exit door. |

Room rules (checked by `KP.checkRoom`): every row the same length; width 16-40 tiles, height 9-20; the outer
border is solid; doors stand on a floor (tile under the door is `#`), with air in the door tile and the tile above it;
entry and exit doors at least 6 tiles apart; every enemy, pickup and box spawn is on a floor (`#` or `=` below);
the exit door and every spawn can be reached from the entry door with: walk on floors, step/jump up at most 2
tiles, jump across a gap of at most 2 tiles, drop down any height, pass up through `=` planks.
Decor: some `window`/`window2`/`banner` per room so rooms don't look empty.

### 1.4 Score
Diamond +10 (inside `KP.addDiamonds`), pig +25, room cleared +100 (core, when the exit door opens), boss +500,
heart picked up at full hearts +20. `getScore()` returns this number.

## 2. Quiz design (GameKit)

The quiz is the King's hammer power. Swinging costs Power; questions refill it. Doors ask a question too.

`var K = GameKit({ id: 'kingspigs', ammo: 12, gainCorrect: 8, gainWrong: 3, maxWrong: 5, onUpdate: hud, getScore: function () { return score; }, restart: restart });`
- `K.ammo` is **Power** (start 12). Each swing that starts costs 1 (hits or misses).
- Core builds its three questions with `makeQuizModal` (like `platformer.html` does), sharing one `qOpen` flag and
  one `qIdx` counter, and its own `onAnswer` that pushes `{qIdx, correct}` to `K.answers` and increments `K.wrong`
  only for "counted" questions. All titles/subs/feedback below are passed in (no em dashes, no emoji):

| Question | Opens when | Right | Wrong | Strike? |
|---|---|---|---|---|
| Power | Attack pressed with `K.ammo <= 0` (instead of swinging) | +8 Power | +3 Power | yes |
| Revive | King's dead anim finished | hearts = 3, King reappears at the entry door (`door-out`), 2 s i-frames; enemies keep their state | hearts = 1, same respawn | yes |
| Door | After `king/door-in` at an open exit door | +4 Power, +5 diamonds | nothing | no |

- While any question is open, the world is frozen: no update steps, held keys cleared, input ignored.
  The canvas keeps drawing the frozen frame.
- After a counted question's Continue: if `K.wrong >= 5` then `K.end(false)` (lost); else carry on.
- Win: `KP.onBossDead()` → mode `won`, 1.2 s later `K.end(true)`.
- `K.end` fires exactly once per run (GameKit's `k.over` guards it); never open a question once `K.over` is true.
  GameKit posts `gameEnd`; the modal posts `quizAnswer` per answer. Nothing else is posted.
- `restart()` (GameKit's Play again): score 0, diamonds 0, hearts 3, Power 12 (GameKit resets `K.ammo`), room 1, mode `play`.
- No questions loaded: `makeQuizModal` already gives the right-answer reward at once. Opened standalone, GameKit adds 2 test questions.
- HUD shows: hearts, diamonds, Power, strikes `n/5`.

## 3. Tech architecture

### 3.1 Files and owners (no file is edited by two builders)
| Builder | Owns (creates/edits only these) |
|---|---|
| A core | `games/kingspigs.html`, `games/kingspigs/core.js` (optional; A may keep everything inline) |
| B enemies | `games/kingspigs/enemies.js` |
| C world + integration | `games/kingspigs/rooms.js`, `app.js` (GAMES, GAME_DESC, GAMES_V), `data.js` (`app.js?v=`), `index.html` (`data.js?v=`), `tests/games.spec.js`, `tests/app.spec.js` (its exact games-list test at line ~113 must gain `kingspigs`), `docs/roadmap.md` (games list line) |
| nobody | `games/quiz-modal.js`, `games/pixel.js`, `games/kingspigs/img/**` (read only), `playwright.config.js`, `styles.css` |

### 3.2 Load order in `games/kingspigs.html` (A writes it; bump `?v=` when a file changes)
```html
<script src="quiz-modal.js?v=3"></script>
<script src="pixel.js?v=3"></script>
<script src="kingspigs/rooms.js?v=1"></script>
<script src="kingspigs/enemies.js?v=1"></script>
<script src="kingspigs/core.js?v=1"></script>   <!-- or A's inline script, last -->
```
Every file starts with `window.KP = window.KP || {};` and only **defines** things at load time. Nothing in
rooms.js or enemies.js may call a core function at load time. Core boots last (preload images, then title screen).
Plain ES5-style functions in an IIFE, `'use strict'`, no modules, no build step, no libraries.

### 3.3 Room data (C, `rooms.js`)
```js
KP.ROOMS = [ {
  name: 'Gatehouse',
  grid: [            // one string per tile row, all the same length
    '################',
    '#..............#',
    '#....====......#',   // '#' solid, '.' air, '=' one-way plank (top surface = tile top)
    '################' ],
  doorIn:  [2, 7],   // [tx, ty]: the air tile the door stands in (floor is tile ty+1)
  doorOut: [13, 7],  // null in the last room
  ents: [ { t: 'pig', x: 8, y: 7 }, { t: 'box', x: 10, y: 7, drop: 'heart' },
          { t: 'cannon', x: 5, y: 7, face: 1 }, { t: 'kingpig', x: 12, y: 7, adds: [4, 20] } ],
  deco: [ { k: 'window', x: 4, y: 2 }, { k: 'banner', x: 9, y: 1 } ]   // tile coords of the deco's top-left
}, ... ];
KP.renderRoom(room)  // -> HTMLCanvasElement, (cols*32) x (rows*32), back wall + terrain + planks + deco, at 1x.
                     //    Uses KP.img('tiles/terrain') and KP.img('tiles/decorations'); called by core after preload.
KP.checkRoom(room)   // -> array of problem strings, [] when the room follows every rule in 1.3. Pure, no DOM.
```
Spawn `x, y` in `ents` are tile coords; `x` may be fractional (`8.5`). Core converts with
`wx = tx*32 + 16`, `wy = (ty+1)*32` (feet on the floor below) before calling `KP.makeEntity`.
Param `face` is optional (default: toward the entry door). `kingpig.adds` are tile x's.

Tiles in `tiles/terrain.png` (19 x 13 tiles of 32 px; `[col,row]` in tile units). Solid `#` uses the top half,
picked by which of its 4 neighbours (U, D, L, R) are also solid (outside the grid counts as solid):

| Solid neighbours | Tile | Solid neighbours | Tile |
|---|---|---|---|
| none | [5,5] | D R | [1,1] |
| R | [1,5] | D L | [3,1] |
| L | [3,5] | D L R | [2,1] |
| L R | [2,5] | U R | [1,3] |
| D | [5,1] | U L | [3,3] |
| U | [5,3] | U L R | [2,3] |
| U D | [5,2] | U D R | [1,2] |
| U D L R | [2,2], or an inner corner if a diagonal is air: DR air [7,1], DL [8,1], UR [7,2], UL [8,2] | U D L | [3,2] |

Air `.` and `=` get the back wall: the same table on the bottom half (add 6 to `row`; e.g. centre [2,8]),
with "neighbour is air" in place of "neighbour is solid". Builder C checks the result by screenshot and may swap a
tile if it looks wrong. Planks `=` from `tiles/decorations.png` (7 x 6 tiles): left end [2,1], middle [3,1],
right end [4,1], lone plank [5,1], drawn over the back wall. Deco regions in px (x, y, w, h):
`window` (64,96,64,64), `window2` (128,96,64,64), `banner` (32,32,32,96).

### 3.4 Core world API (A defines; B and C may call after boot)
```js
KP.T = 32;
KP.room; KP.roomIndex;              // current room object and its index (0-9)
KP.ents;                            // array of live entities in the room
KP.player = { x, y, vx, vy, w: 18, h: 26, face, hp, maxHp: 3, inv, onGround, dead, bbox() };
KP.time;                            // seconds since this room started (frozen while paused/quiz)
KP.solidAt(x, y) -> bool            // world px; '#' or outside the grid
KP.platformAt(x, y) -> bool         // '=' tile
KP.moveBody(e, dt)                  // shared physics: uses e.x,e.y (feet), e.w,e.h, e.vx,e.vy; adds gravity 1400
                                    //   (unless e.noGrav), caps fall at 520, moves x then y with tile collision
                                    //   (solid + '=' from above unless e.dropT > 0), sets e.onGround, e.hitWall
                                    //   (-1, 0 or 1) and e.hitCeil. Never moves an entity into a solid tile.
KP.hurtPlayer(dmg, fromX) -> bool   // false if i-frames, dead, in a door or a quiz; true if it hurt
KP.spawn(spec) -> entity|null       // KP.makeEntity(spec) and push to KP.ents (spec in world px)
KP.addDiamonds(n); KP.addHeart() -> bool (false if full: gives +20 score); KP.addScore(n);
KP.shake(seconds);                  // small screen shake, 2 px
KP.onBossDead();                    // B calls once when the boss's dead anim ends
KP.boss = null;                     // B sets it to the kingpig entity; core draws its HP bar from boss.hp/maxHp
KP.img(key) -> HTMLImageElement     // key like 'pig/run' -> 'kingspigs/img/pig/run.png' (preloaded)
KP.SHEETS                           // the table in 3.6
KP.drawFrame(ctx, key, frame, x, y, flip, scale)   // frame wraps modulo the sheet's count; the sheet's anchor
                                    //   (ox, oy) lands on (x, y); flip mirrors (anchor becomes fw-ox); scale default 1.
                                    //   Rounds to whole pixels. Draws nothing until the image has loaded.
KP.frameAt(key, t) -> int           // looping frame for t seconds at the sheet's fps
KP.frameOnce(key, t) -> int         // same, but holds the last frame
KP.bubble(owner, kind)              // DEFINED BY B in enemies.js: kind is one of bang, attack, boom, dead,
                                    //   hello, hi, question, loser, no, wtf. Core may call it too (e.g. 'hi').
KP.makeEntity(spec) -> entity|null  // DEFINED BY B in enemies.js: the factory for every `t` in 1.2.
```

### 3.5 Entity interface (B implements, core calls)
```js
{ t, x, y, w, h, vx, vy, face,
  enemy: bool,          // counts for room clear while alive
  hp, maxHp,            // enemies; alive means !dead && hp > 0
  dead: bool,           // core removes the entity at the end of the step
  top: bool,            // drawn after the King (bubbles, explosions)
  update(dt),           // dt is always 1/60
  draw(ctx),            // world coords: core has already translated ctx by -camera
  bbox() -> {x, y, w, h},   // top-left rect in world px
  hitBy(box, dir) -> bool,  // optional: hammer or blast box {x,y,w,h}; dir = +1/-1 push direction; true if it counted
  touch(player),        // optional: called each step while player.bbox() overlaps bbox() (pickups, boxhide)
  kill() }              // enemies: hp = 0 and start the dead anim (used by tests and debug)
```

### 3.6 Sprites (`games/kingspigs/img/<key>.png`, horizontal strips)
Facing: `king/*` faces right, every other sheet faces left. `ox, oy` = anchor pixel (feet centre) inside a frame.
| Key | Frame w x h | Frames | fps | ox, oy |
|---|---|---|---|---|
| king/idle, run, jump, fall, ground, attack, hit, dead, door-in, door-out | 78 x 58 | 11, 8, 1, 1, 1, 3, 2, 4, 8, 8 | 10, 12, -, -, -, 10, 10, 8, 12, 12 | 31, 44 |
| pig/idle, run, jump, fall, ground, attack, hit, dead | 34 x 28 | 11, 6, 1, 1, 1, 5, 2, 4 | 10, 12, -, -, -, 14, 10, 8 | 20, 28 |
| kingpig/ (same 8 names) | 38 x 28 | 12, 6, 1, 1, 1, 5, 2, 4 | same as pig | 20, 28 |
| boxpig/idle, throw | 26 x 30 | 9, 5 | 10, 12 | 14, 30 |
| bombpig/idle, pick, throw | 26 x 26 | 10, 4, 5 | 10, 12, 12 | 13, 26 |
| boxhide/look, anticipate, jump, fall, ground | 26 x 20 | 3, 2, 2, 1, 1 | 8, 10, 10, -, - | 13, 20 |
| matchpig/match-on, light-match, light-cannon | 26 x 18 | 3, 3, 3 | 8, 10, 10 | 13, 18 |
| cannon/idle, shoot | 44 x 28 | 1, 4 | -, 12 | 29, 25 |
| cannon/ball | 44 x 28 | 1 | - | 29, 19 (ball centre) |
| bomb/off, on, boom | 52 x 56 | 1, 4, 6 | -, 12, 14 | 26, 39 |
| box/idle, hit | 22 x 16 | 1, 1 | - | 11, 16 |
| box/piece1..4 | 10 x 10 | 1 | - | 5, 5 |
| door/idle (closed), opening, closing | 46 x 56 | 1, 5, 3 | -, 12, 12 | 23, 56 |
| items/diamond, diamond-hit, heart, heart-hit | 18 x 14 | 10, 2, 8, 2 | 12, 10, 12, 10 | 11, 13 |
| hud/heart, heart-hit, diamond | 18 x 14 | 8, 2, 8 | 12, 10, 12 | 0, 0 |
| hud/live-bar | 66 x 34 | 1 | - | 0, 0 (draw `hud/heart` frames at x 11, 22, 33, y 10 inside the bar to fill its 3 heart slots) |
| hud/numbers | 6 x 8 | 10 (digits 0-9) | - | 0, 0 |
| hud/logo | 134 x 14 | 1 | - | 0, 0 (the pack's own "Kings and Pigs" title lettering, for the title screen) |
| bubble/{kind}-in, {kind}-out | 34 x 16 | 3, 2 | 10, 10 | 9, 16 (tail tip) |
| tiles/terrain, tiles/decorations | 32 x 32 tiles | - | - | see 3.3 |
Note: the pack's dialogue files said "24x8" but the real frame is 34 x 16 (3 In frames, 2 Out frames).
Dropped from the pack: the box pig's run and picking-box sheets and the bomb pig's run sheet (not used).

### 3.7 Loop, update order, camera, rooms
- Fixed step 1/60 s with an accumulator (cap 100 ms per frame), drawn on every `requestAnimationFrame`.
- Modes: `title`, `play`, `door` (door-in/out anim), `quiz`, `dead`, `paused`, `won`. Only `play`, `door` and
  `dead` run steps; `quiz`, `paused`, `title` freeze everything.
- One step: (1) read input, update the King (physics via `KP.moveBody`, attack start); (2) hammer: for each entity
  with `hitBy` overlapping the active hit box and not yet hit this swing, call `e.hitBy(box, face)`;
  (3) `update(dt)` on a copy of `KP.ents` (spawns join next step); (4) `touch(player)` on overlaps;
  (5) drop `dead` entities; (6) room clear check: no entity with `enemy && !dead && hp > 0` → exit door plays
  `opening` once, +100 score; (7) camera.
- Draw: fill `#3f3851`, room canvas, doors, entities without `top`, King, entities with `top`, then HUD in screen
  space (not translated), then the boss bar if `KP.boss` and it is alive.
- Camera: follows the King with a deadzone (1/4 view wide, 1/3 view tall), 48 px look-ahead in `face` direction,
  clamped to the room; a room smaller than the view is centred. Camera position is rounded to whole pixels.
- `loadRoom(n)`: `KP.room = KP.ROOMS[n]`, room canvas from `KP.renderRoom` (cached per index), `KP.boss = null`,
  `KP.ents = ents.map(convert → KP.makeEntity).filter(Boolean)`, King at `doorIn` with `door-out`, entry door
  plays `closing` after it. Unloading is just dropping the old `KP.ents`.

### 3.8 Test hook (A): `window.__kp`
```js
window.__kp = {
  ready,                        // true once every sheet has loaded and the title shows
  start(),                      // same as pressing Play
  room() -> 0..9,  goRoom(n),   // goRoom loads room n at once (no door anim), mode 'play'
  player() -> KP.player,  ents() -> KP.ents,  keys,   // keys = { l, r, u, d, jump, attack } (tests may set them)
  killAll(),                    // kill() on every enemy in the room
  hurt(n),                      // clears i-frames, then KP.hurtPlayer(n, player.x - 1)
  state() -> { mode, room, hearts, power, diamonds, score, strikes, doorOpen, bossHp }  // bossHp null when no boss
};
```

## 4. Controls and layout
- Keyboard: Left = ArrowLeft/A, Right = ArrowRight/D, Jump/enter door = Space/ArrowUp/W/Z, Down = ArrowDown/S,
  Hammer = X/J/K/Enter, Pause = P/Escape. `preventDefault` on these while playing. Keys ignored while a quiz is open.
- Touch (`(pointer: coarse)` adds class `coarse`): buttons Left, Right (left side), Jump, Hammer (right side),
  each its own element with `pointerdown/pointerup/pointercancel/pointerleave` so several fingers work at once;
  also clear all keys on `touchcancel`, `blur` and `visibilitychange` (hidden also pauses). Arrow shapes are inline
  SVG pixel polygons or CSS, never text arrows like ◀ (iOS can show those as emoji).
- View: the canvas is the game view in art pixels. Pick scale `s = max(2, floor(min(aw/320, ah/180)))` from the
  space available (`aw x ah`), then `VW = floor(aw/s)`, `VH = floor(ah/s)` (capped at the room size) and CSS size
  `VW*s x VH*s`, `image-rendering: pixelated`, `imageSmoothingEnabled = false`. Integer scale only.
  - Desktop 1280 x 800: s = 4, about 320 x 200 view.
  - Phone portrait 390 x 844: game area on top (HUD inside the canvas), touch buttons in a strip below
    (about 170 px tall plus safe-area inset); s = 2, view about 195 x 320.
  - Phone landscape 844 x 390: canvas fills the screen, touch buttons float over its bottom corners; s = 2, about 422 x 195.
- No page scroll at any of these sizes (`html, body { overflow: hidden; height: 100% }`, `touch-action: none`).
- HUD must fit a 195 px wide view: Live Bar with hearts top-left; diamonds (`hud/diamond` + `hud/numbers`) to its
  right or below; "POWER 12" and "X 1/5" (strikes) in pixel text; pause button top-right (DOM, themed).

## 5. Look: OWNER RULE (every builder)
Any UI the pack does not provide (HUD text, buttons, title, pause and win/lose screens, touch controls, menus,
boss bar, any text) is drawn to fit the Kings and Pigs pixel theme: pixel font ("Press Start 2P" from `pixel.js`,
`<body class="px">`, sizes in multiples of 8 px), the pack's palette below, a castle look (stone/brick/wood),
square corners with stepped pixel borders, no gradients, no soft shadows, no rounded corners, no default browser
or flat web styling. **The only exception is the quiz popup**, which keeps the shared `quiz-modal.js` style
as it is. GameKit's `.kit-end` win/lose screen is NOT an exception: A restyles it with CSS in `kingspigs.html`.
**No emoji anywhere** (page text, canvas text, quiz titles and feedback, button labels).
Palette (sampled from the pack): ink/back `#3f3851`, wall `#c39490`, wall shadow `#6e5967`, brick `#cd7363`,
dark brick `#ae444e`, stone `#fbca97`, light stone `#ffeab7`, wood `#e27f6d`, steel `#a1acad`, sky `#98cbd8`,
paper `#f6f5fa`, heart red `#d25654`. Title screen uses `hud/logo` scaled up (integer) over the castle colours.

## 6. Done checklists

**A core**
- [ ] `kingspigs.html` with title (logo, Play `#playBtn`, short how-to), pause overlay (`#pause`, Resume), themed `.kit-end`, HUD, touch pad, all per section 5.
- [ ] Preload every sheet in 3.6; `KP.SHEETS`, `img`, `drawFrame`, `frameAt`, `frameOnce` exactly as in 3.4.
- [ ] King physics/anims per 1.1, `moveBody`, `solidAt`, `platformAt`, camera, doors, room load, room clear, score.
- [ ] GameKit wiring per section 2 (three questions, strikes, freeze, `K.end` once each way, `restart`).
- [ ] Scaling per section 4 at 1280x800, 390x844, 844x390; no scroll; screenshots of title, a room, a quiz, the end screen.
- [ ] `window.__kp` per 3.8. No console errors. Works with B's and C's real files once they exist.

**B enemies**
- [ ] `KP.makeEntity` for every `t` in 1.2 (unknown `t` → `null`, no throw); `KP.bubble`; numbers as in 1.2.
- [ ] Uses only the core API in 3.4 (no own collision, no own image loading, no DOM).
- [ ] Every enemy has `kill()`; boss sets `KP.boss` and calls `KP.onBossDead()` exactly once.
- [ ] Tested in the harness (section 7) with screenshots of each enemy's anims and a bomb blast. No emoji in bubbles (they are sprites).

**C world + integration**
- [ ] `KP.ROOMS` (10 rooms per 1.3), `KP.renderRoom`, `KP.checkRoom`; every room passes; screenshots of all 10 rendered rooms.
- [ ] `app.js`: GAMES gets `{ id: 'kingspigs', name: 'Kings and Pigs', icon: 'bxs-shield', color: '#ae444e', file: 'games/kingspigs.html' }` (last in the list); GAME_DESC `kingspigs: 'Storm the pig castle'`; `GAMES_V` 24 → 25; `data.js` `app.js?v=62` → 63; `index.html` `data.js?v=65` → 66. Check the numbers again before editing; bump by one from whatever is there.
- [ ] `tests/app.spec.js` exact games list gains `'kingspigs'`; `docs/roadmap.md` games line mentions Kings and Pigs.
- [ ] Integration tests below in `tests/games.spec.js`; the full suite passes once A and B are done.

**Integration tests (C writes, all `expect(errors).toEqual([])`):**
1. `kingspigs` joins `PIXEL_GAMES` (pixel font, pixelated canvas).
2. App: games list contains Kings and Pigs; `openGame('kingspigs', …)` loads `games/kingspigs.html?v=`.
3. `KP.ROOMS.length === 10`; `KP.checkRoom(r)` is `[]` for each; room 10 has a `kingpig` and `doorOut === null`.
4. Play: holding Right moves the King right; Jump raises him and he lands again.
5. A swing costs 1 Power; a `pig` placed in front loses HP and dies after 2 swings; score goes up.
6. Power 0 + Hammer opens the quiz; an enemy's position does not change while it is open; right answer → Power 8.
7. `hurt(3)` → revive quiz; right → 3 hearts; wrong (fresh run) → 1 heart and strikes 1.
8. `killAll()` → `doorOpen`; standing in the exit door + Jump → door question → room 2 (index 1).
9. 5 wrong counted answers → `.kit-end` "Game over" and exactly one `gameEnd` message (listen on `window`).
10. `goRoom(9)`, kill the boss → "You win!" once, `won: true`.
11. A `bomb` spawned next to the King hurts him; a `box` breaks and drops its pickup; touching a diamond adds 1.
12. Quiz popup keeps its normal font; HUD/title use Press Start 2P; page text has no emoji (`/\p{Extended_Pictographic}/u`).
13. Phone project: touch buttons visible; pressing Hammer swings; `blur` clears held keys.
14. At 1280x800, 390x844 and 844x390: no page scroll, canvas CSS size is a whole multiple of its pixel size.

## 7. Testing while building in parallel
- Serve and test on your own port: A 8782, B 8783, C 8784. **Do not edit `playwright.config.js`** (three
  builders share the folder, so edits would collide). Instead write your own config in the scratchpad, e.g.
  `/tmp/claude-0/-home-user/5650b42d-d1bc-5d74-80d2-b7fdebd5d155/scratchpad/pw-b.config.js`, that copies the repo
  config with `require('<repo>/node_modules/@playwright/test')`, an absolute `testDir`, `baseURL` on your port and
  `webServer: { command: 'python3 -m http.server 8783 -d <served root>' }`. Run with
  `PW_CHROMIUM=/opt/pw-browsers/chromium npx playwright test -c <that config> --trace off`.
- B and C can't wait for A's core. Each makes a throwaway harness in the scratchpad (never in the repo):
  `/tmp/claude-0/-home-user/5650b42d-d1bc-5d74-80d2-b7fdebd5d155/scratchpad/kp-harness-b/index.html` (B) or `kp-harness-c/` (C),
  served by `python3 -m http.server 8783 -d /tmp/claude-0/-home-user/5650b42d-d1bc-5d74-80d2-b7fdebd5d155/scratchpad`
  so it can load `/pigcastle/games/kingspigs/rooms.js`, `enemies.js` and `/pigcastle/games/kingspigs/img/...`.
  The harness stubs the 3.4 API from this plan (a small grid for `solidAt`, a simple `moveBody`, `img`/`drawFrame`
  from the 3.6 table, a fake player you can move with keys), then exercises the real file. C's harness renders each
  room with `KP.renderRoom` and lists `KP.checkRoom` problems. B's harness spawns each type in a test room.
- A tests with stand-in rooms/enemies only in its own harness or by temporarily guarding (`if (!KP.makeEntity)`),
  and must run against B's and C's real files before reporting done.
- Don't commit or push; the coordinator does that.
