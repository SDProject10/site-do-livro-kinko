--!strict
-- All Milestone 1 tests. Run from the project folder with:  lune run tests/run
local T = require("./kit")
local groups: { { any } } = {
	{ "Ball physics", require("./ball_test") },
	{ "Shots", require("./shots_test") },
	{ "Swing, practice balls and partner", require("./play_test") },
	{ "Serve and rally calls", require("./serve_test") },
	{ "Camera", require("./camera_test") },
}
for _, g in groups do T.group(g[1]); g[2]() end
T.done()
