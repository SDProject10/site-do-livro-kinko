# Kitefall

An original 3D swinging action game for the browser. No build step and no paid assets: textures, sound and music are generated in code, voices are synthetic, cars and building parts are modelled in Blender by script, and movement comes from free motion capture.

Run it from a web server (modules and workers do not load from `file://`):

    npx serve kitefall

- `js/player.js` movement; `TUNE` at the top holds the swing feel
- `js/citydata.js` city layout and collision, `js/cityview.js` how it is drawn
- `tools/sculpt.mjs` sculpts every character; run `node tools/sculpt.mjs` after a change to rebuild `js/bodies.js`
- `js/bones.js` skeleton, `js/rig.js` materials, suits and poses, `js/combat.js` fights and the boss, `js/storm.js` the lightning powers (1 to 4, V)
- `js/traffic.js` cars as solid things: standing on them, being hit, punching, denting, carrying, throwing and blowing them up
- `desktop/` the Windows and Linux program, store screenshots and `STEAM.md`, the release guide
- `js/extras.js` achievements, lessons, key binding, comfort settings and controller menus
- `js/blast.js` fireballs, smoke, scorch marks and torn metal
- `js/retro.js` the City of Tomorrow, the world The Concept leaves behind after chapter 7; shaders ask `retro(position)` whether the rewrite has reached them
- `js/anormal.js` the Anormal Family and The Concept (story chapters 5 to 7)
- `tools/voices.py` records every spoken line with Kokoro and packs them into `js/voices.js`; run it after changing dialogue (`list` prints the script)
- `js/story.js` chapters, races, crimes, kites; `js/audio.js` score and effects
- `js/crowd.worker.js` people and traffic on spare CPU cores

- `js/rt.js` ray tracer that runs in the shaders: reflections and bounced light (Off, On, Max)
- `js/motion.js` motion capture clips, built by `tools/motion.py`; `js/moves.js` plays and blends them
- `tools/blender/vehicles.py` and `buildings.py` model the cars and the facade parts and pack them into `js/vehicles.js` and `js/facades.js`; `js/models.js` loads them
- `js/dress.js` and `js/dress.worker.js` place facade parts and street furniture near the camera
- `models/` the same models as `.blend` and `.glb` files, to open and edit (the game does not load these)

## Credits

The motion data was obtained from mocap.cs.cmu.edu, the CMU Graphics Lab Motion Capture Database, which was created with funding from NSF EIA-0196217. BVH conversion by B. Hahne.

Voices were made with Kokoro (Apache-2.0) through kokoro-onnx (MIT). They are synthetic; no actor was recorded or copied.

`vendor/` holds three.js r170 (MIT).

Typeface: Barlow by Jeremy Tribby, SIL Open Font License (`fonts/OFL.txt`).
