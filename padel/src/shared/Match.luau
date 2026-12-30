--!strict
--!native
-- A whole match: four seats, one ball, the umpire and the score. It runs on the server for online play, and on the
-- device for one player with bots and for training. It is given positions and orders, and answers with events.
-- Time: the ball moves in fixed ticks. A swing names the ball launch and the tick it was made at, so a late message can be
-- replayed at the moment the player really swung.
local Config = require("./Config")
local BallSim = require("./BallSim")
local Referee = require("./Referee")
local Score = require("./Score")
local Shots = require("./Shots")
local Cinema = require("./Cinema")
local Swing = require("./Swing")
local Walk = require("./Walk")
local Brain = require("./Brain")
local STEP = BallSim.STEP
local C, P = Config.Court, Config.Player

export type Order = { charge: number, aimX: number, aimZ: number, lob: boolean, touch: boolean }
export type Match = any
export type Seat = any

local Match = {}

local function emit(m: Match, kind: string, data: any?)
	local e: any = data or {}
	e.kind = kind
	table.insert(m.events, e)
end

function Match.random(m: Match): number
	m.seed = (m.seed * 48271) % 2147483647
	return m.seed / 2147483647
end

function Match.seat(id: number, options: any?): Seat
	local o: any = options or {}
	return {
		id = id, pair = if id <= 2 then 1 else 2, left = id % 2 == 1, pos = vector.create(0, 0, 0), goal = nil, run = 0,
		hand = o.hand or 1, human = o.human == true, assisted = o.assisted ~= false, name = o.name or "", style = o.style or "patient", level = o.level or 2,
		feel = o.feel or { power = 1, error = 1, spin = 1, window = 1, reach = 1 }, look = o.look, hit = nil, busy = 0, brain = {}, push = false,
		stats = { hits = 0, winners = 0, errors = 0, aces = 0, faults = 0, best = 0, glass = 0, kinds = {} },
	}
end

-- options: seats, format, deuce, outside, strict (body and net touches count), pace, grace (seconds a late swing may reach back), seed, first
function Match.new(o: any): Match
	local m: Match = {
		seats = o.seats, score = Score.new(o.format or "tiebreak", o.deuce or "star", o.first or 1), drill = o.drill == true, outside = o.outside ~= false,
		strict = o.strict == true, pace = o.pace or 1, grace = math.floor((o.grace or 0) / STEP), seed = o.seed or 1234567, events = {},
		stage = "idle", wait = 0, attempt = 1, ref = nil, ball = nil, last = nil, flight = Swing.fresh(), launch = nil, launches = 0, tick = 0, acc = 0,
		replays = o.replays == true, quiet = 0, verdict = nil, shots = 0, longest = 0, points = 0, path = nil, hitter = nil,
	}
	return m
end

function Match.sideOf(m: Match, pair: number): number
	local one = if m.score.flipped then -1 else 1
	return if pair == 1 then one else -one
end

function Match.find(m: Match, id: number): Seat?
	for _, s in m.seats do if s.id == id then return s end end
	return nil
end

function Match.home(m: Match, s: Seat, z: number): vector
	local side = Match.sideOf(m, s.pair)
	return vector.create((if s.left then -1 else 1) * side * 2.4, 0, z * side)
end

-- Everybody to their places for the next serve
function Match.place(m: Match)
	local server, receiver, right = Score.server(m.score), Score.receiver(m.score), Score.fromRight(m.score)
	for _, s in m.seats do
		local side = Match.sideOf(m, s.pair)
		if s.id == server then s.pos = vector.create((if right then 1 else -1) * side * 1.6, 0, side * (C.serviceLine + 0.55))
		elseif s.pair == (if server <= 2 then 1 else 2) then s.pos = Match.home(m, s, 2.6)
		elseif s.id == receiver then s.pos = vector.create((if right then 1 else -1) * side * 2.9, 0, side * 8.1)
		else s.pos = Match.home(m, s, 6.4) end
		s.goal, s.hit, s.busy, s.brain = nil, nil, 0, {}
		s.push = s.pair == (if server <= 2 then 1 else 2)
	end
	m.stage, m.wait, m.ball, m.ref, m.verdict, m.path, m.launch, m.shots, m.hitter = "ready", 0, nil, nil, nil, nil, nil, 0, nil
	emit(m, "place", { server = server, receiver = receiver, right = right, attempt = m.attempt })
end

