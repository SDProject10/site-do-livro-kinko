--!strict
-- Plays whole bot matches and prints a trace; tests/same_check.mjs plays them in JavaScript and compares.
local Match = require("../src/shared/Match")
for seed = 1, 3 do
	local seats = {}
	for i = 1, 4 do table.insert(seats, Match.seat(i, { level = seed + 1, style = ({ "patient", "smasher", "net", "lobber" })[(i + seed) % 4 + 1] })) end
	local m = Match.new({ seats = seats, format = "tiebreak", deuce = "star", seed = seed * 7919, strict = true })
	Match.start(m)
	for _ = 1, 30 * 1200 do
		Match.step(m, 1 / 30)
		for _, e in Match.drain(m) do
			if e.kind == "launch" then print(string.format("%d %s %.3f %.3f %.3f %.3f %.3f %.3f", e.by, e.name, e.pos.x, e.pos.y, e.pos.z, e.vel.x, e.vel.y, e.vel.z)) elseif e.kind == "point" then print("point " .. e.pair .. " " .. e.reason .. " " .. e.shots) end
		end
		if m.stage == "over" then break end
	end
end
