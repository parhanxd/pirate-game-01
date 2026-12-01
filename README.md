# Salt & Smoke — a pirate game

![make.fun bounty](https://make.fun/badge/best-pirate-game-20261130-1000.svg)
![rank](https://make.fun/badge/best-pirate-game-20261130-1000/parhanxd/pirate-game-01/rank.svg)
![reward](https://make.fun/badge/best-pirate-game-20261130-1000/parhanxd/pirate-game-01/reward.svg)

Entry for the [make.fun bounty "Make the best pirate game"](https://make.fun/bounty/best-pirate-game-20261130-1000).

**Salt & Smoke** is a complete, original 2D pirate game that runs offline in a
desktop browser from static files — no network requests, no libraries, pure
HTML/CSS/JS canvas.

## How to play

Open `game/index.html` (or run `node serve.ts` and open http://localhost:8080).

- **W / S** — raise / lower sail
- **A / D** or **← / →** — helm to port / starboard
- **SPACE** or **click** — fire a broadside from the side your mouse is on
- **E** — trade at a port (sell cargo, repair hull, hire crew)
- **P** — pause · **M** — mute

## The game

You captain a galleon on a charted sea. The wind shifts and changes how fast
you sail — run before it and you fly, beat into it and you crawl. Enemy sloops
and brigs hunt you on the horizon; sink them for plunder. Haul drifting cargo
aboard, but a heavy hold slows your ship — sell it at port for gold, repair
your hull, and hire sailors (more crew reloads your cannons faster). Reach
**1000 gold** to become a Legend of the Seas.

- Sailing with live wind, sail trim, and cargo-vs-speed tradeoffs
- Cannon broadsides with a dashed firing arc drawn on the water
- Enemy ships with their own cannons, hull bars, and distinct silhouettes
- Crew & cargo panel: named sailors with roles and skill, morale, cargo manifest
- Island ports, a compass rose, depth soundings, and a charted sea
- Synthesized WebAudio sound (cannon booms, splashes, coin clinks, sea wash)

## Layout

- `game/` — the playable game (`index.html` + `src/`: `config`, `random`,
  `input`, `world`, `render`, `audio`, `shots`, `main`)
- `screenshots/` — real renders of the game's own code
- `main.ts` — the make.fun hand-in program (writes `game/`, `screenshots/`,
  `dossier.json` to `/output`)
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## License

MIT — see `LICENSE`.
