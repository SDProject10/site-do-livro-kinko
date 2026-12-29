--!strict
-- A pretend internet: one server court and players with delay, jitter and lost packets.
local T = require("./kit")
local Room, Mirror, Match, Racket, Brain, Score, Config = require("../src/shared/Room"), require("../src/shared/Mirror"), require("../src/shared/Match"), require("../src/shared/Racket"), require("../src/shared/Brain"), require("../src/shared/Score"), require("../src/shared/Config")
local STEP = Config.Sim.step
local seed = 99
local function rnd(): number seed = (seed * 48271) % 2147483647; return seed / 2147483647 end

local function wire(delay: number, jitter: number, loss: number): any
	local q, last = {}, 0
	return {
		send = function(now: number, what: any, reliable: boolean)
			if not reliable and rnd() < loss then return end
			local at = now + delay + rnd() * jitter
			if reliable then at = math.max(at, last + 1e-6); last = at end
			table.insert(q, { at = at, what = what })
		end,
		take = function(now: number): { any }
			local out, rest = {}, {}
			table.sort(q, function(a: any, b: any) return a.at < b.at end)
			for _, p in q do table.insert(if p.at <= now then out else rest, p) end
			q = rest
			local list = {}
			for _, p in out do table.insert(list, p.what) end
			return list
		end,
	}
end

-- a robot at the controls of a device: it only sees the mirror
local function robot(m: any, now: number, dt: number, mem: any): { any }
	local send, me = {}, Match.find(m, m.me)
	if not me then return send end
	local side = Match.sideOf(m, me.pair)
	if m.stage == "ready" and Score.server(m.score) == me.id then
		mem.wait = (mem.wait or 0) + dt
		if mem.wait > 0.8 then mem.wait = 0; table.insert(send, Mirror.press(m, now)) end
	elseif m.stage == "drop" and Score.server(m.score) == me.id and not me.hit and m.flight.bounces == 1 and m.ball.vel.y < 1.1 then
		local w = Mirror.swing(m, { charge = 0.5, aimX = 0.2, aimZ = 0.5, lob = false, touch = false })
		if w then table.insert(send, w) end
	elseif m.stage == "choose" then table.insert(send, { k = "choose", right = true })
	elseif m.stage == "live" and m.ref and m.ref.hitter ~= side and not me.hit then
		if mem.launch ~= m.launch.id or now > (mem.at or 0) + 0.1 then if mem.launch ~= m.launch.id then mem.off = (rnd() - 0.5) * 0.34; if rnd() < 0.12 then mem.off = 9 end end -- people are early, late, or miss it
			mem.launch, mem.at, mem.plan = m.launch.id, now, Brain.option(m, me, side, m.ref.serving) end
		local o = mem.plan
		if o then
			local gap = o.spot - me.pos
			local d = vector.magnitude(gap)
			local go = math.min(d, Config.Player.speed * dt)
			if d > 0.02 then me.pos += gap * (go / d) end
			if mem.off < 1 and o.tick - m.tick <= (Config.Player.swingLead + mem.off) / STEP then
				local w = Mirror.swing(m, { charge = 0.4 + rnd() * 0.6, aimX = rnd() * 1.6 - 0.8, aimZ = 0.7, lob = rnd() < 0.15, touch = false })
				if w then table.insert(send, w) end
				mem.plan = nil
			end
		end
	end
	return send
end

