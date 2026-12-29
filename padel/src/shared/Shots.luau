--!strict
--!native
--!optimize 2
-- Which shot is this, and how must the ball leave the racket to land where the player aimed?
local Config = require("./Config")
local Court = require("./Court")
local BallSim = require("./BallSim")
local R, G = Config.Ball.radius, Config.Ball.gravity

export type Kind = {
	label: string,
	soft: number, -- horizontal speed with no charge, m/s
	hard: number, -- with full charge
	top: number, -- topspin (+) or backspin (-), rad/s
	side: number, -- sidespin, rad/s
	clear: number, -- smallest safe gap over the net, m
	depth: number, -- natural landing distance from the net, m
	risk: number, -- how much a mistake costs, 0..1
}

local Shots = {}

Shots.kinds = {
	forehand = { label = "Forehand", soft = 11, hard = 19, top = 90, side = 0, clear = 0.25, depth = 7.6, risk = 0.4 },
	backhand = { label = "Backhand", soft = 10.5, hard = 17.5, top = 40, side = 0, clear = 0.25, depth = 7.4, risk = 0.4 },
	slice = { label = "Slice", soft = 9.5, hard = 15, top = -110, side = 0, clear = 0.2, depth = 7.6, risk = 0.35 },
	["return"] = { label = "Return", soft = 10.5, hard = 17, top = 30, side = 0, clear = 0.3, depth = 7.4, risk = 0.4 },
	volley = { label = "Volley", soft = 11, hard = 18, top = -60, side = 0, clear = 0.15, depth = 7.6, risk = 0.3 },
	block = { label = "Block volley", soft = 8.5, hard = 11, top = -30, side = 0, clear = 0.2, depth = 6.4, risk = 0.15 },
	half = { label = "Half-volley", soft = 8.5, hard = 13, top = 10, side = 0, clear = 0.25, depth = 6.6, risk = 0.6 },
	lob = { label = "Lob", soft = 6.2, hard = 7.6, top = -20, side = 0, clear = 2.6, depth = 8.4, risk = 0.35 },
	serveFlat = { label = "Flat serve", soft = 13, hard = 19, top = 0, side = 0, clear = 0.12, depth = 5.6, risk = 0.5 },
	serveSlice = { label = "Slice serve", soft = 11, hard = 16, top = -70, side = 90, clear = 0.12, depth = 5.8, risk = 0.4 },
} :: { [string]: Kind }

export type Moment = {
	height: number, -- ball height at contact
	bounced: boolean, -- has it bounced on this side?
	sinceBounce: number, -- seconds
	side: number, -- + on the racket-hand side of the body, - on the other
	netDistance: number, -- player to net
	wantLob: boolean,
	wantSlice: boolean,
	isReturn: boolean,
	charge: number,
	speed: number, -- incoming
}

-- The game names the shot from where the ball is, so the player only needs one button.
function Shots.choose(m: Moment): string
	if m.wantLob then return "lob" end
	if not m.bounced then
		return if m.charge < 0.15 or m.speed > 17 then "block" else "volley"
	end
	if m.sinceBounce < 0.13 and m.height < 0.55 then return "half" end
	if m.isReturn then return "return" end
	if m.wantSlice then return "slice" end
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