function Match.start(m: Match)
	emit(m, "start")
	Match.place(m)
end

-- A new flight of the ball. Everything a client needs to follow it is in this one event.
function Match.fly(m: Match, by: number, name: string, pos: vector, vel: vector, spin: vector, late: number)
	m.launches += 1
	m.ball = BallSim.new(pos, vel, spin)
	m.last, m.tick, m.path = pos, 0, nil
	m.flight = Swing.fresh()
	m.launch = { id = m.launches, by = by, name = name, pos = pos, vel = vel, spin = spin, ref = if m.ref then Referee.copy(m.ref) else nil }
	for _, s in m.seats do s.hit = nil end
	emit(m, "launch", { id = m.launches, by = by, name = name, pos = pos, vel = vel, spin = spin, late = late })
end

local function finish(m: Match)
	local v = m.verdict
	m.verdict = nil
	m.stage = "dead"
	for _, s in m.seats do s.hit = nil end
	m.longest = math.max(m.longest, m.shots)
	if m.drill then
		m.wait = 1.4
		emit(m, "verdict", { what = v.kind, side = v.winner, reason = v.reason, shots = m.shots })
		return
	end
	if v.kind == "let" then
		m.wait = 1.3
		emit(m, "let", { reason = v.reason })
		return
	end
	local last = if m.hitter then Match.find(m, m.hitter) else nil
	if v.kind == "fault" then
		if last then last.stats.faults += 1 end
		if m.attempt == 1 then
			m.attempt, m.wait = 2, 1.3
			emit(m, "fault", { reason = v.reason, second = true })
			return
		end
		emit(m, "fault", { reason = v.reason, second = false })
		v = { kind = "point", winner = -Match.sideOf(m, if Score.server(m.score) <= 2 then 1 else 2), reason = "doubleFault" }
	end
	local pair = if Match.sideOf(m, 1) == v.winner then 1 else 2
	local won = false
	if last then
		won = last.pair == pair
		if won then last.stats.winners += 1 else last.stats.errors += 1 end
		if v.reason == "ace" then last.stats.aces += 1 end
	end
	m.points += 1
	m.attempt = 1
	local changes = Score.point(m.score, pair)
	local name = if m.launch then m.launch.name else ""
	m.quiet += 1
	local again = m.replays and Cinema.great(name, m.shots, won, m.quiet)
	if again then m.quiet = 0 end
	emit(m, "point", { pair = pair, reason = v.reason, by = m.hitter, winner = won, shots = m.shots, name = name, replay = again })
	m.wait = 2.3
	for _, c in changes do
		if c.kind ~= "point" then emit(m, c.kind, { pair = c.pair }) end
		if c.kind == "ends" or c.kind == "game" then m.wait = 3 end
		if c.kind == "match" then m.stage, m.wait = "over", 0 end
	end
	if again and m.stage ~= "over" then m.wait = math.max(m.wait, Cinema.HOLD + Cinema.REPLAY + 0.4) end
end

local function rule(m: Match, v: any)
	if not v or m.verdict then return end
	m.verdict = { kind = v.kind, winner = v.winner, reason = v.reason, tick = m.tick }
	if m.grace == 0 then finish(m) end
end
Match.rule = rule

-- The deciding point: the receiving pair says which side the serve comes to
function Match.choose(m: Match, id: number, right: boolean)
	local s = Match.find(m, id)
	if m.stage ~= "choose" or not s or s.pair == (if Score.server(m.score) <= 2 then 1 else 2) then return end
	Score.choose(m.score, right)
	Match.place(m)
end

function Match.press(m: Match, id: number): boolean
	if m.stage ~= "ready" or Score.server(m.score) ~= id then return false end
	local s = Match.find(m, id)
	if not s then return false end
	local side = Match.sideOf(m, s.pair)
	m.stage = "drop"
	Match.fly(m, id, "drop", vector.create(s.pos.x + 0.45 * side * s.hand, 1.05, s.pos.z + 0.05 * side), vector.create(0, -1.2, 0), vector.zero, 0)
	return true
end

local function clampOrder(o: any): Order
	local function n(v: any, lo: number, hi: number): number
		return if type(v) == "number" and v == v then math.clamp(v, lo, hi) else (lo + hi) / 2
	end
	return { charge = n(o.charge, 0, 1), aimX = n(o.aimX, -1, 1), aimZ = n(o.aimZ, 0, 1), lob = o.lob == true, touch = o.touch == true }
