--!strict
local T = require("./kit")
local Match, Brain, Score, Racket, Walk, Config = require("../src/shared/Match"), require("../src/shared/Brain"), require("../src/shared/Score"), require("../src/shared/Racket"), require("../src/shared/Walk"), require("../src/shared/Config")
local v = vector.create
local function bots(a: number, b: number, format: string, seed: number, strict: boolean): (any, any)
	local seats = {}
	for i = 1, 4 do table.insert(seats, Match.seat(i, { level = if i <= 2 then a else b, style = Brain.styleOrder[(i + seed) % 4 + 1] })) end
	local m = Match.new({ seats = seats, format = format, deuce = "star", seed = seed * 7919, strict = strict })
	local log = { shots = 0, points = 0, glass = 0, hits = 0, kinds = {}, outside = 0, bad = "" }
	Match.start(m)
	local t = 0
	while m.stage ~= "over" and t < 3600 do
		Match.step(m, 1 / 30); t += 1 / 30
		for _, s in m.seats do
			if m.stage == "live" and s.pos.z * Match.sideOf(m, s.pair) < 0.4 then log.bad = "crossed the net" end
			if math.abs(s.pos.x) > 4.76 then
				log.outside += 1
			end
		end
		for _, e in Match.drain(m) do
			if e.kind == "point" then log.points += 1; log.shots += e.shots elseif e.kind == "hit" then log.hits += 1; log.kinds[e.name] = (log.kinds[e.name] or 0) + 1 end
		end
	end
	for _, s in m.seats do log.glass += s.stats.glass end
	log.time = t
	return m, log
end

