# Kitefall

An original 3D swinging action game for the browser. No build step and no paid assets: models, textures, sound and music are generated in code.

Run it from a web server (modules and workers do not load from `file://`):

    npx serve kitefall

- `js/player.js` movement; `TUNE` at the top holds the swing feel
- `js/citydata.js` city layout and collision, `js/cityview.js` how it is drawn
- `tools/sculpt.mjs` sculpts every character; run `node tools/sculpt.mjs` after a change to rebuild `js/bodies.js`
- `js/bones.js` skeleton, `js/rig.js` materials, suits and poses, `js/combat.js` fights and the boss
- `js/story.js` chapters, races, crimes, kites; `js/audio.js` score and effects
- `js/crowd.worker.js` citizens, traffic and birds on spare CPU cores

`vendor/` holds three.js r170 (MIT).