end

-- The same sums on the player's device and on the server, so a hit can be shown at once and still be judged fairly.
function Match.shot(s: Seat, side: number, order: Order, plan: any, serving: boolean): any
	local at, facing = plan.ball.pos, side
	local across = Swing.sideOf(at.x, s.pos.x, facing, s.hand)
	local name = Shots.choose({
		height = at.y, bounced = plan.bounced, sinceBounce = plan.sinceBounce, side = across, netDistance = s.pos.z * side, back = plan.back, sideWall = plan.sideWall,
		behind = plan.behind, forward = -plan.ball.vel.z * side, depth = at.z * side, outside = Walk.isOut(s.pos), wantLob = order.lob, wantTouch = order.touch, isReturn = serving, charge = order.charge,
		aimX = order.aimX, aimZ = order.aimZ, speed = vector.magnitude(plan.ball.vel), short = plan.short,
	})
	local go = Shots.build(name, at, side, order.aimX, order.aimZ, order.charge, s.hand, s.feel.power * (if s.human then 1 else Brain.levels[s.level].power), s.feel.spin)
	local forgiving = (if s.human and s.assisted then 0.45 else 1) * s.feel.error
	local vel = Shots.miss(go.vel, Shots.kinds[name], plan.timing, plan.stretch, order.charge, s.hand * (if across >= 0 then 1 else -1), forgiving)
	return { name = name, pos = at, vel = vel, spin = go.spin, timing = plan.timing, stretch = plan.stretch, side = across, ok = go.ok }
end

function Match.serveShot(s: Seat, side: number, right: boolean, order: Order, ball: BallSim.Ball): any
	local name = if order.touch then "serveSlice" else "serveFlat"
	local k = Shots.kinds[name]
	local box = (if right then -1 else 1) * side
	local wide = math.clamp(0.5 + order.aimX * side * box * 0.5, 0, 1)
	local target = vector.create(box * (0.6 + 3.8 * wide), 0, -side * math.clamp(k.depth + (order.aimZ - 0.5) * 1.6, 3.5, 6.5))
	local charge = if s.human and s.assisted then 0.3 + order.charge * 0.4 else order.charge
	local go = Shots.solve(ball.pos, target, (k.soft + (k.hard - k.soft) * charge) * s.feel.power, k.top * s.feel.spin, k.side * s.hand * s.feel.spin, k.clear)
	local timing = math.clamp(ball.vel.y / 3.2, -1, 1) -- the top of the bounce is the best moment
	local forgiving = (if s.human and s.assisted then 0.4 else 0.9) * s.feel.error
	return { name = name, pos = ball.pos, vel = Shots.miss(go.vel, k, timing, 0, charge * 0.6, s.hand, forgiving), spin = go.spin, timing = timing, stretch = 0, side = 1, ok = true }
end

-- The ball, its flight notes and the umpire's notes, `ticks` after the last launch
function Match.replay(launch: any, ticks: number): (any, any, any, boolean)
	local b, f = BallSim.new(launch.pos, launch.vel, launch.spin), Swing.fresh()
	local ref = if launch.ref then Referee.copy(launch.ref) else nil
	local over = false
	for _ = 1, ticks do
		local hits: { BallSim.Contact } = {}
		BallSim.step(b, STEP, hits)
		f.since += STEP
		for _, c in hits do
			Swing.note(f, c)
			if ref and Referee.ball(ref, c) then over = true end
		end
	end
	return b, f, ref, over
end

local function connect(m: Match, s: Seat, h: any, late: number)
	local side = Match.sideOf(m, s.pair)
	if h.serve then
		local right = Score.fromRight(m.score)
		if h.wrong then
			if s.human and s.assisted then
				m.stage, m.ball, m.launch = "ready", nil, nil
				emit(m, "again", { reason = h.wrong })
			else
				m.hitter = s.id
				m.ref = Referee.serve(side, right, m.outside)
				rule(m, { kind = "fault", winner = 0, reason = h.wrong })
			end
			return
		end
		m.ref = Referee.serve(side, right, m.outside)
		m.stage = "live"
	else
		local receiver = m.drill or Score.receiver(m.score) == s.id
		local v = Referee.racket(m.ref, side, h.shot.pos, receiver, Walk.isOut(s.pos))
		if v then return rule(m, v) end
	end
	m.shots += 1
	m.hitter = s.id
	s.busy = 0.35
	local k = s.stats
	k.hits += 1
	k.kinds[h.shot.name] = (k.kinds[h.shot.name] or 0) + 1
	if h.glass then k.glass += 1 end
	local speed = vector.magnitude(h.shot.vel)
	k.best = math.max(k.best, speed)
	Match.fly(m, s.id, h.shot.name, h.shot.pos, h.shot.vel, h.shot.spin, late)
	emit(m, "hit", { by = s.id, name = h.shot.name, pos = h.shot.pos, speed = speed, timing = h.shot.timing, stretch = h.shot.stretch, side = h.shot.side, shots = m.shots, clean = h.shot.ok, late = late, launch = m.launches })
	Brain.launched(m, s, h.shot.name, Match)
