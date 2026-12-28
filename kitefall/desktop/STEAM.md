# Putting Kitefall on Steam

## Build
1. Download the Electron zip for each system (`win32-x64`, `linux-x64`) from https://github.com/electron/electron/releases
2. `node desktop/pack.cjs electron-v45.8.2-win32-x64.zip builds/windows` and the same for Linux
3. Test on a real Windows computer. F11 or Alt+Enter switches full screen; `Kitefall.exe --window` starts in a window

Tested so far: the Linux build starts, plays without internet and quits, on a machine with no graphics card. The Windows build has only been put together, never started.

## Steam account steps (only you can do these)
- Join Steamworks, give identity, bank and tax details, and pay the $100 fee for the game. Valve pays it back after $1,000 of sales
- There is a 21-day wait between paying the fee and the first release
- The "Coming soon" page must be up for at least two weeks. Send it for review at least 7 business days before you want it live
- Valve reviews the store page and the build
- Check the current rules first: https://partner.steamgames.com/doc/gettingstarted/onboarding

## Store page
- Screenshots: `desktop/store/`, all 1920 x 1080
- Still needed: header 920 x 430, small 462 x 174, main 1232 x 706, vertical 748 x 896, library 600 x 900 pictures, and a trailer
- Short description: Swing between the towers of Port Solace as Kite, a courier who never takes the stairs. Throw cars, tie up crooks with your own cables, and stand with a very odd family against something that wants to rewrite history.
- Do not name other superhero games or characters anywhere on the page

## Content survey
Answer yes to AI-generated content made before release. Suggested text: "Code, 3D models, textures, sound effects, music and story were made with an AI assistant. Voices are synthetic. Nothing is generated while the game runs."

## Achievements
Create these in Steamworks with exactly these API names (list and wording in `js/extras.js`), then put `steamworks.js` in the program's `node_modules` and the App ID in `steam_appid.txt`. This link to Steam has not been tested, because it needs a real App ID.

first, gantry, family, end, kite1, kites, race, gold, clean, far, trick, fall, ko, ko2, combo, link, lift, throw, boom, storm, level
