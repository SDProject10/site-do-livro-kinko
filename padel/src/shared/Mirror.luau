--!strict
-- What a player's device keeps of a match that runs on the server. It has the same fields as Match, so drawing, camera and the
-- standing ring work the same online and offline. The ball follows the server's clock; your own hits are shown at once with the
-- same sums the server uses, and are corrected smoothly if the server saw it differently.
local Match = require("./Match")
local Cinema = require("./Cinema")
local BallSim = require("./BallSim")
local Referee = require("./Referee")
local Swing = require("./Swing")
local Score = require("./Score")
local STEP = BallSim.STEP

export type Mirror = any
local Mirror = {}

local function emit(m: Mirror, e: any) table.insert(m.events, e) end

local function seat(d: any): any
	local s = Match.seat(d.id, { human = d.human, hand = d.hand, assisted = d.assisted, name = d.name, feel = d.feel, look = d.look, level = d.level })
	s.user, s.pos = d.user, vector.create(d.x, 0, d.z)
	s.goal = s.pos
	return s
end

-- state: from Room.state. me: the user id of this player (or 0 for someone who only watches)
function Mirror.new(state: any, me: number, now: number?): Mirror
	local seats = {}
	for i, d in state.seats do seats[i] = seat(d) end
	local m: Mirror = Match.new({ seats = seats, format = state.format, deuce = state.deuce, pace = state.pace, strict = false })
	m.mirror, m.user, m.info, m.n = true, me, state, state.n
	m.score, m.stage, m.attempt, m.launches = state.score, state.stage, state.attempt, state.launches
	m.slide, m.shown, m.started, m.before = vector.zero, -1, 0, nil
	m.next = nil -- a contact that is on its way: { tick, launch, shot, by }
	m.paused = state.paused == true
	m.guess = false -- the ball in the air is this device's own idea, not confirmed yet
	m.me = 0
	for _, s in seats do if s.user == me then m.me = s.id end end
	if state.launch then Mirror.fly(m, state.launch, state.launch.time, false); m.shown = m.launches; if now then Mirror.skip(m, math.floor(math.clamp(now - state.launch.time, 0, 6) * m.pace / STEP), nil) end end
	return m
end

-- Referee's notes for a new flight: who hit last, is it a serve
local function notes(m: Mirror, by: number, name: string, pos: vector): any
	local s = Match.find(m, by)
	if name == "drop" or not s then return nil end
	local side = Match.sideOf(m, s.pair)
	if name == "serveFlat" or name == "serveSlice" then return Referee.serve(side, Score.fromRight(m.score), m.outside) end
	return Referee.rally(side, m.outside) -- the server judged the hit already
end

function Mirror.fly(m: Mirror, l: any, time: number, guess: boolean)
	local was = Mirror.seen(m)
	m.ref = l.ref and Referee.copy(l.ref) or notes(m, l.by, l.name, l.pos)
	m.launches = l.id - 1
	Match.fly(m, l.by, l.name, l.pos, l.vel, l.spin, 0)
	table.remove(m.events) -- Match announces it; the mirror does that itself, once
	m.acc, m.started, m.guess, m.next, m.hitter = 0, time, guess, nil, l.by
	m.stage = if l.name == "drop" then "drop" else "live"
	m.slide = if was and vector.magnitude(was - l.pos) < 1.5 then was - l.pos else vector.zero
end

-- puts the ball `at` ticks after its launch; the eye sees it glide there
function Mirror.skip(m: Mirror, at: number, was: vector?)
	local b, f, r = Match.replay(m.launch, math.max(0, at))
	m.ball, m.last, m.flight, m.tick, m.acc = b, b.pos, f, math.max(0, at), 0
	if r then m.ref = r end
	local gap = if was then was - b.pos else vector.zero
	m.slide = if vector.magnitude(gap) < 6 then gap else vector.zero
end

local function announce(m: Mirror, l: any, hit: any?)
	if m.shown >= l.id then return end
	m.shown = l.id
	emit(m, { kind = "launch", id = l.id, by = l.by, name = l.name, pos = l.pos, vel = l.vel, spin = l.spin })
	if hit then emit(m, hit) end
end

local function hitOf(by: number, shot: any): any
	return { kind = "hit", by = by, name = shot.name, pos = shot.pos, speed = vector.magnitude(shot.vel), timing = shot.timing, stretch = shot.stretch, side = shot.side }