end

-- A player lets go of the hit button. launch and tick: which flight they saw, and how far along it was.
function Match.swing(m: Match, id: number, wish: any, launch: number?, tick: number?): any
	local s = Match.find(m, id)
	if not s or not m.launch or s.busy > 0 or s.hit then return nil end
	if launch and launch ~= m.launch.id then return nil end
	local side, order = Match.sideOf(m, s.pair), clampOrder(wish)
	local at = math.clamp(tick or m.tick, m.tick - m.grace, m.tick + 12)
	if at < 0 then at = 0 end
	if m.stage == "drop" then
		if Score.server(m.score) ~= id then return nil end
		local right = Score.fromRight(m.score)
		local contact, best, cost = at + 12, 0, math.huge
		if s.human and s.assisted then -- let go too early? The arm waits for the top of the bounce
			for t = at + 12, at + 200, 6 do
				local b, f = Match.replay(m.launch, t)
				if f.bounces == 1 and math.abs(b.vel.y) < cost then best, cost = t, math.abs(b.vel.y) end
				if f.bounces > 1 then break end
			end
			if best > 0 and best > contact then contact = best end
		end
		local ball, flight = Match.replay(m.launch, contact)
		local wrong = Referee.strikeServe(ball.pos, flight.bounces, s.pos, side, right, P.waist)
		if not wrong and Swing.distance(ball.pos, s.pos) > P.reach then wrong = "serveFar" end
		s.hit = { tick = contact, serve = true, wrong = wrong, shot = if wrong then nil else Match.serveShot(s, side, right, order, ball) }
		emit(m, "swing", { by = id, name = if order.touch then "serveSlice" else "serveFlat", time = (contact - m.tick) * STEP, pos = ball.pos, side = 1, launch = m.launch.id, tick = contact, shot = s.hit.shot })
		return s.hit
	end
	if m.stage ~= "live" or not m.ref or m.ref.hitter == side then return nil end
	if m.ref.serving and not m.drill and s.human and s.assisted and Score.receiver(m.score) ~= id then return nil end -- not your serve to return: help, not a lost point
	local ball, flight, ref, over = Match.replay(m.launch, at)
	if over then return nil end
	local plan = Swing.plan(ball, s.pos, side, flight, ref.serving, s.feel.reach, s.feel.window * (if s.human and s.assisted then 1.25 else 1))
	if not plan then
		s.busy = 0.45
		emit(m, "whiff", { by = id })
		return nil
	end
	local h: any = { tick = at + math.max(1, math.round(plan.time / STEP)), serve = false, glass = plan.back or plan.sideWall, shot = Match.shot(s, side, order, plan, ref.serving) }
	s.hit = h
	emit(m, "swing", { by = id, name = h.shot.name, time = (h.tick - m.tick) * STEP, pos = h.shot.pos, side = h.shot.side, launch = m.launch.id, tick = h.tick, shot = h.shot })
	if h.tick <= m.tick then -- the message came late: go back to the contact, then catch up
		if m.verdict and m.verdict.tick <= h.tick then return nil end
		m.verdict = nil
		local late = m.tick - h.tick
		local _, f2, r2 = Match.replay(m.launch, h.tick)
		m.ref, m.flight = r2, f2
		s.hit = nil
		connect(m, s, h, late)
		for _ = 1, late do if m.ball and m.stage == "live" then Match.tickBall(m) end end
	end
	return h
end

