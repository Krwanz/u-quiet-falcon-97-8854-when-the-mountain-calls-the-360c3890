# When the Mountain Calls: The ASCII Roguelike

[![make.fun competition](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/competitions/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![make.fun rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/Krwanz/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/rank.svg)](https://make.fun/competitions/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![make.fun reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/Krwanz/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/reward.svg)](https://make.fun/competitions/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

An original desktop browser roguelike drawn in pure ASCII. One adventurer `@`
climbs a seeded mountain pass of nine connected regions on keyboard turns.
Each seed sets exactly one quest — recover a relic, break a curse, or drive
out a beast — with a true clue waiting at the old shrine, gear that gates the
danger above, and a pass that changes on the way back down. Death ends the
run, and the run reports its outcome.

[Bounty page on make.fun](https://make.fun/competitions/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

## How to play

Serve `game/` with any static server and open it in desktop Chrome:

```sh
node serve.ts
# then open http://localhost:8080
```

- **Move:** arrow keys, WASD, or HJKL — one turn per step
- **Wait:** `.`
- **Encounters:** press `1`, `2`, or `3` to choose — every choice changes the outcome
- **New mountain:** `N` — **Retry this seed:** `R`

Step onto `*` for gear, `S` for the shrine, `%` for the summit. The side
panel always shows the seed, the region (1–9), the quest, the clue, and your
gear. Climb to the Summit (region 9), resolve the quest, then walk back down
the changed pass to the Trailhead alive.

## The mountain

- **Nine regions**, Trailhead to Summit, connected by a seeded web of passes.
- **One quest per seed:** the Sun Relic, the curse-stone, or the beast's lair.
- **A true clue** at the Old Shrine (region 4) — or from the hermit — tells
  you what the summit really needs.
- **Gear gates danger:** Crampons for the Icefall, a Lantern for the Dark
  Hollow, a Warm Cloak for the storm shelf; Rope, Rations, the Ember Charm
  and the Iron Horn each open their own way through.
- **Ordinary encounters** — wolf, goat, rock troll, hermit — each offer a real
  tactical choice: spend health, spend rations, spend turns, or spend gear.
- **The pass changes** on the way back: corridors collapse, shortcuts open,
  fresh rockfall falls, and new creatures move in.
- **Death ends the run** with its outcome, turns, regions seen, and gear
  carried.

## Credits

Original ASCII roguelike by Krwanz for make.fun. No external art, no assets,
no libraries, no network requests — every glyph is drawn by the game's own
code.

## Files

- `game/index.html` — the page; `game/src/` — the game's own source, one job
  per file: `config.js` (tuning and names), `random.js` (seeded RNG),
  `world.js` (rules and state), `input.js` (keyboard), `render.js` (canvas
  drawing), `shots.js` (staged screenshot scenes), `main.js` (boot and loop).
- `main.ts` — the entrypoint: copies `game/` and `screenshots/` to `/output`
  and writes `dossier.json` with the kit's `vendor/makefun-game.ts`.
- `screenshots/` — four real renders of the game in headless Chrome
  (`shots.json` lists how each was staged).
