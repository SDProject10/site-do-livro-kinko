--!strict
--!native
--!optimize 2
-- Which shot is this, and how must the ball leave the racket to land where the player aimed?
local Config = require("./Config")
local Court = require("./Court")
local BallSim = require("./BallSim")
local R, G = Config.Ball.radius, Config.Ball.gravity

export type Kind = {
	soft: number, -- horizontal speed with no charge, m/s
	hard: number, -- with full charge
	top: number, -- topspin (+) or backspin (-), rad/s
	side: number, -- sidespin, rad/s
	clear: number, -- smallest safe gap over the net, m
	depth: number, -- natural landing distance from the net, m
	risk: number, -- how much a mistake costs, 0..1
}

local Shots = {}

local function kind(soft: number, hard: number, top: number, side: number, clear: number, depth: number, risk: number): Kind
	return { soft = soft, hard = hard, top = top, side = side, clear = clear, depth = depth, risk = risk }
end
-- Names shown to players live in Words. Speeds: smashes reach about 34 m/s (121 km/h, measured in play).
Shots.kinds = {
	-- basics
	serveFlat = kind(13, 19, 0, 0, 0.12, 5.6, 0.5),
	serveSlice = kind(11, 16, -70, 90, 0.12, 5.8, 0.4),
	forehand = kind(11, 19, 90, 0, 0.25, 7.6, 0.4),
	backhand = kind(10.5, 17.5, 40, 0, 0.25, 7.4, 0.4),
	slice = kind(9.5, 15, -110, 0, 0.2, 7.6, 0.35),
	["return"] = kind(10.5, 17, 30, 0, 0.3, 7.4, 0.4),
	volley = kind(11, 18, -60, 0, 0.15, 7.8, 0.3),
	block = kind(8.5, 11, -30, 0, 0.2, 6.4, 0.15),
	half = kind(8.5, 13, 10, 0, 0.25, 6.6, 0.6),
	-- tactical
	lob = kind(6.2, 7.6, -20, 0, 2.6, 8.4, 0.35),
	chiquita = kind(7.6, 9.5, 35, 0, 0.1, 3.4, 0.4),
	drop = kind(4.6, 6, -90, 0, 0.18, 1.9, 0.65),
	counterDrop = kind(4.2, 5.6, -40, 40, 0.15, 1.5, 0.6),
	-- off your own glass
	backExit = kind(10, 17, 50, 0, 0.3, 7.6, 0.3),
	sideExit = kind(9.5, 16, 40, 0, 0.3, 7.4, 0.35),
	doubleExit = kind(8.5, 14, 20, 0, 0.35, 7.2, 0.4),
	bajada = kind(15, 23, 40, 0, 0.1, 7.2, 0.6),
	contrapared = kind(9, 13, 0, 0, 0.4, 6.8, 0.75),
	-- overhead
	bandeja = kind(12, 17, -90, 40, 0.3, 8.2, 0.25),
	vibora = kind(16, 22, -50, 170, 0.12, 7.6, 0.5),
	rulo = kind(12, 17, 70, -170, 0.25, 7.2, 0.5),
	smash = kind(22, 33, 20, 0, 0.05, 6.6, 0.6),
	kick = kind(22, 34, 200, 0, 0.05, 6, 0.75),
	x3 = kind(22, 36, 220, 60, 0.05, 5, 0.85),
	x4 = kind(24, 38, 150, 0, 0.05, 3, 0.9),
	-- from outside the cage
	recovery = kind(6, 10, 0, 0, 1.2, 6, 0.6),
} :: { [string]: Kind }

export type Moment = {
	height: number, -- ball height at contact
	bounced: boolean, -- has it bounced on this side?
	sinceBounce: number, -- seconds
	side: number, -- + on the racket-hand side of the body, - on the other
	netDistance: number, -- player to net
	back: boolean, sideWall: boolean, -- glass touched since the bounce
	behind: number, -- how far the ball is behind the player, m
	forward: number, -- its speed towards the net, m/s
	depth: number, -- its distance from the net, m
	outside: boolean, -- player outside the cage
	wantLob: boolean,
	wantTouch: boolean, -- the slice / soft button
	isReturn: boolean,
	charge: number,
	aimX: number, aimZ: number, -- -1..1 across, 0..1 short to deep
	speed: number, -- incoming
	short: boolean, -- the opponents played a drop: bounced close to the net
}

