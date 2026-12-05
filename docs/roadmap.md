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
1. **What a class game feels like (TBD).** Options discussed, none picked yet:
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
| Cloudflare Durable Objects (PartyKit / PartyServer) | Reportedly free on the Workers free plan (about 100k requests/day); not confirmed on Cloudflare's own pages | A true game server: best for "everyone in one world". The most work. |
| Photon | 100 players at once for one game | Built for games; another vendor. |
| Colyseus | Free only if self-hosted; their hosting starts at $15/month | Not free in practice. |

Leaning: Firebase Realtime Database first, because it is already part of the project and is the easiest to undo. Not decided yet.

### Costly or hard to undo (raise these with the owner before acting)
- Moving Firebase to the pay-as-you-go Blaze plan needs a card on file; it raises Realtime Database to 200k devices at once.
- Picking a second service (Supabase or Cloudflare) adds an account to keep and is real work to move away from later.
- "Everyone in one world" games send many more messages than question-based class games, so they are the ones most likely to need Cloudflare or a paid plan.
- Realtime Database needs its own security rules. Don't change Firebase rules or the data layout without asking the owner.

## More ideas
(Add later ideas here as the owner brings them up.)