local function play(delay: number, jitter: number, loss: number, people: number, seconds: number): any
	local r = Room.new({ id = "a", kind = "quick", level = 2, seed = 500 + people, format = "short" })
	local ps = {}
	for i = 1, people do
		Room.join(r, { id = i, name = "p" .. i, racket = Racket.standard, side = 1 + i % 2 })
		table.insert(ps, { id = i, up = wire(delay, jitter, loss), down = wire(delay, jitter, loss), mem = {}, m = nil, slack = 0 })
	end
	local log = { hits = 0, wrong = 0, worst = 0, sum = 0, n = 0, denies = 0, whiffs = 0, points = 0, swings = 0, jump = 0, launches = 0, fixed = 0, scores = true }
	local first = Room.state(r)
	for _, p in ps do p.down.send(0, { state = first }, true) end
	local now, dt, tick = 0, 1 / 60, 0
	while now < seconds and r.m.stage ~= "over" do
		now += dt; tick += 1
		for _, p in ps do
			for _, w in p.up.take(now) do if w.move then Room.move(r, p.id, w.move[1], w.move[2], w.move[3]) else Room.act(r, p.id, w) end end
		end
		local news = Room.step(r, dt, now)
		for _, e in news do
			if e.kind == "deny" then log.denies += 1 elseif e.kind == "whiff" then log.whiffs += 1 elseif e.kind == "point" then log.points += 1 elseif e.kind == "launch" then log.launches += 1
			elseif e.kind == "hit" and e.by == ps[1].m.me then log.hits += 1 end
		end
		for _, p in ps do
			if #news > 0 then p.down.send(now, { news = news }, true) end
			if tick % 3 == 0 then p.down.send(now, { near = Room.near(r) }, false) end
			for _, w in p.down.take(now) do
				if w.state then p.m = Mirror.new(w.state, p.id, now) elseif w.near then if p.m then Mirror.near(p.m, w.near) end elseif p.m then Mirror.receive(p.m, w.news, now) end
			end
			local m = p.m
			if m then
				local was = Mirror.seen(m)
				local id = m.launch and m.launch.id
				Mirror.step(m, dt, now)
				for _, e in Match.drain(m) do end
				for _, w in robot(m, now, dt, p.mem) do if w.k == "swing" then log.swings += 1 end; p.up.send(now, w, true) end
				local me = Match.find(m, m.me)
				if me and tick % 3 == 0 then p.up.send(now, { move = { me.pos.x, me.pos.z, m.n } }, false) end
				local at = Mirror.seen(m)
				if was and at and id == (m.launch and m.launch.id) then log.jump = math.max(log.jump, vector.magnitude(at - was) / dt) end
				if m.ball and r.m.ball and m.launch and r.m.launch and m.launch.id == r.m.launch.id and r.m.tick * STEP > 0.5 and r.m.stage == "live" then
					local e = vector.magnitude(at - Match.seen(r.m))
					log.sum += e; log.n += 1; log.worst = math.max(log.worst, e)
				end
			end
		end
	end
	for _, p in ps do log.fixed += p.m.fixed or 0 end
	log.over, log.room, log.ps, log.time = r.m.stage == "over", r, ps, now
	return log
end

