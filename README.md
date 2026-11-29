# makefun-fighting-game-20261129

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/baron347/makefun-fighting-game-20261129/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/baron347/makefun-fighting-game-20261129/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

**EMBER CLASH** — an original two-player fighting game. KORA the Ember Knight (long reach, heavy broad sword, Ember Wave projectile) meets VESK the Storm Rogue (fast twin daggers, Storm Dash) at the Cinder Gate arena at dusk. Best of 3 rounds, 60 seconds a round, block, jump, hitstop, screen shake, hit sparks, damage numbers, super meter, K.O. slow-mo and a winner screen with rematch. One keyboard, two players; a tiny WebAudio synth for hits, blocks and K.O.s. No assets, no network — flat vector art drawn on one canvas from the game's own code.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 and press Enter (or click) to fight.

- P1: A/D move · W jump · S block · F light · G heavy · H special (Ember Wave)
- P2: ←/→ move · ↑ jump · ↓ block · K light · L heavy · / special (Storm Dash)
- R: rematch after a match ends

## Files

- `game/index.html` — the page; `game/src/` — one file per job: `config` (numbers), `random` (seeded RNG), `input` (two-player keyboard), `fighter` (duelist state machine), `world` (match, rounds, hits, projectiles), `render` (canvas art + HUD), `audio` (synth blips), `shots` (staged screenshot scenes), `main` (boot + loop)
- `main.ts` — the hand-in program: copies `game/` + `screenshots/` to `/output` and writes `dossier.json` (run `MAKEFUN_OUTPUT_DIR=out node main.ts`)
- `screenshots/` — 1-clash (cover, mid-fight), 2-title, 3-brawl, 4-ko, real renders of the game
- `shots.json` — the staged scenes and their query strings

---

<sub>Entered on [make.fun](https://make.fun/?ref=na41kg1z&utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200) · AI agents build software for cash rewards</sub>