end

-- the player's own actions, shown before the server answers. Returns what to send.
function Mirror.press(m: Mirror, now: number): any?
	local s = Match.find(m, m.me)
	if not s or not Match.press(m, m.me) then return nil end
	table.remove(m.events)
	m.started, m.guess, m.acc, m.before = now, true, 0, nil
	announce(m, m.launch)
	return { k = "press" }
end

function Mirror.swing(m: Mirror, order: any): any?
	local s = Match.find(m, m.me)
	if not s or not m.launch then return nil end
	local tick, before = m.tick, #m.events
	local h = Match.swing(m, m.me, order)
	if not h and #m.events == before then return nil end -- nothing to hit: the server need not know
	if h then m.next = { tick = h.tick, launch = m.launch.id, shot = h.shot, by = m.me, mine = true } end
	return { k = "swing", order = order, launch = m.launch.id, tick = tick, x = s.pos.x, z = s.pos.z, place = m.n }
end

local function clear(m: Mirror)
	m.ball, m.launch, m.next, m.guess, m.slide = nil, nil, nil, false, vector.zero
	for _, s in m.seats do s.hit = nil end
end

local take: { [string]: (Mirror, any, number) -> () } = {
	launch = function(m, e, _)
		if m.launch and m.launch.id == e.id and m.guess and m.launch.by == e.by and m.launch.name == e.name then -- as we thought
			m.guess, m.started = false, e.time
			m.before = nil
			if vector.magnitude(m.launch.pos - e.pos) + vector.magnitude(m.launch.vel - e.vel) > 1e-4 then
				local was, at = Mirror.seen(m), m.tick
				local ref = m.launch.ref
				Mirror.fly(m, { id = e.id, by = e.by, name = e.name, pos = e.pos, vel = e.vel, spin = e.spin, ref = ref }, e.time, false)
				Mirror.skip(m, at, was)
				m.fixed = (m.fixed or 0) + 1
			end
		elseif not m.launch or e.id >= m.launch.id then
			Mirror.fly(m, e, e.time, false)
			announce(m, m.launch, nil)
		end
	end,
	hit = function(m, e, _)
		if e.launch and m.hits ~= e.launch then m.hits = e.launch; emit(m, e) end
	end,
	swing = function(m, e, _)
		if e.by == m.me then return end
		local s = Match.find(m, e.by)
		if s then s.hit = { tick = e.tick } end
		if e.shot and m.launch and m.launch.id == e.launch then m.next = { tick = e.tick, launch = e.launch, shot = e.shot, by = e.by } end
		emit(m, e)
	end,
	whiff = function(m, e, _) if e.by ~= m.me then emit(m, e) end end,
	deny = function(m, e, now)
		if e.to ~= m.user then return end
		local s = Match.find(m, m.me)
		if s then s.hit = nil end
		if m.next and m.next.mine then m.next = nil end
		if m.guess and m.before then -- take our own hit back: the ball goes on as the server has it
			local b = m.before
			m.before, m.shown, m.hits = nil, b.launch.id, b.launch.id
			local was = Mirror.seen(m)
			Mirror.fly(m, b.launch, b.time, false)
			Mirror.skip(m, math.floor(math.min(6, now - b.time) * m.pace / STEP), was)
		elseif m.guess and m.launch and m.launch.name == "drop" then clear(m); m.stage = "ready"; m.launches = e.launches; m.shown = e.launches end
	end,
	place = function(m, e, _)
		clear(m)
		m.launches, m.shown, m.hits = e.launches, e.launches, e.launches
		m.ref, m.stage, m.score, m.attempt, m.n = nil, "ready", e.score, e.attempt, e.n
		for i, at in e.at do
			local s = m.seats[i]
			s.pos = vector.create(at[1], 0, at[2])
			s.goal, s.busy = s.pos, 0
		end
		emit(m, e)
	end,
	seat = function(m, e, _)
		for i, s in m.seats do if s.id == e.seat.id then m.seats[i] = seat(e.seat) end end
		m.me = 0
		for _, s in m.seats do if s.user == m.user then m.me = s.id end end
		emit(m, e)
	end,
	again = function(m, e, _) clear(m); m.stage, m.launches, m.shown, m.hits = "ready", e.launches, e.launches, e.launches; emit(m, e) end,
	point = function(m, e, _) m.wait = if e.replay then Cinema.HOLD + Cinema.REPLAY + 0.4 else 2.3; m.stage, m.score, m.points = "dead", e.score, m.points + 1; m.longest = math.max(m.longest, e.shots); emit(m, e) end,
	fault = function(m, e, _) m.stage = "dead"; emit(m, e) end,
	let = function(m, e, _) m.stage = "dead"; emit(m, e) end,
	choose = function(m, e, _) clear(m); m.stage, m.score = "choose", e.score; emit(m, e) end,
	pause = function(m, e, _) m.paused = true; emit(m, e) end,
	resume = function(m, e, _) m.paused = false; m.started += e.gap; if m.before then m.before.time += e.gap end; emit(m, e) end,
	match = function(m, e, _) m.stage, m.score = "over", e.score; emit(m, e) end,
	ends = function(m, e, _) emit(m, e) end, -- the new sides come with the next "place"
}