return function()
	-- whole matches between bots
	local kinds, shots, points, glass, hits, strong = {}, 0, 0, 0, 0, 0
	for seed = 1, 12 do
		local m, log = bots(3, 3, "tiebreak", seed, true)
		if m.stage ~= "over" or log.bad ~= "" then T.check("match " .. seed .. " finishes", false, log.bad) end
		for k in log.kinds do kinds[k] = true end
		shots += log.shots; points += log.points; glass += log.glass; hits += log.hits
	end
	T.check("rallies are about as long as real ones (5-13 shots)", shots / points > 5 and shots / points < 13, string.format("%.1f over %d points", shots / points, points))
	T.check("bots let balls pass and play them off the glass", glass / hits > 0.08, string.format("%.0f%% of shots", glass / hits * 100))
	local n = 0
	for _ in kinds do n += 1 end
	T.check("bots use a wide choice of shots", n >= 15, n)
	for seed = 1, 12 do
		local m = bots(if seed % 2 == 0 then 4 else 2, if seed % 2 == 0 then 2 else 4, "tiebreak", seed + 20, true)
		if m.score.winner == (if seed % 2 == 0 then 1 else 2) then strong += 1 end
	end
	T.check("pro bots beat club bots", strong >= 8, strong .. " of 12")
	local full = bots(1, 1, "set", 3, false)
	T.check("a whole set reaches its end", full.stage == "over" and #full.score.history == 1, full.score.history[1] and (full.score.history[1][1] .. "-" .. full.score.history[1][2]))

	-- a late message is judged at the moment the player really swung
	local function rally(late: number): (any, any)
		local me = Match.seat(2, { human = true })
		me.pos = v(0.4, 0, 7.4)
		local m = Match.new({ seats = { me }, drill = true, grace = 0.25, seed = 5 })
		Match.feed(m, v(0, 1, -7), v(0.6, 3.6, 11.2), vector.zero, -1, false, true)
		local swingAt = 0
		for t = 1, 700 do
			Match.tickBall(m)
			if swingAt == 0 and m.flight.bounces == 1 and m.ball.vel.y < 0.6 then swingAt = t end
			if swingAt > 0 and t == swingAt + late then
				Match.swing(m, 2, { charge = 0.5, aimX = 0.2, aimZ = 0.5 }, m.launch.id, swingAt)
			end
			if m.hitter == 2 then break end
		end
		for _, e in Match.drain(m) do if e.kind == "launch" and e.by == 2 then return e, m end end
		return nil, m
	end
	local now = rally(0)
	for _, ms in { 60, 120, 200, 240 } do
		local late = rally(math.floor(ms / 1000 * 240))
		T.check("a swing that arrives " .. ms .. " ms late gives exactly the same shot", now ~= nil and late ~= nil and late.pos == now.pos and late.vel == now.vel, if late then late.late else "no hit")
	end
	T.check("a swing older than the limit is not moved back in time", (function() local e = rally(150); return e == nil or e.vel ~= now.vel end)())
	do
		local me = Match.seat(2, { human = true }); me.pos = v(0.4, 0, 7.4)
		local m = Match.new({ seats = { me }, drill = true, grace = 0.25, seed = 5 })
		Match.feed(m, v(0, 1, -7), v(0.6, 3.6, 11.2), vector.zero, -1, false, true)
		for _ = 1, 100 do Match.tickBall(m) end
		T.check("a swing at an old flight of the ball is refused", Match.swing(m, 2, { charge = 1 }, m.launch.id - 1, 50) == nil)
		me.pos = v(-4, 0, 2)
		Match.swing(m, 2, { charge = 0.5, aimX = 0 })
		local whiff = false
		for _, e in Match.drain(m) do if e.kind == "whiff" then whiff = true end end
		T.check("nobody can hit a ball out of reach", whiff and me.hit == nil)
		me.busy, me.pos = 0, v(0.4, 0, 7.4)
		for _ = 1, 110 do Match.tickBall(m) end
		local h = Match.swing(m, 2, { charge = 99, aimX = 0 / 0, aimZ = -50, lob = "yes", power = 1000 })
		T.check("orders with impossible values are cut back", h == nil or vector.magnitude(h.shot.vel) < 40, if h then vector.magnitude(h.shot.vel) else "none")
	end
	-- a player leaves in the middle of a match and a bot goes on
	do
		local seats = {}
		for i = 1, 4 do table.insert(seats, Match.seat(i, { level = 2, human = i == 1 })) end
		local m = Match.new({ seats = seats, format = "tiebreak", seed = 99 })
		Match.start(m)
		for _ = 1, 30 * 20 do Match.step(m, 1 / 30) end
		seats[1].human = false
		for _ = 1, 30 * 1500 do Match.step(m, 1 / 30); if m.stage == "over" then break end end
		T.check("a bot takes the place of a player who leaves", m.stage == "over", m.stage)
	end
	-- walls and gates for feet
	local p = v(4, 0, 5)
	for _ = 1, 100 do p = Walk.step(p, 0.05, 0, 1, 0.45) end
	T.check("nobody walks through the glass", p.x <= 4.75)
	p = v(4.6, 0, 0.62)
	for _ = 1, 60 do p = Walk.step(p, 0.05, 0, 1, 0.45) end
	T.check("the gate leads outside", p.x > 5.5, p.x)
	-- rackets
	local lopsided = ""
	for _, part in Racket.parts do for _, o in part.options do local s = o.stats; if s and s.power + s.control + s.spin + s.sweet + s.speed ~= 0 then lopsided = o.id end end end
	T.check("every racket option gives as much as it takes", lopsided == "", lopsided)
	local most = 0
	for _, a in Racket.parts[1].options do for _, b in Racket.parts[2].options do for _, c in Racket.parts[3].options do for _, d in Racket.parts[4].options do
		local f = Racket.feel(Racket.clean({ shape = a.id, weight = b.id, balance = c.id, core = d.id }, 99))
		most = math.max(most, math.abs(f.power - 1))
	end end end end
	T.check("no racket changes ball speed by more than 10 %", most <= 0.1, most)
	T.check("locked and unknown parts are refused", Racket.clean({ shape = "diamond", colour = "gold", weight = "lead" }, 1).shape == "teardrop" and Racket.clean({ colour = "gold" }, 1).colour == "clay")
end