-- The game names the shot from where the ball is, so the player only needs hit, lob and touch.
function Shots.choose(m: Moment): string
	if m.outside then return "recovery" end
	-- past you, near your own glass and not coming back out: play it into the glass
	if m.bounced and m.behind > 0.15 and m.depth > 7.8 and m.forward < 2.2 and m.height < 1.6 then return "contrapared" end
	if m.wantLob then return "lob" end
	local wide = math.abs(m.aimX) > 0.6
	if m.height > Config.Player.overhead and not m.back then
		if m.wantTouch then return if wide then "rulo" else "bandeja" end
		if m.charge > 0.8 and m.netDistance < 4.2 then
			return if wide then "x3" elseif m.netDistance < 2.8 then "x4" else "kick"
		end
		if m.charge > 0.8 and m.netDistance < 5 then return "kick" end
		if m.charge > 0.5 then return if m.netDistance < 3.6 then "smash" else "vibora" end
		return "bandeja"
	end
	if not m.bounced then
		if m.wantTouch and m.netDistance < 5 then return if m.charge < 0.5 then "drop" else "volley" end
		return if m.charge < 0.15 or m.speed > 20 then "block" else "volley"
	end
	if m.isReturn and not m.back and not m.sideWall then
		return if m.wantTouch then "chiquita" else "return"
	end
	if m.back or m.sideWall then
		if m.wantTouch and m.charge < 0.5 then return "chiquita" end
		if m.back and m.height > 1.25 and m.charge > 0.45 then return "bajada" end
		return if m.back and m.sideWall then "doubleExit" elseif m.back then "backExit" else "sideExit"
	end
	if m.wantTouch then
		if m.short and m.netDistance < 4 then return "counterDrop" end
		if m.charge < 0.5 then return if m.netDistance < 4 then "drop" else "chiquita" end
		return "slice"
	end
	if m.sinceBounce < 0.13 and m.height < 0.55 then return "half" end
	return if m.side >= 0 then "forehand" else "backhand"
end

-- Free flight to the ground: how far it lands from `from`, and how high it passed the net.
local function flight(from: vector, vel: vector, spin: vector): (vector, number, number)
	local b, t, clear = BallSim.new(from, vel, spin), 0, math.huge
	while t < 5 do
		local was = b.pos
		BallSim.fly(b, 1 / 120)
		t += 1 / 120
		if (was.z > 0) ~= (b.pos.z > 0) then
			local k = was.z / (was.z - b.pos.z)
			local p = was + (b.pos - was) * k
			clear = p.y - R - Court.netHeight(p.x)
		end
		if b.pos.y <= R and b.vel.y < 0 then
			local k = (was.y - R) / math.max(1e-6, was.y - b.pos.y)
			return was + (b.pos - was) * k, clear, t
		end
	end
	return b.pos, clear, t
end
Shots.flight = flight

export type Launch = { vel: vector, spin: vector, clear: number, time: number, ok: boolean }