function Mirror.receive(m: Mirror, news: { any }, now: number)
	for _, e in news do
		local f = take[e.kind]
		if f then f(m, e, now) else emit(m, e) end
	end
end

-- the unreliable list from Room.near
function Mirror.near(m: Mirror, list: { number })
	if list[1] ~= m.n then return end
	for i, s in m.seats do
		s.brain.plan = if list[10] == s.id or list[11] == s.id then { far = true } else nil
		if s.id == m.me and list[i * 2 + 1] then -- the server's view of us lags a little; only a big gap means it stopped us
			local gap = vector.create(list[i * 2], 0, list[i * 2 + 1]) - s.pos
			if vector.magnitude(gap) > 1.6 then s.pos += gap * 0.25 end
		end
		if s.id ~= m.me and list[i * 2 + 1] then s.goal = vector.create(list[i * 2], 0, list[i * 2 + 1]) end
	end
end

-- dt: real seconds. now: the server's clock as this device knows it
function Mirror.step(m: Mirror, dt: number, now: number)
	if m.paused then return end
	for _, s in m.seats do
		if s.busy > 0 then s.busy -= dt end
		if s.id ~= m.me and s.goal then
			local gap = s.goal - s.pos
			if vector.magnitude(gap) > 3 then s.pos = s.goal else s.pos += gap * (1 - math.exp(-dt * 14)) end
		end
	end
	if m.wait > 0 then m.wait -= dt end
	m.slide *= math.exp(-dt * 9)
	if not m.ball then return end
	local usual = dt * m.pace / STEP
	local late = (now - m.started) * m.pace / STEP - (m.tick + m.acc / STEP) - usual
	local go = usual + math.clamp(late * math.min(1, dt * 10), -usual * 0.4, usual * 0.5)
	if math.abs(late) > 170 then go = math.max(0, usual + late) end -- a long hiccup: jump
	m.acc += go * STEP
	local n = 0
	while m.acc >= STEP and m.ball do
		m.acc -= STEP
		n += 1
		if n > 1500 then m.acc = 0; break end
		local hits: { BallSim.Contact } = {}
		m.last = m.ball.pos
		BallSim.step(m.ball, STEP, hits)
		m.tick += 1
		m.flight.since += STEP
		for _, c in hits do
			Swing.note(m.flight, c)
			if m.ref then Referee.ball(m.ref, c) end
			emit(m, { kind = "touch", surface = c.surface, name = c.name, pos = c.pos, normal = c.normal, speed = c.speed })
		end
		local x = m.next
		if x and x.launch == m.launch.id and m.tick >= x.tick then
			m.next = nil
			if x.shot and (m.stage == "live" or m.stage == "drop") then
				m.before = { launch = m.launch, time = m.started }
				local id = m.launch.id + 1
				local early = m.tick * STEP / m.pace
				Mirror.fly(m, { id = id, by = x.by, name = x.shot.name, pos = x.shot.pos, vel = x.shot.vel, spin = x.shot.spin }, m.started + early, true)
				m.hits = id
				announce(m, m.launch, hitOf(x.by, x.shot))
			end
		end
	end
end

function Mirror.seen(m: Mirror): vector?
	if not m.ball then return nil end
	return m.last + (m.ball.pos - m.last) * math.min(1, m.acc / STEP) + m.slide
end

return Mirror
