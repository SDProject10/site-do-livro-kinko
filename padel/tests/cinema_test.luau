--!strict
-- The film crew: cameras stay inside the hall, replays fit in the pause between points, and the tape stays short.
local T = require("./kit")
local Cinema = require("../src/shared/Cinema")
local Match = require("../src/shared/Match")
local Moves = require("../src/shared/Moves")
local Venues = require("../src/shared/Venues")
local v = vector.create

return function()

	local bad = ""
	local function sane(name: string, s: any)
		local e = s.eye
		if e.y < 0.2 or e.y > 8 or math.abs(e.x) > 15 or math.abs(e.z) > 16.5 or s.fov < 20 or s.fov > 70 or vector.magnitude(s.at - s.eye) < 0.5 or s.eye.x ~= s.eye.x then bad = name .. " " .. tostring(s.eye) .. " " .. tostring(s.fov) end
	end
	for _, id in Venues.order do for _, side in { 1, -1 } do for t = 0, Cinema.INTRO, 0.1 do sane(id, Cinema.intro(id, t, side, v(3 * side, 0, -7.5 * side))) end end end
	for t = 0, 60, 0.25 do local s, dark = Cinema.menu(t); sane("menu", s); if dark < 0 or dark > 1 then bad = "dark" end end
	for _, x in { -4, 0, 4 } do for _, z in { -8, -2, 2, 8 } do for t = 0, 8, 0.2 do sane("win", Cinema.win(t, v(x, 0, z), if z > 0 then 1 else -1)) end end end
	T.check("menu, intro and winner cameras stay inside every arena", bad == "", bad)

	local tape = Cinema.tape()
	T.check("an empty tape gives no replay", Cinema.start(tape) == nil)
	for i = 1, 60 * 20 do
		Cinema.record(tape, 1 / 60, { ball = v(0, 1, i / 100), n = i })
		if i == 60 * 19 then Cinema.hit(tape, 3, v(1, 1.2, -6)) end
	end
	T.check("the tape keeps about seven seconds", tape.last - tape.first < 60 * 7 + 4, tape.last - tape.first)
	local r, frames, slowest, seen, backwards = Cinema.start(tape), 0, 9, 0, false
	local was = r.t
	while not r.done and frames < 9999 do
		local a, b, k, passed = Cinema.play(r, 1 / 60)
		if r.t < was or k < 0 or k > 1 or b.n < a.n then backwards = true end
		slowest = math.min(slowest, (r.t - was) * 60)
		was = r.t
		seen += #passed
		local s = Cinema.watch(r, 1 / 60, a.ball)
		sane("replay", s)
		if math.abs(s.eye.x) > 4.95 or math.abs(s.eye.z) > 9.95 then bad = "outside the glass" end
		frames += 1
	end
	T.check("a replay fits in its time", frames / 60 <= Cinema.REPLAY + 0.05, frames / 60)
	T.check("a replay runs forward and slows down at the hit", not backwards and slowest < 0.25 and seen > 60, slowest)
	T.check("the replay camera stands on the court", bad == "", bad)

	-- a whole match: replays happen, not too often, and every one gets a longer pause
	local seats = {}
	for i = 1, 4 do table.insert(seats, Match.seat(i, { level = 4 })) end
	local m = Match.new({ seats = seats, format = "short", seed = 4242, strict = true, replays = true })
	Match.start(m)
	local points, again, short, close, last = 0, 0, false, false, -9
	for _ = 1, 30 * 2400 do
		Match.step(m, 1 / 30)
		for _, e in Match.drain(m) do
			if e.kind == "point" then
				points += 1
				if e.replay then
					again += 1
					if m.stage ~= "over" and m.wait < Cinema.HOLD + Cinema.REPLAY then short = true end
					if points - last < 2 then close = true end
					last = points
				end
			end
		end
		if m.stage == "over" then break end
	end
	T.check("great points get a replay, but not too often", again > 0 and again <= points * 0.55 and not close, again .. " of " .. points)
	T.check("the next point waits for the replay", not short)
	local p = Moves.mood("joy", 0.4)
	T.check("joy lifts the racket, defeat lowers it", p.at.y > 0 and Moves.mood("sad", 0.4).at.y < -0.6)
end