return function()
	for _, c in { { 0.03, 0.01, 0, "a good line (30 ms each way)" }, { 0.08, 0.03, 0.05, "an average line (80 ms, jitter, 5% lost)" }, { 0.15, 0.06, 0.15, "a poor phone line (150 ms, jitter, 15% lost)" } } do
		local l = play(c[1], c[2], c[3], 2, 420)
		local note = string.format("%d points, %d of %d swings refused, %d whiffs, %d corrected, ball %.2f m from the server's on average, fastest %.0f m/s", l.points, l.denies, l.swings, l.whiffs, l.fixed, l.sum / math.max(1, l.n), l.jump)
		T.check("two players on " .. c[4] .. " play a match", l.points >= 12, note)
		T.check("  hits count: almost none refused", l.denies <= l.swings * (if c[1] > 0.1 then 0.15 else 0.06), l.denies)
		T.check("  after half a second both see the ball in the same place", l.sum / l.n < 0.12, string.format("%.3f m", l.sum / l.n))
		T.check("  the ball never jumps", l.jump < 75, string.format("%.0f m/s", l.jump))
	end
	do
		local l = play(0.05, 0.02, 0.02, 4, 420)
		T.check("four people, no bots", l.points >= 3, l.points .. " points " .. l.room.m.stage .. " " .. Score.server(l.room.m.score) .. " " .. l.ps[1].m.stage)
		local r = l.room
		local same = true
		for _, p in l.ps do local a, b = Score.call(p.m.score); local c, d = Score.call(r.m.score); if l.over and p.m.score.winner ~= r.m.score.winner and p.m.stage == "over" then same = false end end
		T.check("everybody has the same result", same)
	end

	-- cheating and nonsense
	local function fresh(): any
		local r = Room.new({ id = "c", kind = "solo", level = 1, seed = 77 })
		Room.join(r, { id = 1, name = "x", racket = Racket.standard, side = 1 })
		return r, Match.find(r.m, 1)
	end
	do
		local r, s = fresh()
		for _ = 1, 30 do Room.step(r, 1 / 30, r.now + 1 / 30) end
		r.m.score.server = r.m.score.server
		local from = s.pos
		Room.move(r, 1, 4, 1, r.places)
		T.check("a teleport is cut to one short step", vector.magnitude(s.pos - from) <= 0.95, string.format("%.2f m", vector.magnitude(s.pos - from)))
		local p = s.pos
		for _ = 1, 60 do Room.move(r, 1, p.x + 9, p.z, r.places) end
		T.check("many messages do not make anybody faster", vector.magnitude(s.pos - from) <= 1, string.format("%.2f m", vector.magnitude(s.pos - from)))
		local far = 0
		local start = s.pos
		for i = 1, 60 do Room.step(r, 1 / 60, r.now + 1 / 60); Room.move(r, 1, start.x, -9, r.places) end
		T.check("nobody can cross the net", s.pos.z * Match.sideOf(r.m, 1) >= 0.19, s.pos.z)
		for _, bad in { 0 / 0, math.huge, "a", {}, true } :: { any } do Room.move(r, 1, bad, bad, r.places); Room.act(r, 1, bad); Room.act(r, 1, { k = "swing", order = { charge = bad, aimX = bad }, launch = bad, tick = bad }) end
		Room.act(r, 1, { k = "swing", order = {}, launch = 1, tick = 0 / 0 })
		T.check("nonsense from a client changes nothing", s.pos.x == s.pos.x and math.abs(s.pos.x) < 9)
		Room.move(r, 1, s.pos.x + 0.3, s.pos.z, r.places - 1)
		T.check("a stranger cannot act on this court", Room.act(r, 555, { k = "press" }) == false)
	end
	do -- swings that cannot be true
		local r, s = fresh()
		local won, asked = 0, 0
		for _ = 1, 60 * 60 do
			for _, e in Room.step(r, 1 / 60, r.now + 1 / 60) do if e.kind == "hit" and e.by == 1 and e.name ~= "serveFlat" and e.name ~= "serveSlice" then won += 1 end end
			if r.m.stage == "live" and r.m.launch and vector.magnitude(vector.create(r.m.ball.pos.x, 0, r.m.ball.pos.z) - s.pos) > 6 then asked += 1; Room.act(r, 1, { k = "swing", order = { charge = 1, aimX = 0, aimZ = 0.5 }, launch = r.m.launch.id, tick = r.m.tick + 5000 }) end
		end
		T.check("a swing with the ball six metres away never hits", won == 0 and asked > 20, asked .. " tries")
		local ok = Match.swing(r.m, 1, { charge = 1 }, 1, 0)
		T.check("an old ball cannot be hit", ok == nil)
	end
	do -- people come and go
		local r = Room.new({ id = "d", kind = "quick", level = 2, seed = 31, format = "short" })
		local a = Room.join(r, { id = 1, name = "one", racket = Racket.standard, side = 1 })
		for _ = 1, 600 do Room.step(r, 1 / 60, r.now + 1 / 60) end
		local b = Room.join(r, { id = 2, name = "two", racket = Racket.standard, side = 1 })
		T.check("the second player joins the other team", a and b and (a <= 2) ~= (b <= 2), tostring(a) .. " and " .. tostring(b))
		for _ = 1, 60 * 40 do Room.step(r, 1 / 60, r.now + 1 / 60) end
		local s2 = Match.find(r.m, b)
		T.check("they take over from the bot between two points", s2.human and s2.user == 2)
		local score = r.m.points
		Room.leave(r, 1)
		T.check("a bot takes the place of a player who leaves", not Match.find(r.m, a).human)
		for _ = 1, 60 * 240 do Room.step(r, 1 / 60, r.now + 1 / 60) end
		T.check("and the match goes on", r.m.points > score + 1 or r.m.stage == "over", r.m.points)
		for i = 3, 5 do Room.join(r, { id = i, name = "n", racket = Racket.standard }) end
		T.check("a full court takes nobody else", Room.join(r, { id = 9, name = "n", racket = Racket.standard }) == nil)
	end
	do -- somebody who does nothing
		local r, s = fresh()
		for _ = 1, 60 * 300 do Room.step(r, 1 / 60, r.now + 1 / 60) end
		T.check("a player who never serves does not block the match", r.m.stage == "over" or r.m.points >= 5, r.m.points .. " points")
	end
	do
		local r = Room.new({ id = "t", kind = "quick", level = 3, seed = 9, format = "full" })
		local t = os.clock()
		for _ = 1, 60 * 60 do Room.step(r, 1 / 60, r.now + 1 / 60) end
		local ms = (os.clock() - t) / 3600 * 1000
		T.check("one court costs the server little time", ms < 1.5, string.format("%.3f ms per frame", ms))
	end
end
