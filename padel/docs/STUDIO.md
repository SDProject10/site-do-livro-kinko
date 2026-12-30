# Roblox Studio, step by step

You need a Windows PC or a Mac. Roblox Studio does not run on iPad.
The game has not been opened in real Studio yet: it was tested in a stand-in. Step 2 is the important one.

## 1. Open it
1. Install Roblox Studio from https://create.roblox.com and sign in.
2. Copy `Padel.rbxl` to the computer and double-click it.
3. The scene is empty. That is normal: the game builds the court when it starts.

## 2. Play it
1. Press **Play** (F5). Stop with Shift+F5.
2. Open the **Output** window (in the Window or View menu). If there is red text, copy all of it and send it to me.
3. After some seconds you should read "Padel: ... Blender meshes ready". The court then changes from simple shapes to the detailed arena. If a yellow warning says that the models could not be built, do step 4.
4. Without step 3 below you see "Saving is not working right now". The game still works.

To test two players on one computer: in the Test tab choose a local server with 2 players, then Start. Press Quick match in both windows.

## 3. Turn on saving
1. File > Publish to Roblox. Make a new experience and keep it **private**.
2. File > Experience Settings > Security: turn on **Enable Studio Access to API Services**.
3. Play, change your racket colour, stop, play again. The colour should still be there.

After publishing you can play on your iPad: open the Roblox app with the same account.

## 4. The Blender models: one switch
Arenas, court, players, crowd, props and rackets were all made in Blender. They are packed inside the place (`ServerStorage.Workshop`). When a server starts it builds them and sends them to everybody. You import nothing.

For this, turn on Experience Settings > Security > **Allow Mesh / Image APIs**. Roblox may ask for ID verification (13+) before it works in a published game. The menu names can change: look for the words "Mesh" and "Image".

While the switch is off, the game still works, with simpler shapes.

**Not tested in real Studio.** The code follows Roblox's documentation and was run against a stand-in. This is the first thing to check, and the first thing I need to hear about.

If the switch is no option for you, the rackets can also be brought in by hand:

- Import 3D the files `models/out/racket_round.fbx`, `racket_teardrop.fbx` and `racket_diamond.fbx`. Make a Folder called `Models` in ReplicatedStorage and drag the three models into it. Their names must be `racket_round`, `racket_teardrop` and `racket_diamond`. The size is corrected by the game; if one is turned the wrong way, rotate it so that the tip points up and the face looks along Z.

The other models are in `models/out` too, as .glb or .fbx, to open in Blender or any 3D program.

## 5. The real sounds
Until you do this, the game uses a few sounds that come with Roblox. They do not sound like padel.

1. View > Asset Manager > Import: choose all files in `sounds/out`. (Roblox lists 100 free audio imports per 30 days, or 2,000 with ID: https://create.roblox.com/docs/audio/assets)
2. Make a Folder called `Sounds` in ReplicatedStorage.
3. For each sound add a Sound object to that folder. Its Name is the file name without `.wav` (`hit1`, `glass1` ...). Paste the asset id in SoundId.

Do `hit1` to `hit3`, `bounce1` to `bounce3`, `glass1`, `glass2`, `mesh` and `net` first. They matter most.

## 6. Badges
Create them on create.roblox.com (your experience > Badges). Paste each number in `ServerScriptService > Server > Ids`. While a number is 0 the badge only shows inside the game.

## 7. Change the code (optional)
Install Rojo 7 and its Studio plugin, run `rojo serve` in this folder, press Connect. `rojo build -o Padel.rbxl` makes the place again.

## Tell me after testing
- Any red text in Output
- Does Output say "Blender meshes ready"? How many seconds after Play?
- Is the glass easy to see, on the lowest graphics too?
- Do the arms and racket look right on your avatar?
- Frames per second (Shift+F5 in the Roblox app shows them)
- Two devices: does the ball ever jump?
