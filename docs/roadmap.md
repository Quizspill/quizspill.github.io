# QuizSpill roadmap: upgrades after the first competition

This file is the memory between work sessions. Read it before starting new feature work. Nothing here is built yet unless it says so. Decisions marked TBD are still the project owner's to make: ask them, one topic at a time, and don't guess.

## Where the app is now
- QuizSpill is a classroom quiz app: teachers make question sets (by hand or with the AI Quiz Maker), make classes with join codes and assign quizzes; students answer the questions inside retro pixel-art mini-games.
- Live at https://quizspill.github.io (GitHub Pages; repo `Quizspill/quizspill.github.io`). Vanilla JS, no build step.
- `data.js` is the only file that talks to Firebase (project `classquiz-646fe`): Auth plus Firestore. `firestore.rules` holds the security rules.
- The games (each its own page in `games/`, loaded in an iframe): Battleship, Asteroids, Platformer (3 worlds of 10 levels: normal, Ice, Beach), Match 3, Checkers, Castle Defense.
  - Removed games: Connect 4, Tetris, Block Blast, Bubble Shooter, Hangman. They are listed in `OLD_GAMES` in `app.js` so old results keep their names.
- Every game is single-player today. A game gets its questions by postMessage (`loadQuiz`) and reports back with `quizAnswer` / `gameEnd`.
- The site isn't public yet, so breaking old links is fine for now.

## Idea 1: games a whole class plays together (TBD)
The owner's first upgrade idea: games the whole class plays at the same time, if there is a free server that can run them.

### Still to decide
1. **What a class game feels like.** The owner's ideas so far: **capture the flag**, or **a class platformer**, both in the style of Gimkit's live modes. These must be our own original games in the QuizSpill pixel style, not copies of Gimkit. Which comes first is TBD.
   - Capture the flag: two teams on one top-down map; questions give something like energy, speed or tagging power.
   - Class platformer: everyone in the same side-view level, reusing the Platformer engine, worlds and characters; a race or a team run.
   - Both are "everyone in one world" games: every player's position goes to every other player several times a second, which is the heaviest kind of class game for a free server.
   Other options discussed earlier, not picked:
   - Live race with a leaderboard on the teacher's screen (like Kahoot or Blooket).
   - Team vs team: right answers push a tug-of-war rope, fill a bar or capture ground.
   - Everyone in one world: students see each other move in the same map.
   - The whole class against a boss: every right answer hits a giant boss on the teacher's screen.
2. Who starts and runs a game: the teacher's screen as the host, or no host.
3. How many classes might play at the same moment. This decides which free service is big enough.
4. Whether a class game reuses an existing game (for example a Platformer race) or is new.

### Free real-time services (checked Dec 2026; re-check the prices before choosing)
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

Leaning (not final): Cloudflare Durable Objects for the live movement in capture the flag or the class platformer; Firebase stays for accounts, classes and quizzes, unchanged. A slower game (race, team bar, boss) could use Firebase Realtime Database instead.

### Costly or hard to undo (raise these with the owner before acting)
- Moving Firebase to the pay-as-you-go Blaze plan needs a card on file; it raises Realtime Database to 200k devices at once.
- Picking a second service (Supabase or Cloudflare) adds an account to keep and is real work to move away from later.
- "Everyone in one world" games send many more messages than question-based class games, so they are the ones most likely to need Cloudflare or a paid plan.
- Realtime Database needs its own security rules. Don't change Firebase rules or the data layout without asking the owner.

## More ideas
(Add later ideas here as the owner brings them up.)
