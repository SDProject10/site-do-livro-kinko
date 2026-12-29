# Padel (Roblox) - Milestone 1

Grey-box court, first-person movement, ball physics, glass rebounds, serve and basic shots.
It is a practice court for one player. There are no matches, scores or online play yet.

## Open it (Windows PC or Mac; Roblox Studio does not run on iPad)

1. Install Roblox Studio from https://create.roblox.com and sign in.
2. Copy `Padel.rbxl` to the computer and double-click it (or in Studio: File > Open from File).
3. The scene looks empty. That is normal: the court is built when the game starts.
4. Press **Play** (F5). Click once inside the picture. Press **Shift+F5** to stop.
5. If something looks wrong, open **View > Output** and copy any red text.

**To play on your iPad:** in Studio choose File > Publish to Roblox, keep the experience private, then open it in the Roblox app with the same account.

## Controls

| | Mouse and keyboard | Controller | Touch |
|---|---|---|---|
| Move | WASD | Left stick | Left thumbstick |
| Aim (orange disc) | Mouse | Right stick | Slide on the right side |
| Hit | Hold and release left button | Hold and release RT | Hold right side, let go |
| Lob | Hold and release right button | RB | Quick flick up |
| Slice | Shift | LT | Not yet |
| Look back | Q | LB | Button |
| New ball / next practice / serve / options | F / R / B / M | Y / X / B / D-pad up | Buttons (practice is in Options) |

Hold longer for more power. Let go just before the ball reaches you. In Assisted mode, stand on the green ring.
Serve: hold to drop the ball, let go at the top of its bounce.

## Browser preview (works on iPad)

`web/` is a copy of the practice court for a web browser, so the ball and timing can be tried without a computer.
It is not the Roblox game: the drawing, arms and sounds are its own. Its physics are checked against the Luau files:

- `lune run tests/web_dump > ref.json`, then `node tests/web_check.mjs ref.json`
- `node tests/web_play.mjs <folder for pictures>` (needs Playwright)

## Change the code with Rojo (optional)

1. Install Rojo 7 (https://rojo.space) and its Studio plugin.
2. In this folder run `rojo serve`, then press Connect in the plugin.
3. `rojo build -o Padel.rbxl` makes the place file again.

All measurements, including the single metres-to-studs constant, are in `src/shared/Config.luau`.

## Tests (need Lune: https://github.com/lune-org/lune)

- `lune run tests/run` - physics, shots, serve calls and camera.
- `lune run tests/studio_sim` - runs the built place against a stand-in for Roblox with a robot player.

Neither one is Roblox Studio. Looks, feel, sounds, arms and real frame rate have not been tested.

## Placeholders

Court look, racket, swing movement, sounds, and the grey practice partner (it is not one of the bots).
Everything runs on the player's device for now. The server takes over in Milestone 3.
