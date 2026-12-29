--!strict
-- The coach: runs one drill at a time on the match engine, judges each ball, and measures what a padel player can use:
-- reading rebounds, timing, placing, choosing, positioning, reaction.
local Config = require("./Config")
local Drills = require("./Drills")
local Match = require("./Match")
local Shots = require("./Shots")
local Swing = require("./Swing")
local BallSim = require("./BallSim")
local v = vector.create

export type Coach = any
local Coach = {}
local MODES = { back = "glass", side = "glass", corner = "glass", bajada = "high", contrapared = "behind", volley = "volley", dropvolley = "volley", reflex = "volley" } :: { [string]: string }

local function say(c: Coach, kind: string, data: any?)
	local e: any = data or {}
	e.kind = kind
	table.insert(c.events, e)
end

function Coach.new(seat: any, seed: number): Coach
	return { seat = seat, seed = seed, events = {}, m = nil, drill = Drills.list[1], state = "off", ball = 0, points = 0, streak = 0, best = 0, misses = 0, timer = 0, hidden = false, ghost = nil, good = 0, pace = 1, order = {}, question = nil, clock = 0, sum = 0, judged = false }
end

local function random(c: Coach): number return Match.random(c.m) end

local function bot(id: number, x: number, z: number, side: number): any
	local s = Match.seat(id, { level = 2, style = "patient" })
	s.pos = v(x, 0, z * side)
	return s
end

local function shuffle(c: Coach, n: number): { number }
	local list = {}
	for i = 1, n do table.insert(list, i) end
	for i = n, 2, -1 do
		local j = math.floor(random(c) * i) + 1
		list[i], list[j] = list[j], list[i]
	end
	return list
end

