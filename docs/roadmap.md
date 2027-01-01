# QuizSpill roadmap: upgrades after the first competition

This file is the memory between work sessions. Read it before starting new feature work. Nothing here is built yet unless it says so. Decisions marked TBD are still the project owner's to make: ask them, one topic at a time, and don't guess.

## Where the app is now
- QuizSpill is a classroom quiz app: teachers make question sets (by hand or with the AI Quiz Maker), make classes with join codes and assign quizzes; students answer the questions inside retro pixel-art mini-games.
- Live at https://quizspill.github.io (GitHub Pages; repo `Quizspill/quizspill.github.io`). Vanilla JS, no build step.
- `data.js` is the only file that talks to Firebase (project `classquiz-646fe`): Auth plus Firestore. `firestore.rules` holds the security rules.
- The games (each its own page in `games/`, loaded in an iframe): Battleship, Asteroids, Platformer (3 worlds of 10 levels: normal, Ice, Beach), Match 3, Checkers, Tower Defence (3D, castles vs UFOs, replaced the pixel Castle Defense: spec in `docs/tower-defense.md`). Kings and Pigs was removed (Dec 2026); its saved results still show its name.
- Asteroids redesign (Dec 2026; mockups and design in `docs/asteroids-redesign/`). Built so far: the cockpit dashboard, pause screen, iPad drag and FIRE, phone hiding, the new rocket with parts for Extra Gun, Engines and Armor, the Big Cards upgrade screen and the battle stage. Not built yet: the six new upgrades and their parts, the special move. The owner wants all of it revamped: the ship, upgrades, a special move charged by right answers, info on screen, controls, starting ammo. Planned order: screen and controls, ship, upgrades, special move.
  - **Ship (decided by the owner):** the same red and white rocket all game; it grows visible parts for the upgrades you pick (guns, engines, armor). No new ships.
  - **Priority (decided by the owner):** the screen (UI) and the rocket come first; the special move comes later.
  - **Devices (decided by the owner):** computer and iPad only, no phones. On phones Asteroids is hidden from the student's game list, and a student on a phone who is assigned Asteroids sees that it needs a computer or iPad and picks any other game with the same questions (owner: "just let them pick any").
  - **Screen layout (owner said "that's good" to the mockups; read as the recommended one, confirm in the final design):** a cockpit dashboard along the bottom with lives, ammo, level and score; stage progress and a pause button at the top; New Game and sound move to the pause screen.
  - **New rocket look (same reply, confirm in the final design):** bigger, longer nose, swept wings, gold collar, one visible part per upgrade; no banking: the owner had the lean when turning removed, so the rocket (and the planned enemy ships) always face straight; the hit area stays the same size. Bouncing and Ice parts must look more different from each other.
  - **Upgrade screen (owner: "center the option but good", read as Big Cards):** three equal cards, centered in the space above the dashboard, each showing the player's own rocket (centered) wearing the part, new part outlined in gold, NEW or LEVEL UP tag, level blocks; one click or tap picks it.
  - **Battle stage (decided by the owner):** every 5th stage, on the graveyard. Asteroids while the planet turns once (about 30 seconds; no count and no warning shown), then the planet charges and fires its beam; its shockwave shoves the wrecked ships to the edges and breaks up the rocks left on screen without hurting the player; then the Mothership comes and the top bar shows its health. The game runs this on its own clock, so pausing or a quiz question can't put it out of step, and reduced motion still gets the boss.
  - **Backgrounds (decided by the owner):** only five, repeating every 5 stages: spiral galaxy, black hole, ice rings, Earth, ship graveyard (so the graveyard is always the battle stage).
  - **Enemies (decided by the owner, built as designed):** the redesign session's fleet replaces the aliens and the old boss. Fighters fly across and shoot red laser bolts; bombers (from stage 3) drop their two bombs when over you, and the bombs can be shot; shield ships (from stage 4) drift behind a honeycomb field that stops shots, loses cells where it is hit, pops after 4 hits and comes back after 4 seconds. The Mothership (100x68) is torn where each shot lands, shots through a gap fly on, and a gun that is shot off stops firing. Every hull tears where each shot lands.
  - **Code button (owner's request):** a small Code button at the bottom left; the code 11766 jumps to the battle stage (the next 5th stage).
  - **Controls (decided by the owner):** computers keep mouse and keyboard. On iPad, drag anywhere to fly and hold a FIRE button at the right end of the dashboard.
  - **New upgrades (decided by the owner): all six.** Homing Missiles (one every few seconds, pods under the wings), Helper Drone (flies beside you and shoots), Charge Laser (stop firing for a moment, the next shot is a beam through everything, glowing nose cannon), Blast Shots (shots explode, fat orange-tipped gun), Bouncing Shots (off the screen sides and rocks, blue gun tips), Ice Shots (slow what they hit, frosty gun tips). Missiles and the drone use no ammo.
  - Old upgrades (proposed to the owner, no objection yet; confirm in the final design): keep Extra Gun, Armor, Engines, Fire Rate, Damage; remove Bullet Speed, Magnet, Piercing, and give everyone a slightly bigger pickup range.
- Asteroids backgrounds (owner's choices, Dec 2026; now cut to five, see the redesign above; the history below is kept for reference): ten, one per stage, then they repeat; hyperspace jump between stages. Revised to the owner's notes: a turning spiral galaxy (stage 2) and an Interstellar-style black hole off to the side, amber on dark plum, with bent light over and under it, no beams, an empty gap, a dust belt that fades into the sky and a planet lit only by its glow (stage 3), turning ice rings over about half the screen, with small moons in two clear gaps and a small faint Saturn-coloured planet bottom right (7), Earth off to the side, lit by a little sun near the top right corner, with a tiny Mars bottom right (9), a graveyard of broken warships (original designs) round the planet that destroyed them, a Mars with an armoured cover welded and braced onto one side that turns once in two minutes; small hydraulic legs hold the cover down all round; its red crystal gun charges and fires one six-second beam, ten seconds after the stage appears; six stations hold up a faint force field whose honeycomb lights up where it is hit; it drops for the shot and comes back, unseen attackers fire lasers of every size at it all through the fight, and when the stage is beaten another planet's red ray goes right through it and blows it to dust before the warp (this adds 2.6 seconds to the end of that stage only) (10, approved). Comets were tried and removed, so stage 4 is a plain starry sky for now. Still to be replaced once the owner picks: stages 1, 4, 5, 6, 8. The owner wants realistic shapes and depth, but in chunky pixel art and the game's colours, not photo style: solid patches of colour whose outer edges melt into the sky, no stacked layers; backgrounds must stay dimmer than the ship and shots, and the main object should not sit dead centre. Review and revise every design at least once before showing it.
  - Removed games: Connect 4, Tetris, Block Blast, Bubble Shooter, Hangman. They are listed in `OLD_GAMES` in `app.js` so old results keep their names.
- Security check (Jan 2027): data written by other accounts is tidied in `data.js` (scores, roster, posts) and `tidyClass` in `app.js` (classes) before it is drawn, and a student's id is always their account id. Keep both, and the field lists in `firestore.rules`, in step when adding a field. Deleting a class deletes its scores, posts and roster first. Known limits: answers and scores live in the student's browser, so a student can read the answers or send a made-up score for themselves; only a server could stop that.
- Every game is single-player today. A game gets its questions by postMessage (`loadQuiz`) and reports back with `quizAnswer` / `gameEnd`.
- The site isn't public yet, so breaking old links is fine for now.
- The AI Quiz Maker uses QuizSpill's own AI helper: a Cloudflare Worker (`ai-worker/worker.js`, setup in `docs/ai-worker.md`) running Llama 3.3 70B on Cloudflare Workers AI's free plan. Puter was removed (the principal flagged it: it collects data and opens its own sign-in window).
  - Only signed-in accounts whose profile role is teacher can use it; the Worker checks the Firebase sign-in token. Students never reach it.
  - Free limit: about 30 quizzes a day for the whole school (Cloudflare's 10,000 daily "neurons"), plus 40 requests per teacher per day if the `LIMITS` store is added. Resets at midnight UTC.
  - Known gap: the teacher role is set by the account itself, so a student could make a teacher account. The daily limits cap the damage; limiting it to the school's email domain is a possible later fix (TBD with the owner).
  - `AI_URL` in `data.js` holds the Worker's address; while it is empty the Quiz Maker says the AI isn't switched on yet.

## Idea 1: games a whole class plays together
The owner's first upgrade idea, for after the first competition: games the whole class plays at the same time. Nothing is built yet.

### Decisions and open questions
1. **The class games (decided by the owner):** both are our own original games in the QuizSpill pixel style, with mechanics like Gimkit's live modes but not copies of Gimkit (no Gimkit names, art or maps).
   - **Capture the flag, half the class vs half the class.** The class splits into two teams on one top-down map; grab the other team's flag and bring it home. Questions give something like energy, speed or tagging power (details TBD).
   - **A class platformer, like Gimkit's platformer modes.** Everyone in the same side-view level at once, reusing the Platformer engine, worlds and characters (`games/platformer-engine.js`). Race or team format TBD.
   - Which of the two to build first is TBD.
   - Both are "everyone in one world" games: every player's position goes to every other player several times a second.
   Other options discussed earlier, not picked:
   - Live race with a leaderboard on the teacher's screen (like Kahoot or Blooket).
   - Team vs team: right answers push a tug-of-war rope, fill a bar or capture ground.
   - Everyone in one world: students see each other move in the same map.
   - The whole class against a boss: every right answer hits a giant boss on the teacher's screen.
2. Who starts and runs a game: the teacher's screen as the host, or no host.
3. How questions fit into each game (what a right answer gives, what a wrong one costs) (TBD).
4. How students join a game (class join code, or a separate game code) (TBD).

### Free real-time services compared (checked Dec 2026; kept for reference)
| Option | Free limit | Fit |
|---|---|---|
| Firebase Realtime Database (same Firebase project) | 100 devices connected at once; can't be raised on the free Spark plan | About 3 classes of 30 at once. No new account. Fine for race, team or boss games. |
| Supabase Realtime | 200 devices at once, 2 million messages/month, 100 messages/second | About 6 classes at once, but it is a second service and account. |
| Cloudflare Durable Objects (PartyKit / PartyServer) | Free on the Workers free plan: 100k requests/day (confirmed on Cloudflare's docs) | A true game server: best for "everyone in one world". The most work. |
| Photon | 20 players at once for web pages (the 100-player free plan appears to be Unity-only) | Too small for a class. |
| Colyseus | Free only if self-hosted; their hosting starts at $15/month | Not free in practice. |

Rough numbers for an "everyone in one world" game: 30 players each sending 5 updates a second is about 150 messages/second in, and about 4,500/second out to everyone; a 15-minute game is about 135k messages in.
- Cloudflare Durable Objects (confirmed on Cloudflare's docs, Dec 2026): free plan has 100k requests/day; incoming WebSocket messages count 20 to 1 and outgoing messages aren't counted, so one such game is about 7k requests: roughly 14 class games a day free. When the daily limit runs out, new games fail until 00:00 UTC; the free plan never bills. Use the WebSocket Hibernation API so idle time isn't counted. Free plan: SQLite-backed objects only.
- Supabase: 2M messages/month, and each delivered copy counts, so one such game (about 4M) would go over the month. Only good for slow games like a leaderboard.
- Photon: the free plan that works in a web page allows only 20 players at once; the 100-player free plan appears to be for Unity-engine games only.
- Firebase Realtime Database: one such game would use a large share of the free 10 GB/month download (estimate), so only about ten to twenty games a month.

### Chosen server: Cloudflare Workers Paid, $5/month (decided by the owner)
- The owner will pay, but wants to stay under $10/month.
- Cloudflare Durable Objects run the live game rooms for capture the flag and the class platformer. Firebase stays for accounts, classes and quizzes, unchanged.
- The $5 plan includes 1 million Durable Object requests/month (incoming WebSocket messages count 20 to 1; outgoing aren't counted) and 400,000 GB-s/month of duration (each object counts as 128 MB). Extra requests are $0.15 per million.
- One 15-minute game for a class of 30 at 5 updates/second is about 135k incoming messages, about 6,750 requests, so roughly 150 class games/month are included; each extra game costs about a tenth of a cent.
- Use the WebSocket Hibernation API so idle rooms aren't billed for duration. Send small messages, about 5 position updates a second per player.
- Lock-in: Durable Object code only runs on Cloudflare; moving later means rewriting the game-server part. Keep game rules in plain shared JS so only the networking layer would change.
- Alternatives considered: Hetzner or DigitalOcean servers at about $4-7/month (self-maintained, portable), Oracle Cloud Always Free, or a home computer with Cloudflare Tunnel. Not chosen.

### Costly or hard to undo (raise these with the owner before acting)
- Moving Firebase to the pay-as-you-go Blaze plan needs a card on file; it raises Realtime Database to 200k devices at once.
- Picking a second service (Supabase or Cloudflare) adds an account to keep and is real work to move away from later.
- "Everyone in one world" games send many more messages than question-based class games, so they are the ones most likely to need Cloudflare or a paid plan.
- Realtime Database needs its own security rules. Don't change Firebase rules or the data layout without asking the owner.

## Idea 2: live leaderboard games, single player (like Blooket's live mode)
The owner's idea: each student plays their own single-player game at the same time (the existing games: Battleship, Asteroids, Platformer, Match 3, Checkers, Castle Defense), and only the scores are shared live on a class leaderboard. Students don't see each other's games. This should be our own design in the QuizSpill style, not a copy of Blooket.

### Server
- Firebase (the Google service the app already uses) is the main choice: only scores travel, a few times a minute per student, which is light. The owner also wants it to work with Cloudflare if possible.
- Plan: put leaderboard sending and listening behind one small module (for example `leaderboard.js` with `join`, `sendScore`, `watch`, `end`), with a Firebase version first and a Cloudflare version possible later, so the games don't care which one is used.
- Rough cost on Firestore (estimate): one score write per answered question. 30 students for 15 minutes is about 1,800 writes, and about 1,800 reads if only the teacher's screen listens. The free plan has 20k writes and 50k reads a day across the whole app, so about 10 such games a day free.
- Careful: if every student's device also listens to every other student's score, reads go up about 30 times (about 54k per game, over the daily free limit). Better: students see their own rank, or a short top-5 kept in one summary document.
- Firebase Realtime Database is the other Firebase option (100 devices at once on the free plan, no per-read charge), which would fit a leaderboard well.
- This needs new Firebase data (a live game session per class) and new security rules: ask the owner before changing rules or the data layout.

### Open questions (TBD)
1. Where the leaderboard shows: **decided** - the full live board on the teacher's screen (projected for the class); each student sees only their own place (for example "4th of 28").
2. What the leaderboard ranks: **decided** - points. Every game used in leaderboard mode must have a points system (a score that goes up as you play and answer). How right answers turn into points in each game is TBD.
5. After the game, analytics for the teacher: **decided** that the teacher sees a game report when it ends. It shows (decided):
   - the final ranking: podium plus the full list with each student's points;
   - per-student answers: how many right and wrong, and which questions each student missed;
   - hardest questions: each question with the percent of the class who got it right, hardest first;
   - saved for later: each game's report is kept and can be opened again from the class page's Analytics tab.
   Reuse or extend the class page's Analytics tab (`analyticsHtml` in `app.js`). Decided Dec 2026: there is no separate Analytics page; each class has 3 tabs, Activity, Assignments and Analytics. Saving reports means new Firebase data: ask before changing the data layout or rules.
3. How a game is run: the teacher starts it, picks a game (or lets students pick), sets a timer, and ends it?
4. Whether all students must play the same game in one session.

## Idea 3: an RPG game (removed)
**Removed by the owner (Dec 2026):** the Farm game (`games/farm.html`, `games/farm/`) and its tests were deleted. Old Farm assignments open Castle Defense, and old Farm results keep the name "Farm". The notes below are kept only as history; the code is in git history before the removal.

**Decided (latest):** a cozy game with **farming and town quests only. No fighting for now** (monster battles are shelved; enemy packs aren't needed yet). It has a **save system** so a student's farm and progress carry over between plays, which the owner compares to Blooket's Tower Defense. **Decided:** progress is saved to the student's QuizSpill account, so it works on any device. This needs a new place in Firebase for each student's save: ask the owner before changing the data layout or rules. **Decided:** one farm per student that keeps growing all year, whatever class or quiz they play it with. **Decided game loop, in the spirit of Prodigy English (our own design, not a copy):** actions (plant, water, harvest, build, a quest step) pop up a question from the teacher's quiz first. A right answer makes the action work and pays coins or items; a wrong answer loses nothing, and the student just gets another question. Coins buy seeds, animals, decorations and house upgrades. Townspeople give quests. Nothing is built yet; ask the owner how it plays, one topic at a time, before building.
(Earlier idea, now paused: adventure areas with monster battles.)

### Build stages
1. **Farm only (built, `games/farm.html`, art in `games/farm/`; game id `farm`, working name "Farm").** Walk around (arrows/WASD, or the on-screen pad on phones), Space or the Act button works on the tile in front: till the field, plant, water, harvest. Seed shop with 4 crops (Strawberry, Leek, Potato, Onion). Saved on the device only (localStorage key `farm.save`). Done button reports this visit's coins and answers to the app (`gameEnd`).
   - **Energy (decided by the owner):** actions don't ask questions. Everything runs on energy: walking uses 25 a second, each action (till, plant, water, harvest) uses 100, standing still uses none. When energy runs out (walking to 0, or an action without 100 left) a question pops up right away: right = +500 energy (no cap), wrong = nothing lost, another question.
   - **Coins (decided by the owner):** only selling pays. Harvested crops go in the bag; the shop buys them (Strawberry 10, Leek 14, Potato 22, Onion 24).
   - **Watering can (decided by the owner):** holds 5 waters; refill it by facing the pond (costs 100 energy, like an action).
   - **Market stand (decided by the owner):** a stall by the path is the only place to buy seeds and sell crops (the corner Shop button is gone), so trips cost walking energy.
   - **House interior (decided by the owner):** face the door to go in, walk out the bottom doorway. A cozy room (bed, bookshelf, table, armchair, plant, rugs; art from the Pixel Lands Interiors demo pack), a storage chest for crops, and a bed that saves the farm and reports to the app like Done.
   - **Nature (decided by the owner):** more trees (oaks and maples), flowers that sway, grass tufts, stones, stumps, saplings; a fence around the field with a gate; an L-shaped pond with glinting water, lily pads, reeds and a wooden dock.
   - **Scenery pass 2 (decided by the owner):** art from the free Mystic Woods and Magic Market packs (credits in `games/farm/CREDITS.txt`).
     - Trees vary: big oaks in four leaf colours, Mystic Woods trees, small oaks, maples, bushes and tall bushes.
     - The market stall is the Magic Market stall with our crops on the counter, plus a barrel, sack, crates and a road sign.
     - Pond: a round shape painted pixel by pixel, deeper colour in the middle, a foam line, a sandy south shore that fades into the grass, green animated lily pads (some with flowers), rocks in the shallows, a floating branch, a fish that jumps now and then, and soft drifting shine.
     - Cattails come in five variants of the original drawing (short, tall, dry, leafy, classic) and grow in clumps.
     - The road is a winding trampled dirt track (ragged edges, grass growing back, ruts, footprints) from the door past the stand and the gate to the dock.
     - More ground detail: animated flowers, wildflowers in the grass, small bushes in four colours, mushrooms, rocks, logs and stumps. Grass and wildflowers grow on untilled field tiles and disappear when tilled.
   - **House interior restyle (decided by the owner):** the furniture keeps its shapes but is recoloured to the farm's colours with dark outlines; plank walls from the house, the Mystic Woods wood floor, the house's own windows.
     - Layout: bed with a nightstand; a rug with a coffee table between the bed and the couch, which stands against the bottom wall; the leather armchair facing the coffee table; a small dining table with two chairs; bookshelf; plant in the corner.
   - Choices made while building that the owner can still change: going in or out of the house, the chest, the bed and the market cost no energy (only walking and farming actions do); a new farm starts with 500 energy, 10 coins and 3 strawberry seeds; selling happens in the same shop that sells seeds; a watered crop grows one stage in 20 seconds (also while the game is closed), then needs water again.
2. **Campground (stage 2 part 1, built).** Walk off the farm's east edge along the road (a sign points the way) to a separate camp map. Friendly only, no sneaking.
   - **Layout (decided by the owner):** camp first (3 tents, bunting, a campfire with log seats, a telescope), then a creek running top to bottom with a wooden bridge, then the peddler's covered wagon in a small clearing, then thick forest where the map ends. Walk off the west edge to go home. The creek also refills the watering can.
   - **Travelers (decided by the owner): talk, requests, trade, campfire rest.** Mira, Bram and Tove give requests; Old Pike fishes and only talks; Fennick the Peddler trades. Each has a few lines that rotate. Resting by the campfire saves and reports to the app, like the bed. Characters are the free pixelserial character pack, recoloured into 5 looks.
   - **Requests (decided by the owner): a fixed list of 6, done in order, 2 from each traveler.** A "!" floats over whoever is asking. 3 Strawberries (30 coins), 3 Leeks (45), 4 Potatoes (60), 5 Onions (75), 4 Potatoes and 3 Onions (95), 2 Silver Star Strawberries (120 plus the final gift).
     - **TBD: what the final gift is.** For now it is a placeholder called "Traveler's Gift" (counted in the save as `gifts`) that does nothing yet. Ask the owner.
   - **Peddler (prices approved by the owner):** bigger watering can 10 waters for 60, then 15 for 150; fertilizer 5 coins a use (that plant grows twice as fast until harvest); silver star seeds cost 3x and the crop sells for 2x; gold star seeds cost 6x and sell for 4x. Star crops use the star sprites from crops.png; seed packets show the star.
   - Hotbar: the 4 seeds, plus any star seeds you own, plus fertilizer when you have some (keys 1 to 9). Pick fertilizer, then face a planted crop to use it.
   - Choices made while building that the owner can still change: the requests' wording and the travelers' names; requests take crops from the bag (not the chest); talking and trading cost no energy.
3. **Tutorial: fix up the farm with Clover the cow (built).** Every farm starts run down and overgrown, and a talking cow teaches the game while you repair it. Decided by the owner unless marked as a choice.
   - **Old saves:** none matter (only the owner has played), so every farm starts fresh with the tutorial. The save version goes up, which resets existing saves once.
   - **Clover:** a talking cow (the brown and white cow from the Farm RPG pack, faces 4 ways, with a clover hat drawn in code). She greets you at the start, explains each step in short speech, and hands out each tool when it's first needed. After the tutorial she stays by the house as a farm friend: talk to her for a tip. When everything is fixed she gives a small coin reward (choice: 50 coins).
   - **How repairing works: both clearing and building.** Clearing is hands-on, spot by spot: weeds take 1 hit, rocks and logs take 3. Clearing gives materials: rocks give stone, logs, stumps and fallen branches give wood. Materials are then spent to rebuild things. Wood and stone counts show in the HUD.
   - **Tools are picked automatically:** face a weed and Space uses the scythe, a rock the pickaxe, a log the axe, a broken fence the hammer (once you own that tool). Pickaxe and axe use the player's own swing animations. Choice: the scythe reuses the hoe swing and the hammer reuses the axe swing, with the tool drawn in code.
   - **Energy:** 25 per hit or repair step (farming actions stay at 100). The whole tutorial is about 130 hits, about 3,300 energy, so about 6 questions.
   - **Order, step by step; each area stays blocked until the step before is done:**
     1. **Path from the house.** Overgrown with weeds, rocks and fallen logs. Clear it, fill the muddy potholes with 1 stone each, then lay stepping stones from the front door past the market stand to the field gate (about 10 stones, one spot at a time). The rest of the road stays packed dirt.
     2. **Field and fence.** The field is overgrown (weeds, a couple of rocks, a stump). The fence is falling apart and missing in places: each broken or missing section needs 2 wood and 2 hammer hits. Then Clover gives seeds and teaches till, plant and water (the can starts full).
     3. **Pond.** Cut back the thick reeds and weeds on the shore, scoop the green muck off the water spot by spot, and rebuild the broken dock (4 wood, 3 hammer hits). When it's clean the lily pads and the jumping fish come back, and the can can be refilled.
     4. **Road east.** Overgrown like the first path, with potholes, a big fallen tree (axe, 6 hits, gives lots of wood) and a boulder (pickaxe, 5 hits). Clearing it opens the campground.
   - Amounts as built (can be tuned): weeds on the paths and in the field, 9 rocks on and beside the path plus 2 in the field (2 stone each), 2 logs and a stump (3 wood each), 14 fallen branches around the farm (2 wood each, not required), 14 fence sections (half broken, half missing), 8 reed clumps, 8 muck spots, 7 potholes, 10 stepping stones.
   - **Looks abandoned for 30 years (decided by the owner):** dried faded grass with bare dirt and dead leaves, dry weeds everywhere, dying trees and dead bushes, no flowers, murky green pond, a faded fence. The house is faded with boarded-up windows, moss, vines and cobwebs, and the market stall is faded, empty and cobwebbed.
     - Each area comes back to life (green grass, healthy trees and bushes, flowers) when its step is done: the house, stall and path area after the path step, the field after the field step, the pond after the pond step, the road east at the end.
   - Choices made while building that the owner can still change: the house and stall get their old look back when the path step is done (they are not repair jobs of their own); the scythe and hammer reuse the hoe and axe swings; talking to Clover costs no energy.
4. Stage 2 part 2: town and more quests (next; ask the owner first).
5. Save to the student's account in Firebase: show the owner the exact rules and data change first and get an OK. The whole save is one small JSON object, so it can move to Firebase as one document per student.
6. Animals, decorations, house upgrades.

### Art packs the owner has uploaded (not in the repo yet)
- **Farm RPG FREE 16x16 Tiny Asset Pack** (Emanuelle, emanuelledev.itch.io/farm-rpg): farmer with idle/walk in 4 directions and a portrait, chickens, cows, a house plus interior furniture, maple tree, fences, path, stones, chest, 4 crops with growth stages, spring grass tiles. No license file inside; check the itch page. The paid full version reportedly adds a village, UI, slime enemies and more.
- **Grass-Water Tileset** (16x16 and 32x32, 6 animation frames): pond and river edges. Its grass is a darker blue-green than the farm pack's lime grass, so recolor its grass to the farm greens. No license file inside; check where it came from.
- **Cute Fantasy RPG, free version** (Kenmi, kenmi-art.itch.io/cute-fantasy-rpg): player with walk and action animations, green slime and skeleton enemies, chicken, cow, pig, sheep, water, cliff, beach, path and farmland tiles, oak trees, a blue house, a bridge, fences, a chest. Style is close to the farm pack (chibi, dark outline, soft shading); its water is a brighter blue. **License (read_me.txt): free version is for non-commercial projects only; may be modified; may not be redistributed or resold.** If QuizSpill ever charges money (Pro plan idea), buy the paid version or replace these sprites first.
- Cute Fantasy **Premium** (pay at least $3.99 on the same page) allows commercial use (still no resale or redistribution) and adds more animation frames, a customizable player, 3-hit attack combos and 4 skeleton enemies (normal, sword, archer, mage).
- On hold (fighting is paused): more enemies. The owner rejected "Monsters & Creatures" as low quality. Candidates compared from their itch preview images (Dec 2026):
  - Pixel Monster Pack Vol.1 by TheTogi (thetogi.itch.io/pixel-monster-pack-vol1): 12 monster types x 3 colours (36), 1px dark outline; was $2.24 on sale. Closest style match among the add-ons.
  - Free Animated Slime Enemy Sprites by atelier-10e: 8 cute slime colours, name your own price.
  - Monster Pack Vol.2 by Maru: goblin, bat, spider, 4.99 EUR.
  - Not a fit: kibbitz Monster Sprites (smooth cartoon, not pixel art); Gridwright (very small and plain); Cryptkin (dungeon style).

## More ideas
(Add later ideas here as the owner brings them up.)
