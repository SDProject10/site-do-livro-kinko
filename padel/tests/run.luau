--!strict
-- All tests. Run from the project folder with:  lune run tests/run      (or one group: lune run tests/run -- rules)
local process = require("@lune/process")
local T = require("./kit")
local groups: { { any } } = {
	{ "ball", "Ball physics", require("./ball_test") },
	{ "shots", "Shots", require("./shots_test") },
	{ "rules", "Rules", require("./rules_test") },
	{ "match", "Matches, bots, lag and rackets", require("./match_test") },
	{ "online", "Online play", require("./online_test") },
	{ "lobby", "Club house and saving", require("./lobby_test") },
	{ "drills", "Training drills", require("./drill_test") },
	{ "profile", "Progress, words, moves and venues", require("./profile_test") },
	{ "camera", "Camera", require("./camera_test") },
	{ "cinema", "Film crew: cameras and replays", require("./cinema_test") },
}
local only = process.args[#process.args]
for _, g in groups do if #process.args == 0 or only == g[1] then T.group(g[2]); g[3]() end end
T.done()