-- A ball from the feeding machine (training). side: the side it comes from. serve: treat it as a serve.
function Match.feed(m: Match, pos: vector, vel: vector, spin: vector, side: number, serve: boolean, right: boolean)
	m.ref = if serve then Referee.serve(side, right, m.outside) else Referee.rally(side, m.outside)
	m.stage, m.verdict, m.shots, m.hitter, m.wait = "live", nil, 0, nil, 0
	Match.fly(m, 0, if serve then "serveFlat" else "feed", pos, vel, spin, 0)
	Brain.launched(m, nil, "feed", Match)
end

function Match.tickBall(m: Match)
	m.last = m.ball.pos
	local wasIn = math.abs(m.last.x) < C.halfWidth and math.abs(m.last.z) < C.halfLength
	local hits: { BallSim.Contact } = {}
	BallSim.step(m.ball, STEP, hits)
	m.tick += 1
	m.flight.since += STEP
	for _, c in hits do
		Swing.note(m.flight, c)
		emit(m, "touch", { surface = c.surface, name = c.name, pos = c.pos, normal = c.normal, speed = c.speed })
		if m.stage == "live" and m.ref then rule(m, Referee.ball(m.ref, c)) end
		if not m.ball then return end
	end
	local p = m.ball.pos
	if m.stage == "live" and wasIn and (math.abs(p.x) > C.halfWidth or math.abs(p.z) > C.halfLength) then
		if m.ref.bounces > 0 then emit(m, "leaves", { pos = p }) end
		rule(m, Referee.left(m.ref))
	end
	if m.stage == "live" and m.strict and not m.verdict then
		for _, s in m.seats do
			local side = Match.sideOf(m, s.pair)
			local own = s.id == m.hitter and m.tick < 70
			local helped = s.human and s.assisted -- in assisted mode a ball may pass through you; advanced mode keeps the rule
			if not own and not helped and not s.hit and p.y < 1.75 and Swing.distance(p, s.pos) < 0.16 + Config.Ball.radius then
				rule(m, Referee.body(m.ref, side))
				break
			end
		end
	end
	if m.stage == "drop" and m.flight.bounces > 1 then
		m.stage, m.ball, m.launch = "ready", nil, nil
		for _, s in m.seats do s.hit = nil end
		emit(m, "again", { reason = "serveTwice" })
		return
	end
	for _, s in m.seats do
		if s.hit and m.tick >= s.hit.tick then
			local h = s.hit
			s.hit = nil
			if (m.stage == "live" and not m.verdict) or m.stage == "drop" then connect(m, s, h, 0) end
			return
		end
	end
	if m.verdict and m.tick >= m.verdict.tick + m.grace then finish(m) end
end

local function next(m: Match)
	if m.drill then
		m.stage, m.ball, m.launch = "idle", nil, nil
		emit(m, "idle")
		return
	end
	if Score.deciding(m.score) and m.score.right == nil then
		m.stage, m.wait, m.ball, m.launch = "choose", 6, nil, nil
		local pair = if Score.server(m.score) <= 2 then 2 else 1
		local human = false
		for _, s in m.seats do if s.pair == pair and s.human then human = true end end
		if human then emit(m, "choose", { pair = pair }); return end
		m.wait = 0.01
		return
	end
	Match.place(m)
end

-- dt: real seconds
function Match.step(m: Match, dt: number)
	if m.stage == "over" or m.stage == "idle" then return end
	if m.wait > 0 then
		m.wait -= dt
		if m.wait <= 0 then
			if m.stage == "choose" then
				Score.choose(m.score, Match.random(m) < 0.5)
				Match.place(m)
			else next(m) end
			return
		end
	end
	for _, s in m.seats do
		if s.busy > 0 then s.busy -= dt end
		if not s.human then Brain.think(m, s, dt, Match) end
	end
	if m.strict and m.stage == "live" and not m.verdict then
		for _, s in m.seats do
			if s.human and math.abs(s.pos.z) < 0.3 and not Walk.isOut(s.pos) then rule(m, Referee.netTouch(m.ref, Match.sideOf(m, s.pair))); break end
		end
	end
	m.acc = math.min(m.acc + dt * m.pace, 0.12)
	while m.acc >= STEP do
		m.acc -= STEP
		if m.ball then Match.tickBall(m) end
	end
end

-- Seconds until the ball is met, for the timing ring: nil when this player should not hit
function Match.seen(m: Match): vector?
	if not m.ball then return nil end
	return m.last + (m.ball.pos - m.last) * (m.acc / STEP)
end

function Match.drain(m: Match): { any }
	local e = m.events
	m.events = {}
	return e
end

return Match
