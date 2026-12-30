# Four Walls Padel

A first-person padel game. The same rules, ball and bots run in two places:

- **Roblox**: `Padel.rbxl` and the Rojo project in `src/`. Start with [docs/STUDIO.md](docs/STUDIO.md).
- **Web browser** (works on iPad): `web/`.

| Read | For |
|---|---|
| [docs/STUDIO.md](docs/STUDIO.md) | Opening, testing and publishing the Roblox version, step by step |
| [docs/PADEL.md](docs/PADEL.md) | Where the padel comes from: rules, numbers, tactics, sources, and what is a guess |
| [docs/RELEASE.md](docs/RELEASE.md) | Names, description, pictures, maturity answers, release checklist |

## Controls

| | Touch | Mouse and keyboard | PS5 controller (Xbox) |
|---|---|---|---|
| Move | Left thumb | WASD or arrows | Left stick |
| Hit | Hold on the right side, let go | Hold left button or Space, let go | R2 or ✕ (RT, A) |
| Aim | Slide while holding | Move the mouse | Right stick |
| Lob | Lob key, or a quick flick up | Right button or E | R1 or △ (RB, Y) |
| Touch shot | Touch key | Shift | L2 held, or □ (LT, X) |
| Look back | Look key | Q | L1 (LB) |
| Menu | ≡ | P or M | Options (Start) |

In the menus: D-pad or left stick to move, ✕ to choose, ○ to go back.

Stand on the ring. Let go when the ball reaches you. Hold longer for more power.

## What is in it

- 2 v 2 online with bots in the empty places, friends courts, watching, matches with bots, a three-round tournament
- 20 training drills, sessions of 5, 10 and 15 minutes, and one picked from your weak points
- 4 bot levels, 4 bot styles; the full shot list, with glass play, x3, x4 and recoveries through the gates
- FIP scoring with advantage, golden point and star point; short formats
- A walk-in before each match, slow-motion replays of the best points and a scene for the winners (tap to skip, or turn them off in Options)
- Racket workshop, levels, daily goals, badges, ranking, 4 venues, English, Portuguese and Spanish

## Folders

| Folder | What |
|---|---|
| `src/shared` | The sport: ball, court, rules, shots, bots, coach, online court. No Roblox calls, so it can be tested anywhere |
| `src/server`, `src/client` | Roblox only: remotes, saving, avatars, drawing, sound, menus |
| `web` | The browser version. `web/shared.js` is made from `src/shared` by `node tools/luau2js.mjs`. Do not edit it by hand |
| `models` | Python scripts that make every model and texture in Blender: `build.py` (court, rackets, signs), `worlds.py` (arenas with baked light), `props.py`, `people.py`, `textures.py`. `export.py` writes them to `models/out` |
| `src/workshop` | The same models packed for the Roblox server. Made by `node tools/models2roblox.mjs`, do not edit |
| `sounds/out` | All sounds, made by code |
| `tests` | See below |

`METERS_TO_STUDS` is set once, in `src/shared/Config.luau`.

## Tests

- `sh tests/all.sh`: ball, shots, every rule, matches, online play with delay and cheating, saving (needs [Lune](https://github.com/lune-org/lune))
- `sh tests/js.sh`: the same tests on the browser copy, except the online ones
- `sh tests/studio.sh`: builds the place and plays it, with several robot players, in a stand-in for Roblox (needs [Rojo](https://rojo.space))
- `node tests/web_play.mjs ipad`: opens every page of the browser version (needs Playwright). With `MORE=./web_pad.mjs` a pretend PS5 controller plays it

None of these is Roblox Studio or a real phone.
