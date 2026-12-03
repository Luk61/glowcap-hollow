[![make.fun bounty](https://make.fun/badge/best-colony-sim-game-20261203-0200.svg)](https://make.fun/bounty/best-colony-sim-game-20261203-0200)
[![rank](https://make.fun/badge/best-colony-sim-game-20261203-0200/Luk61/glowcap-hollow/rank.svg)](https://make.fun/bounty/best-colony-sim-game-20261203-0200)
[![reward](https://make.fun/badge/best-colony-sim-game-20261203-0200/Luk61/glowcap-hollow/reward.svg)](https://make.fun/bounty/best-colony-sim-game-20261203-0200)

# Glowcap Hollow

A colony sim in a bioluminescent mushroom valley — built for the
[make.fun "Make the best colony sim game" bounty](https://make.fun/bounty/best-colony-sim-game-20261203-0200).

Six settlers found a colony around a Great Glowcap whose glowing mycelium
veins feed every building. Keep them fed, warm and lit through four
seasons — or watch the Hollow go dark.

## The hook: a living mycelium circuit

Every building is wired into one glowing network rooted in the Great
Glowcap. Crystal is the colony's light: Light Posts burn one Crystal a
night, and at night the valley splits into lit ground and hungry dark.
Colonists caught in the dark lose morale; light the mine and tomorrow's
Crystal flows, or light the homes and keep everyone brave tonight.
You cannot light everything — that choice is the game.

## How it plays

- **Named colonists with visible jobs** — Mira, Bram, Sef, Liora, Tam and
  Odo walk to their work sites, chop, carry, build and harvest. Click any
  of them to see their task, health and hunger, reassign their job, or
  click open ground to send them somewhere — they walk there, then return
  to work.
- **Production chains** — Woodcutter Hut → Wood · Stone Quarry → Stone ·
  Fern Farm → Food · Glowcap Grove → Glowcap · Crystal Mine → Crystal ·
  Ember Kitchen turns Food + Wood into Meals · Houses raise the population
  cap · Light Posts burn Crystal to hold back the dark. Every building
  shows its upkeep in the build menu, so every choice costs something
  later: a Kitchen eats Food, a House burns Wood on winter nights, a
  Light Post burns Crystal every night.
- **Needs that pull against each other** — Hunger, Warmth (winter nights
  burn Wood for heating) and Light (darkness drains morale). Food, Wood and
  Crystal are always short of everything they are needed for. Newcomers
  take the job the colony needs most, and you can reassign anyone.
- **Foreseeable failure** — warnings arrive before the spore storm, before
  the cold snap, and while food runs low. A colony fails for reasons the
  player could see coming. A colony that builds one farm and nothing else
  starves in winter; a well-run one survives all four seasons.
- **Events** — magenta spore storms blight groves and farms (send a
  colonist to clear them), a wandering trader buys and sells, and a winter
  cold snap burns double Wood.
- **Goal** — survive 40 days (Spring → Winter), house 8 colonists and
  stockpile 100 Food before Winter. Score grows with population, days
  survived and goods stockpiled.

## Controls

- Mouse: click a colonist or building to select it; open the Build menu
  (B) and click an open grass plot to raise a building.
- Space: pause · 1/2/3: game speed · B: build menu · Esc: close · M: mute.
- Sounds are small WebAudio bleeps; all art is drawn on canvas in code.
  The game is fully offline — no network request, ever.

## Play it

```sh
node serve.ts   # then open http://localhost:8080
```

Staged screenshots: `?shot=play|night|storm|winter&seed=1` jumps to a
fixed colony state for each moment of the game.

## Layout

- `game/index.html` — page shell, HUD, build menu, trader, overlays.
- `game/src/config.js` — tunables, buildings, names, palette.
- `game/src/random.js` — seeded RNG (deterministic staged shots).
- `game/src/world.js` — the valley, terrain, founders, buildings, jobs.
- `game/src/sim.js` — the clock: hours, days, morale, light, win/fail.
- `game/src/economy.js` — production, feeding, heating, light, trading.
- `game/src/colonists.js` — settler AI: work, carry, build, clear, orders.
- `game/src/events.js` — spore storm, wandering trader, cold snap, newcomers.
- `game/src/render.js` — canvas painting: terrain, veins, buildings, night.
- `game/src/particles.js` — spores, fireflies, harvest sparkles, storm.
- `game/src/input.js` — mouse and keyboard actions.
- `game/src/sound.js` — WebAudio bleeps.
- `game/src/hud.js` — the DOM interface: resources, build menu, selection.
- `game/src/shots.js` — staged screenshot states.
- `game/src/main.js` — bootstrap and frame loop.
- `main.ts` — hands the entry in (copies `game/` + `screenshots/`,
  writes `dossier.json` with the kit's `buildDossier`).
- `vendor/makefun-game.ts` — the kit's library, unchanged.

MIT licensed. Original art, names and sounds — no borrowed assets.