function Coach.start(c: Coach, id: string, assisted: boolean)
	local d = Drills.find(id)
	c.drill, c.ball, c.points, c.streak, c.best, c.misses, c.good, c.sum, c.hidden, c.ghost, c.question = d, 0, 0, 0, 0, 0, 0, 0, false, nil, nil
	local me = c.seat
	me.hit, me.busy, me.human = nil, 0, true
	me.pos = v(d.stand[1], 0, d.stand[2])
	local seats = { me }
	if d.kind == "rally" then
		local a, b = bot(3, 2.4, 7.2, -1), bot(4, -2.4, 7.2, -1)
		a.level, b.level, a.coach, b.coach, a.name, b.name = 4, 4, true, true, "Coach", "Coach"
		table.insert(seats, a); table.insert(seats, b)
	end
	c.m = Match.new({ seats = seats, drill = true, pace = if assisted then Config.Sim.assistedPace else 1, seed = c.seed, outside = true })
	c.seed = (c.seed * 7 + 13) % 2147483646 + 1
	c.pace = c.m.pace
	c.m.score.tie = false
	if d.kind == "decide" then c.order = shuffle(c, #Drills.scenes) elseif d.kind == "place" then c.order = shuffle(c, #Drills.spots) end
	c.state, c.timer = "ready", 1.6
	say(c, "drill", { id = d.id, balls = d.balls, at = me.pos })
end

function Coach.stop(c: Coach)
	c.state = "off"
	if c.m then c.m.stage, c.m.ball = "idle", nil end
end

local function total(c: Coach): number return if c.drill.balls > 0 then c.drill.balls * 3 else 60 end
function Coach.stars(c: Coach): number
	if c.drill.balls == 0 then
		local n = if c.drill.kind == "rally" then c.best else c.good
		return if n >= 30 then 3 elseif n >= 15 then 2 elseif n >= 6 then 1 else 0
	end
	local r = c.points / total(c)
	return if r >= 0.8 then 3 elseif r >= 0.55 then 2 elseif r >= 0.3 then 1 else 0
end

local function finish(c: Coach)
	c.state = "off"
	c.m.stage, c.m.ball, c.hidden, c.ghost = "idle", nil, false, nil
	local d = c.drill
	local score = if d.kind == "rally" then c.best elseif d.kind == "endless" then c.good else c.points
	say(c, "done", { id = d.id, score = score, max = if d.balls > 0 then total(c) else 0, stars = Coach.stars(c), skill = d.skill, rating = math.floor(100 * math.min(1, if d.balls > 0 then c.points / total(c) else score / 30) + 0.5), balls = c.ball })
end

-- points 0..3 for this ball
local function judge(c: Coach, points: number, word: string, extra: any?)
	if c.judged then return end
	c.judged = true
	c.points += points
	if points > 0 then c.good += 1; c.streak += 1 else c.streak = 0; c.misses += 1 end
	if c.drill.kind ~= "rally" then c.best = math.max(c.best, c.streak) end
	local e: any = extra or {}
	e.points, e.word, e.streak, e.ball, e.balls, e.total = points, word, c.streak, c.ball, c.drill.balls, c.points
	say(c, "judge", e)
	c.state, c.timer = "rest", if c.drill.kind == "decide" or c.drill.kind == "place" then 4.5 elseif c.drill.kind == "endless" then 0.35 else 1.3
	c.hidden = false
end

local function feed(c: Coach)
	local d, m = c.drill, c.m
	local flip = if d.mirror and random(c) < 0.5 then -1 else 1
	c.flip = flip
	local function near(a: number, j: number): number return a + (random(c) * 2 - 1) * j end
	local speed = d.speed
	if d.kind == "endless" then speed = math.min(19, 10.5 + c.good * 0.3) end
	local from = v(d.from[1] * flip, d.from[2], d.from[3])
	local target = v(near(d.target[1], d.jitter[1]) * flip, 0, near(d.target[2], d.jitter[2]))
	local s = Shots.solve(from, target, speed, d.top, 0, d.clear)
	Match.feed(m, from, s.vel, s.spin, -1, d.serve, flip > 0)
	c.state, c.clock, c.want = "live", 0, nil
	say(c, "feed", { pos = from, speed = speed })
	if d.kind == "read" then
		-- where should the player be, and when?
		local spot, t = Swing.meet(m.ball, c.seat.pos, 1, m.flight, c.seat.hand, "glass")
		c.want, c.wantTime = spot, t
	end
end

local function nextBall(c: Coach)
	local d = c.drill
	if (d.balls > 0 and c.ball >= d.balls) or (d.kind == "endless" and c.misses >= 3) or (d.kind == "rally" and c.misses >= 3) then return finish(c) end
	c.ball += 1
	c.judged = false
	c.ghost = nil
	c.m.stage, c.m.ball = "idle", nil
	if d.kind == "serve" then
		c.right = c.ball % 2 == 1
		c.m.score.points[1] = if c.right then 0 else 1 -- which side to serve from
		c.seat.pos = v(if c.right then 1.6 else -1.6, 0, Config.Court.serviceLine + 0.55)
		c.m.stage, c.m.wait = "ready", 0
		c.state = "serve"
		say(c, "serve", { right = c.right, at = c.seat.pos })
	elseif d.kind == "decide" then
		local s = Drills.scenes[c.order[(c.ball - 1) % #c.order + 1]]
		c.seat.pos = v(s.me[1], 0, s.me[2])
		c.m.seats = { c.seat, bot(1, s.mate[1], s.mate[2], 1), bot(3, -s.a[1], s.a[2], -1), bot(4, -s.b[1], s.b[2], -1) }
		c.m.ball = BallSim.new(v(s.ball[1], s.ball[2], s.ball[3]))
		c.m.last = c.m.ball.pos
		local mix = shuffle(c, #s.options)
		local options = {}
		for _, i in mix do table.insert(options, s.options[i]) end
		c.question, c.state, c.clock = { scene = s, options = options }, "ask", 0
		say(c, "ask", { id = s.id, options = options, at = c.seat.pos })
	elseif d.kind == "place" then
		local s = Drills.spots[c.order[(c.ball - 1) % #c.order + 1]]
		c.seat.pos = v(s.start[1], 0, s.start[2])
		c.m.seats = { c.seat, bot(1, s.mate[1], s.mate[2], 1), bot(3, -s.a[1], s.a[2], -1), bot(4, -s.b[1], s.b[2], -1) }
		c.m.ball = BallSim.new(v(s.ball[1], s.ball[2], s.ball[3]))
		c.m.last = c.m.ball.pos
		c.want, c.state, c.clock = v(s.best[1], 0, s.best[2]), "walk", 0
		c.spot = s
		say(c, "place", { id = s.id, at = c.seat.pos, seconds = 4 })
	else feed(c) end
end

-- the answer to a decision question: which option, 1..n
function Coach.answer(c: Coach, i: number)
	if c.state ~= "ask" or not c.question then return end
	local s = c.question.scene
	local pick = c.question.options[i]
	local points = if pick == s.best then (if c.clock < 3 then 3 else 2) elseif pick == s.ok then 1 else 0
	c.sum += c.clock
	judge(c, points, if points > 1 then "j_right" elseif points == 1 then "j_ok" else "j_wrong", { why = "w_" .. s.id, best = s.best, seconds = c.clock })
	c.question = nil
end

-- how this drill wants the ball met: used by the ring on the floor
function Coach.mode(c: Coach): string
	return MODES[c.drill.id] or (if c.drill.group == "air" then "air" elseif c.drill.kind == "read" then "glass" else "any")
end

local function has(list: { string }, x: string): boolean
	for _, y in list do if y == x then return true end end
	return #list == 0
end

-- how good was this shot? 1 in, +1 in the zone, +1 clean timing
local function value(c: Coach, reason: string, won: boolean, mine: any): (number, string)
	local d = c.drill
	if not mine then return 0, "j_miss" end
	if not won then return 0, reason end
	if not has(d.want, mine.name) then return 1, "j_other" end
	local points = 1
	local z = d.zone
	if #z == 0 then points += 1
	elseif c.land then
		local x, deep = c.land.x * (c.flip or 1), -c.land.z
		if deep >= z[3] and deep <= z[4] and ((x >= z[1] and x <= z[2]) or (-x >= z[1] and -x <= z[2])) then points += 1 end
	end
	if math.abs(mine.timing) < 0.45 then points += 1 end
	return points, if points == 3 then "j_perfect" elseif points == 2 then "j_good" else "j_in"
end

-- dt: real seconds. Returns nothing; read c.events and the engine's own events through Coach.drain.
function Coach.step(c: Coach, dt: number)
	if c.state == "off" then return end
	local m, d = c.m, c.drill
	c.clock += dt
	if c.state == "ready" or c.state == "rest" then
		c.timer -= dt
		if m.ball and m.stage ~= "idle" then Match.step(m, dt) end
		if c.timer <= 0 then nextBall(c) end
		return
	end
	if c.state == "ask" then
		if c.clock > 12 then Coach.answer(c, 0) end
		return
	end
	if c.state == "walk" then
		if c.clock >= 4 then
			local off = Swing.distance(c.seat.pos, c.want)
			c.ghost = { spot = c.want }
			judge(c, if off < 0.7 then 3 elseif off < 1.2 then 2 elseif off < 1.9 then 1 else 0, if off < 0.7 then "j_perfect" elseif off < 1.9 then "j_close" else "j_far", { off = off, why = "w_" .. c.spot.id })
		end
		return
	end
	Match.step(m, dt)
	if d.kind == "read" and c.state == "live" and m.stage == "live" then
		if m.flight.bounces >= 1 and not c.hidden then
			c.hidden = true
			say(c, "hide")
		end
		if not c.want then judge(c, 0, "j_miss")
		elseif m.tick * BallSim.STEP >= c.wantTime then
			-- the ball is here now: how far from the right spot is the player?
			local off = Swing.distance(c.seat.pos, c.want)
			local best = math.min(off, Swing.distance(c.seat.pos, v(2 * m.ball.pos.x - c.want.x, 0, c.want.z))) -- forehand or backhand side, both fine
			c.sum += best
			c.ghost = { spot = c.want, ball = m.ball.pos }
			judge(c, if best < 0.45 then 3 elseif best < 0.85 then 2 elseif best < 1.4 then 1 else 0, if best < 0.45 then "j_perfect" elseif best < 1.4 then "j_close" else "j_far", { off = best })
			c.timer = 1.8
		end
	end
end

-- Engine events, with the coach listening in
function Coach.drain(c: Coach): { any }
	local list = if c.m then Match.drain(c.m) else {}
	local d = c.drill
	for _, e in list do
		if e.kind == "hit" and e.by == c.seat.id then
			c.mine, c.land = e, nil
			if d.kind == "rally" then c.count = (c.count or 0) + 1; c.best = math.max(c.best, c.count); c.good += 1; say(c, "count", { count = c.count, best = c.best }) end
		elseif e.kind == "launch" and e.by == 0 then c.mine, c.land, c.count = nil, nil, 0
		elseif e.kind == "touch" and e.name == "Ground" and c.mine and not c.land then
			c.land = e.pos
			if d.kind == "shot" and not c.judged and e.pos.z < 0 and e.surface == "turf" then
				local points, word = value(c, "", true, c.mine)
				judge(c, points, word, { name = c.mine.name, timing = c.mine.timing, land = e.pos, speed = c.mine.speed })
			elseif d.kind == "endless" and not c.judged and e.pos.z < 0 and e.surface == "turf" then judge(c, 1, "j_in", { name = c.mine.name })
			end
		elseif e.kind == "verdict" and c.state ~= "off" then
			if d.kind == "serve" then
				local good = e.what == "point" or (e.what == "let")
				local points, word = value(c, e.reason, good and c.mine ~= nil, c.mine)
				judge(c, points, word, { name = if c.mine then c.mine.name else "", land = c.land, timing = if c.mine then c.mine.timing else 0 })
			elseif d.kind == "rally" then judge(c, 0, if e.reason == "secondBounce" and e.side == -1 then "j_miss" else e.reason, { count = c.count })
			elseif not c.judged then judge(c, 0, if c.mine then e.reason else "j_miss") end
		elseif e.kind == "again" then
			if d.kind == "serve" then c.mine = nil end
		end
	end
	for _, e in c.events do table.insert(list, e) end
	c.events = {}
	return list
end

return Coach