-- Aim: find the launch that lands on `target`. If the net is in the way, trade speed for height.
function Shots.solve(from: vector, target: vector, speed: number, top: number, side: number, clear: number): Launch
	local flat = vector.create(target.x - from.x, 0, target.z - from.z)
	local dist = vector.magnitude(flat)
	local dir = flat / math.max(dist, 1e-3)
	local up = vector.create(0, 1, 0)
	local best: Launch? = nil
	local h = speed
	for _ = 1, 16 do
		local aim, t = dir, dist / h
		local vy = (R - from.y + 0.5 * G * t * t) / t
		local spin = vector.cross(up, dir) * top + up * side
		local land, gap, time = from, 0, 0
		local err = math.huge
		for _ = 1, 9 do
			land, gap, time = flight(from, aim * h + up * vy, spin)
			local off = land - from
			local along = vector.dot(off, dir)
			local wide = off - dir * along
			err = math.abs(along - dist) + math.sqrt(wide.x * wide.x + wide.z * wide.z)
			if err < 0.02 then break end
			local more = flight(from, aim * h + up * (vy + 0.05), spin)
			local slope = (vector.dot(more - from, dir) - along) / 0.05
			if slope < 0.02 then break end
			vy += math.clamp((dist - along) / slope, -3, 3)
			aim = vector.normalize(aim - vector.create(wide.x, 0, wide.z) * (1 / math.max(1, along)))
		end
		local crosses = (from.z > 0) ~= (target.z > 0)
		local ok = err < 0.15 and (not crosses or gap >= clear)
		local found: Launch = { vel = aim * h + up * vy, spin = spin, clear = gap, time = time, ok = ok }
		if ok then return found end
		if err < 0.15 and (not best or gap > best.clear) then best = found end
		h *= if err >= 0.15 and vector.dot(land - from, dir) < dist then 1.07 else 0.92 -- short even at its best: hit harder
	end
	return best or { vel = dir * h + up * 5, spin = vector.zero, clear = 0, time = 0, ok = false }
end

-- Follow a launch through the first bounce: what happens to the ball if nobody touches it?
-- "bad": wall or net first. "x4": over the back wall. "x3": out over the side. "back": returns over the net. "in": stays.
local function outcome(from: vector, vel: vector, spin: vector): (string, vector, vector)
	local b, bounces, side = BallSim.new(from, vel, spin), 0, if from.z > 0 then 1 else -1
	local first = from
	for _ = 1, 420 do
		local hits: { BallSim.Contact } = {}
		BallSim.step(b, 1 / 120, hits)
		for _, c in hits do
			if c.name == "Ground" then
				bounces += 1
				if bounces == 1 then
					if c.pos.z * side > 0 or c.surface == "floor" then return "bad", c.pos, first end
					first = c.pos
				else
					return "in", c.pos, first
				end
			elseif bounces == 0 and c.surface ~= "tape" then
				return "bad", c.pos, first
			end
		end
		if bounces > 0 then
			if b.pos.z * side > 0.1 then return "back", b.pos, first end
			if math.abs(b.pos.z) > Config.Court.halfLength + 0.1 then return "x4", b.pos, first end
			if math.abs(b.pos.x) > Config.Court.halfWidth + 0.1 then return "x3", b.pos, first end
		end
	end
	return "in", b.pos, first
end
Shots.outcome = outcome

-- The big smashes are found by trying a few launches and keeping the first that really does it.
-- When none does (too far, too low, too slow), the player still gets an honest hard smash.
local FINISH = {
	x4 = { x = { 0, 0.75 }, depth = { 2, 3 }, top = { 150, 300 } },
	x3 = { x = { 0.86, 0.97 }, depth = { 3, 4.5, 6 }, top = { 220 } },
	kick = { x = { 0, 0.3 }, depth = { 6, 4 }, top = { 200, 300 } },
} :: { [string]: { x: { number }, depth: { number }, top: { number } } }
local GOAL = { x4 = "x4", x3 = "x3", kick = "back" } :: { [string]: string }

function Shots.finish(name: string, from: vector, aimX: number, speed: number): Launch?
	local f = FINISH[name]
	local side, across = if from.z > 0 then 1 else -1, if aimX < 0 then -1 else 1
	for _, top in f.top do
		for _, depth in f.depth do
			for _, x in f.x do
				local s = Shots.solve(from, vector.create(across * x * 4.6 * side, 0, -depth * side), speed, top, 0, 0.03)
				if s.ok then
					local what = outcome(from, s.vel, s.spin)
					if what == GOAL[name] then return s end
				end
			end
		end
	end
	return nil
end

