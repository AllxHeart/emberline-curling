[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/AllxHeart/emberline-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/AllxHeart/emberline-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

# EMBERLINE — Night Bonspiel Curling

A complete, original curling game that plays offline in a desktop browser from
its own files. A lantern-lit night rink seen from above: EMBER vs GLACIER,
eight stones a side, hammer tactics, and sweeping that visibly bends the line.

Built for the make.fun bounty **"Make the best curling game"**
(`best-curling-game-20261228-2125`). No build step, no dependencies, no network
requests — open `game/index.html`, or run `node serve.ts` and visit
http://localhost:8080.

## How to play

You are **EMBER** (orange) against the GLACIER skip, or play two-player
hot-seat. Choose a rival (Rookie Pip / Skip Sanna / The Iceman) and 4 or 8 ends.
First stone is coached step by step (aim → charge → release → sweep);
the aim preview calls the result — in the house, short, through, or contact.
Fully playable by touch: drag to aim, big LINE/HANDLE/CHARGE/SWEEP buttons.

- **Aim** with the mouse; **A/D** fine-tunes the line, **Q/E** sets the handle
  turn (in-turn / out-turn). The dotted preview shows the curling line and
  where the stone would rest.
- **Hold SPACE or mouse** to charge weight on the named meter
  (Guard → Draw → Firm → Takeout), **release** to deliver.
- **While the stone slides, hold to sweep**: sweeping polishes a brush trail
  on the ice, straightens the curl and carries the stone farther.
- **1 Guard · 2 Draw · 3 Freeze · 4 Takeout** — the skip's called shots set a
  sensible line and weight you can still adjust.
- **H** help · **P** pause · **M** mute · **R** back to menu.

## Rules honoured

- Alternate stones, 8 per team per end; the **hammer** team throws last.
- Closest stone to the button scores one for each stone nearer than the
  opponent's best (gold rings mark the counters); only stones in the house count.
- Stones short of the **hog line**, past the **back line** or off the side are removed.
- **Free-guard zone**: before the sixth stone, an opponent guard cannot be
  removed — it is restored and the thrown stone comes off.
- Scoring team throws first next end; a blank end keeps the hammer; a tied
  match goes to an extra end.

## Technical notes

- `game/src/physics.js` — pebble friction, handle curl that grows as the stone
  slows, sweep-polished lanes, elastic granite collisions with spin transfer.
- `game/src/ai.js` — the rival skip searches ~50–190 simulated shots per stone
  (real physics fast-forwarded) and picks the line that leaves the best house;
  draws behind guards, freezes and takeouts emerge from the search. Difficulty
  is aiming noise on the searched shot.
- `game/src/rules.js` — hog/back/side lines, free-guard zone, end scoring.
- `game/src/render.js` — canvas rink: pebbled ice, lane wear, brush trails,
  sweepers, lanterns, crowd, per-end scoreboard with hammer and counting stone.
- `game/src/audio.js` — synthesised WebAudio: granite clack, stone rumble,
  brush swish, score chime. No audio files.
- `game/src/scenes.js` — deterministic `?shot=cover|aim|sweep|score` scenes;
  the screenshots in `screenshots/` are real renders of these.
- `main.ts` (Node 22) copies `game/` + `screenshots/` to the output directory
  and writes `dossier.json` via the vendored `vendor/makefun-game.ts`
  (copied from the kit unchanged).

## Run / verify

```sh
node serve.ts                                   # play at http://localhost:8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # build the dossier
```

MIT licensed — see `LICENSE`.
