--!strict
-- One court on the server: who sits where, what they are allowed to do, and what everybody is told. It has no Roblox calls,
-- so the tests can run it with made-up players, delays and cheats. Nothing a client sends is trusted: a client may only say
-- "I moved here" and "I let go of the button now". The server decides positions, the ball, the rules and the score.
local Cinema = require("./Cinema")
local Match = require("./Match")
local Brain = require("./Brain")
local Config = require("./Config")
local Score = require("./Score")
local Walk = require("./Walk")
local Racket = require("./Racket")
local BallSim = require("./BallSim")

export type Room = any
local Room = {}
Room.GRACE = 0.25 -- seconds a late swing may reach back
Room.AGAIN = 15 -- on open courts the next match starts by itself
Room.SERVE_TIME = 20 -- the rules allow 20 seconds between points; after that a bot serves for you
local NAMES = { "Nia", "Tomás", "Aiko", "Leo", "Marta", "Sami", "Vera", "Hugo", "Inês", "Karim", "Lena", "Rui" }
local PRIVATE = { touch = true, leaves = true, idle = true, start = true } -- clients work these out themselves

local function dice(r: Room, n: number): number
	r.dice = (r.dice * 48271) % 2147483647
	return r.dice % n + 1
end

local function botSeat(r: Room, id: number): any
	local base = Racket.standard
	local colours = { "sea", "lime", "coral", "night", "grape", "snow" }
	local racket: any = table.clone(base)
	racket.shape = ({ "round", "teardrop", "diamond" })[dice(r, 3)]
	racket.colour, racket.second = colours[dice(r, 6)], colours[dice(r, 6)]
	racket.pattern = ({ "stripe", "split", "rings", "wave" })[dice(r, 4)]
	local level = if id <= 2 and r.kind ~= "quick" then math.min(4, r.level + (if r.level < 3 then 1 else 0)) else r.level
	return Match.seat(id, { level = level, style = Brain.styleOrder[dice(r, 4)], name = NAMES[(r.dice // 7 + id * 3) % #NAMES + 1], look = { face = (r.looks + id * 3) % 8 + 1, racket = racket } })
end

local function begin(r: Room)
	r.auto, r.told = nil, false
	r.looks = r.dice // 64 % 8 -- four different people
	local seats = {}
	for id = 1, 4 do seats[id] = botSeat(r, id) end
	r.m = Match.new({
		seats = seats, format = r.format, deuce = r.deuce, strict = true, replays = true, seed = dice(r, 2000000) + 1, first = dice(r, 2), grace = Room.GRACE,
		pace = if r.assisted then Config.Sim.assistedPace else 1,
	})
	r.places, r.idle, r.over = 0, 0, 0
	for _, u in r.members do Room.sit(r, u) end
	Match.start(r.m)
	r.m.stage, r.m.wait = "dead", Cinema.INTRO -- the walk-in; then everybody takes their place
end

-- options: id, kind ("quick", "friends", "solo", "cup"), assisted, format, deuce, venue, level, seed, owner
function Room.new(o: any): Room
	local r: Room = {
		id = o.id, kind = o.kind, assisted = o.assisted ~= false, format = o.format or "tiebreak", deuce = o.deuce or "star", venue = o.venue or "sunset", level = o.level or 2,
		owner = o.owner, dice = o.seed or 4242, paused = false, stopped = 0, members = {}, out = {}, places = 0, idle = 0, over = 0, m = nil, round = o.round, now = 0,
	}
	begin(r)
	return r
end

function Room.count(r: Room): number
	local n = 0
	for _ in r.members do n += 1 end
	return n
end

local function tell(r: Room, e: any) table.insert(r.out, e) end

function Room.describe(s: any): any
	return { id = s.id, human = s.human, user = s.user, name = s.name, hand = s.hand, level = s.level, look = s.look, assisted = s.assisted, feel = s.feel, x = s.pos.x, z = s.pos.z }
end

-- Puts a member on their seat. Called between points, so nobody appears in the middle of a rally.
function Room.sit(r: Room, u: any)
	local old = Match.find(r.m, u.seat)
	if not old then return end
	local s = Match.seat(u.seat, { human = true, hand = u.hand, assisted = u.assisted, name = u.name, feel = Racket.feel(u.racket), look = { face = 1, racket = u.racket } })
	s.user, s.pos = u.id, old.pos
	for i, x in r.m.seats do if x == old then r.m.seats[i] = s end end
	u.sat, u.budget, u.perfect, u.wonWith = true, 1, 0, {}
	tell(r, { kind = "seat", seat = Room.describe(s) })
end

-- who: { id, name, hand, assisted, racket, side } -> the seat number, or nil when the court is full
function Room.join(r: Room, who: any): number?
	if r.members[who.id] then return r.members[who.id].seat end
	local taken = {}
	for _, u in r.members do taken[u.seat] = true end
	local best = nil
	for _, id in (if who.side == 2 then { 2, 1, 4, 3 } else { 1, 2, 3, 4 }) do
		if not taken[id] and not best then best = id end
	end
	if not best then return nil end
	-- in quick matches the second player joins the other side, so both teams get people
	if r.kind == "quick" and Room.count(r) == 1 then
		local other = if taken[1] or taken[2] then { 3, 4 } else { 1, 2 }
		best = if who.side == 2 then other[2] else other[1]
	end
	local u = { id = who.id, name = who.name, hand = who.hand or 1, assisted = who.assisted ~= false, racket = who.racket, seat = best, sat = false, budget = 1, stamp = 0, spent = 0, perfect = 0, wonWith = {} }
	r.members[who.id] = u
	if r.m.stage ~= "live" and r.m.stage ~= "drop" then Room.sit(r, u) end
	return best
end

function Room.leave(r: Room, user: number)
	local u = r.members[user]
	if not u then return end
	r.members[user] = nil
	local s = Match.find(r.m, u.seat)
	if s and s.user == user then -- a bot carries on from the same spot, with the same score
		s.human, s.user, s.brain, s.run, s.assisted = false, nil, {}, 0, true
		s.level, s.style, s.feel = r.level, "patient", { power = 1, error = 1, spin = 1, window = 1, reach = 1 }
		tell(r, { kind = "left", name = u.name })
		tell(r, { kind = "seat", seat = Room.describe(s) })
	end
end

local function finite(x: any): boolean return type(x) == "number" and x == x and math.abs(x) < 100 end

-- "I am here now." The step may not be longer than a player can run, and walls and the net stop it.
function Room.move(r: Room, user: number, x: any, z: any, place: any)
	local u = r.members[user]
	if not u or not u.sat or place ~= r.places or not finite(x) or not finite(z) then return end
	local s, m = Match.find(r.m, u.seat), r.m
	if not s or not s.human then return end
	if m.stage == "ready" or m.stage == "drop" then
		if Score.server(m.score) == s.id then return end -- the server stands still
	end
	local dx, dz = x - s.pos.x, z - s.pos.z
	local far = math.sqrt(dx * dx + dz * dz)
	if far < 1e-4 then return end
	local may = math.min(far, u.budget)
	u.budget -= may
	if may < far - 0.02 then u.spent += 1 end
	local side = Match.sideOf(m, s.pair)
	-- in short pieces, so that nobody runs through a wall in one long step
	local n = math.max(1, math.ceil(may / 0.12))
	for _ = 1, n do s.pos = Walk.step(s.pos, dx / far * may / n, dz / far * may / n, side, 0.2) end
end

-- One wish from a client. Returns true when it was understood.
function Room.act(r: Room, user: number, w: any): boolean
	local u = r.members[user]
	if not u or not u.sat or type(w) ~= "table" then return false end
	local m = r.m
	if w.k == "skip" then -- a film scene: only somebody without company may shorten the pause
		if m.stage == "dead" and m.wait > 0.4 and Room.count(r) == 1 then m.wait = 0.4 end
		return true
	elseif w.k == "press" then
		r.idle = 0
		if not Match.press(m, u.seat) then tell(r, { kind = "deny", to = user, launches = m.launches }) end
		return true
	elseif w.k == "swing" and type(w.order) == "table" and type(w.launch) == "number" and type(w.tick) == "number" and w.tick == w.tick then
		if w.x ~= nil then Room.move(r, user, w.x, w.z, w.place) end
		local before = #m.events
		local h = Match.swing(m, u.seat, w.order, w.launch, math.floor(w.tick))
		if not h and #m.events == before then tell(r, { kind = "deny", to = user, launches = m.launches }) end
		return true
	elseif w.k == "choose" then
		Match.choose(m, u.seat, w.right == true)
		return true
	elseif w.k == "again" and m.stage == "over" then
		u.again = true
		return true
	end
	return false
end

local function notes(r: Room, e: any)
	for _, u in r.members do
		if e.kind == "hit" and e.by == u.seat and u.sat and math.abs(e.timing) < 0.3 then u.perfect += 1 end
		if e.kind == "point" and e.winner and e.by == u.seat and e.name then u.wonWith[e.name] = true end
	end
end

function Room.time(r: Room): number -- when the ball in the air was hit, on the server's clock
	local m = r.m
	return r.now - (m.tick * BallSim.STEP + m.acc) / m.pace
end

-- Runs the court for dt seconds. now: the server's clock. Returns the news for everybody on it.
function Room.step(r: Room, dt: number, now: number): { any }
	local m = r.m
	r.now = now
	if r.paused then
		local waiting = r.out
		r.out = {}
		return waiting
	end
	for _, u in r.members do
		local s = Match.find(m, u.seat)
		if s then u.budget = math.min(0.9, u.budget + dt * Config.Player.speed * s.feel.reach * 1.2) end
	end
	-- somebody who does not serve for 20 seconds gets help from a bot, so three others need not wait
	if m.stage == "ready" then
		local s = Match.find(m, Score.server(m.score))
		r.idle += dt
		if s and s.human and r.idle > Room.SERVE_TIME then s.human, r.auto, r.idle = false, s, 0 end
	else r.idle = 0 end
	Match.step(m, dt)
	for _, e in Match.drain(m) do
		notes(r, e)
		if e.shot then
			local x = e.shot
			e.shot = { name = x.name, pos = x.pos, vel = x.vel, spin = x.spin, timing = x.timing, stretch = x.stretch, side = x.side }
		end
		if e.kind == "launch" then
			e.time = r.now - (m.tick * BallSim.STEP + m.acc) / m.pace
			if r.auto and e.name ~= "drop" then
				if r.auto.user then r.auto.human = true end
				r.auto = nil
			end
		elseif e.kind == "place" then
			r.places += 1
			for _, u in r.members do if not u.sat then Room.sit(r, u) end end
			e.n, e.score, e.at, e.launches = r.places, Score.copy(m.score), {}, m.launches
			for i, s in m.seats do e.at[i] = { s.pos.x, s.pos.z } end
		elseif e.kind == "again" then e.launches = m.launches
		elseif e.kind == "point" or e.kind == "ends" or e.kind == "choose" or e.kind == "match" then e.score = Score.copy(m.score) end
		if not PRIVATE[e.kind] then tell(r, e) end
	end
	if m.stage == "over" then
		r.over += dt
		local all, n = true, 0
		for _, u in r.members do n += 1; if not u.again then all = false end end
		local open = r.kind == "quick" or r.kind == "friends"
		if n > 0 and r.kind ~= "cup" and ((all and r.over > 1) or (open and r.over > Room.AGAIN)) then
			for _, u in r.members do u.again = nil end
			begin(r)
			tell(r, { kind = "state", state = Room.state(r) })
			local out = {}
			for _, e in r.out do if e.kind == "state" then table.insert(out, e) end end
			r.out = {}
			return out
		end
	end
	local out = r.out
	r.out = {}
	return out
end

-- Only somebody who plays alone with bots may stop the clock.
function Room.pause(r: Room, on: boolean)
	if (r.kind ~= "solo" and r.kind ~= "cup") or r.paused == on then return end
	r.paused = on
	if on then r.stopped = r.now; tell(r, { kind = "pause" }) else tell(r, { kind = "resume", gap = r.now - r.stopped }) end
end

-- Twenty times a second: where everybody stands, and who is going for the ball in each pair. It may get lost on the way without harm.
function Room.near(r: Room): { number }
	local list, goes = { r.places }, { 0, 0 }
	for _, s in r.m.seats do table.insert(list, math.round(s.pos.x * 100) / 100); table.insert(list, math.round(s.pos.z * 100) / 100); if s.brain.plan and not s.human then goes[s.pair] = s.id end end
	table.insert(list, goes[1])
	table.insert(list, goes[2])
	return list
end

-- Everything a newcomer needs
function Room.state(r: Room): any
	local m, seats = r.m, {}
	for i, s in m.seats do seats[i] = Room.describe(s) end
	local l = m.launch
	return {
		id = r.id, kind = r.kind, venue = r.venue, format = r.format, deuce = r.deuce, pace = m.pace, level = r.level, round = r.round, seats = seats, score = Score.copy(m.score), stage = m.stage, opening = if m.points == 0 and m.stage == "dead" and m.attempt == 1 and m.launches == 0 then m.wait else 0, attempt = m.attempt, n = r.places, paused = r.paused == true,
		launches = m.launches, launch = if l and m.ball then { id = l.id, by = l.by, name = l.name, pos = l.pos, vel = l.vel, spin = l.spin, ref = l.ref, time = Room.time(r) } else nil,
	}
end

-- What a member did in the match that just ended, for their progress
function Room.result(r: Room, user: number): (any, any)
	local u, m = r.members[user], r.m
	if not u or not u.sat or m.stage ~= "over" then return nil, nil end
	local s = Match.find(m, u.seat)
	return s.stats, { won = m.score.winner == s.pair, points = m.points, longest = m.longest, perfect = u.perfect, wonWith = u.wonWith, level = r.level }
end

return Room