-- Off your own back glass and over the net: turn round, and lift it into the glass.
function Shots.contrapared(from: vector, target: vector, speed: number): Launch?
	local side = if from.z > 0 then 1 else -1
	for _, lift in { 6.2, 7.4, 5, 8.4 } do
		local h, drift = speed, 0
		for _ = 1, 12 do
			local vel = vector.create(drift, lift, h * side)
			local b, crossed, hit, land = BallSim.new(from, vel, vector.zero), -1, "", from
			for _ = 1, 400 do
				local hits: { BallSim.Contact } = {}
				BallSim.step(b, 1 / 120, hits)
				if crossed < 0 and b.pos.z * side < 0 then crossed = b.pos.y - R - Court.netHeight(b.pos.x) end
				for _, c in hits do
					hit = hit .. c.surface .. " "
					land = c.pos
				end
				if string.find(hit, "turf") or string.find(hit, "mesh") or string.find(hit, "floor") or string.find(hit, "net") then break end
			end
			local gap = land.z * side - target.z * side -- positive: too short
			if hit == "glass turf " and math.abs(gap) < 1.2 and math.abs(land.x - target.x) < 1.2 and crossed > 0.1 then
				return { vel = vel, spin = vector.zero, clear = crossed, time = 1, ok = true }
			end
			h = math.clamp(h + math.clamp(gap * 0.7, -2, 2), 3, 24)
			drift += math.clamp((target.x - land.x) * 0.45, -2.5, 2.5)
		end
	end
	return nil
end

-- One launch for any named shot. aimX: -1..1 to the player's left/right. aimZ: 0 short .. 1 deep.
function Shots.build(name: string, from: vector, side: number, aimX: number, aimZ: number, charge: number, hand: number, power: number, spinning: number): Launch
	local k = Shots.kinds[name]
	local speed = (k.soft + (k.hard - k.soft) * charge) * power
	if name == "x3" or name == "x4" or name == "kick" then
		local s = Shots.finish(name, from, aimX, speed)
		if s then return s end
		k = Shots.kinds.smash
	end
	local spread = if k.depth < 4 then 1 elseif k.depth > 7.7 then 2.4 else 4
	local depth = math.clamp(k.depth + (aimZ - 0.5) * spread, 1.4, 9.2)
	local target = vector.create(aimX * 4.3 * side, 0, -depth * side)
	if name == "contrapared" then
		local s = Shots.contrapared(from, target, speed)
		if s then return s end
		return { vel = vector.create(0, 5.5, 9 * side), spin = vector.zero, clear = 0, time = 0, ok = false }
	end
	local top, turn = k.top * spinning, k.side * spinning * hand
	if name == "recovery" then
		local h = 9
		for _ = 1, 9 do -- higher and higher until it clears the side wall and lands
			local s = Shots.solve(from, vector.create(aimX * 3 * side, 0, -depth * side), h, 0, 0, 0.3)
			if s.ok then
				local what = outcome(from, s.vel, s.spin)
				if what ~= "bad" then return s end
			end
			h *= 0.88
		end
	end
	return Shots.solve(from, target, speed, top, turn, k.clear)
end

-- Mistakes. `timing` runs from -1 (late) to 1 (early), `stretch` from 0 (perfect spacing) to 1 (at full reach).
-- Early pulls the ball across the body, late pushes it wide; stretching costs speed and height control.
function Shots.miss(vel: vector, kind: Kind, timing: number, stretch: number, charge: number, hand: number, assist: number): vector
	local cost = (0.5 + kind.risk) * (0.7 + 0.6 * charge) * assist
	local yaw = math.rad(9) * timing * math.abs(timing) * cost * hand
	local pitch = math.rad(5) * (math.abs(timing) ^ 2 * -math.sign(timing) + stretch * stretch * 0.8) * cost
	local pace = 1 - 0.25 * stretch * stretch - 0.15 * timing * timing
	local c, s = math.cos(yaw), math.sin(yaw)
	local v = vector.create(vel.x * c + vel.z * s, vel.y, -vel.x * s + vel.z * c)
	local flat = math.sqrt(v.x * v.x + v.z * v.z)
	local angle = math.atan2(v.y, flat) + pitch
	local size = vector.magnitude(v) * pace
	local k = size * math.cos(angle) / math.max(flat, 1e-3)
	return vector.create(v.x * k, size * math.sin(angle), v.z * k)
end

return Shots
