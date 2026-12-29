--!strict
--!native
--!optimize 2
-- The ball. A fixed-step simulation with swept collisions: every move is a line that is cut at the first thing it meets,
-- so the ball cannot pass through glass, mesh or net however fast it goes. No randomness: same input, same flight, everywhere.
local Config = require("./Config")
local Court = require("./Court")
local B, C = Config.Ball, Config.Court
local R, G = B.radius, B.gravity
local AREA = 0.5 * B.air * math.pi * R * R / B.mass
local SKIN = 1e-4
local NET_HALF = 0.006
local UP = vector.create(0, 1, 0)

export type Ball = { pos: vector, vel: vector, spin: vector } -- metres, m/s, rad/s
export type Contact = { surface: string, name: string, pos: vector, normal: vector, speed: number }

local BallSim = {}
BallSim.STEP = Config.Sim.step

function BallSim.new(pos: vector, vel: vector?, spin: vector?): Ball
	return { pos = pos, vel = vel or vector.zero, spin = spin or vector.zero }
end

function BallSim.clone(b: Ball): Ball
	return { pos = b.pos, vel = b.vel, spin = b.spin }
end

local function accel(v: vector, w: vector): vector
	local speed = vector.magnitude(v)
	if speed < 1e-3 then return vector.create(0, -G, 0) end
	local a = v * (-AREA * B.drag * speed) + vector.create(0, -G, 0)
	local side = vector.cross(w, v) -- Magnus: topspin pulls down, backspin floats
	local m = vector.magnitude(side)
	if m > 1e-3 then
		local s = R * (m / speed) / speed
		a += side * (AREA * speed * speed * (s / (2 * s + 1)) / m)
	end
	return a
end

-- free flight for one step; returns the displacement
local function advance(b: Ball, dt: number): vector
	local a = accel(b.vel, b.spin)
	local mid = b.vel + a * (dt * 0.5)
	b.vel += accel(mid, b.spin) * dt
	b.spin *= 1 - B.spinDecay * dt
	return mid * dt
end

function BallSim.fly(b: Ball, dt: number)
	b.pos += advance(b, dt)
end

-- point against a box: returns the fraction of `d` travelled before touching, and the face it met
local function sweep(p: vector, d: vector, lo: vector, hi: vector): (number?, vector)
	local enter, exit, normal = -math.huge, math.huge, UP
	local P, D, A, Z = { p.x, p.y, p.z }, { d.x, d.y, d.z }, { lo.x, lo.y, lo.z }, { hi.x, hi.y, hi.z }
	for i = 1, 3 do
		if math.abs(D[i]) < 1e-9 then
			if P[i] <= A[i] or P[i] >= Z[i] then return nil, UP end
		else
			local t0, t1 = (A[i] - P[i]) / D[i], (Z[i] - P[i]) / D[i]
			local sign = -1
			if t0 > t1 then t0, t1, sign = t1, t0, 1 end
			if t0 > enter then
				enter = t0
				normal = vector.create(if i == 1 then sign else 0, if i == 2 then sign else 0, if i == 3 then sign else 0)
			end
			exit = math.min(exit, t1)
		end
	end
	if enter > exit or enter > 1 or exit <= 0 then return nil, UP end
	if enter >= 0 then return enter, normal end
	-- already touching (rounding, or a ball put there): find the nearest face and stop it going deeper
	local best = math.huge
	for i = 1, 3 do
		local a, z = P[i] - A[i], Z[i] - P[i]
		if a < best then best = a; normal = vector.create(if i == 1 then -1 else 0, if i == 2 then -1 else 0, if i == 3 then -1 else 0) end
		if z < best then best = z; normal = vector.create(if i == 1 then 1 else 0, if i == 2 then 1 else 0, if i == 3 then 1 else 0) end
	end
	if vector.dot(d, normal) >= 0 then return nil, UP end
	return 0, normal
end
BallSim.sweep = sweep

-- one fixed value per wire cell, so a mesh rebound looks random but is the same on every device
local function hash(a: number, b: number, c: number): number
	local h = bit32.bxor((a * 73856093) % 4294967296, (b * 19349663) % 4294967296, (c * 83492791) % 4294967296)
	h = bit32.bxor(h, bit32.rshift(h, 13))
	h = (h * 1274126) % 4294967296
	h = bit32.bxor(h, bit32.rshift(h, 16))
	return (h % 65536) / 32768 - 1
end

local function bounce(b: Ball, n: vector, surface: string)
	local spec = Config.Surfaces[surface]
	local vn = vector.dot(b.vel, n)
	if vn >= 0 then return end
	local rebound, face = math.max(spec.least, spec.bounce - spec.slow * -vn), n
	if surface == "mesh" then
		local M = Config.Mesh
		local x, y, z = b.pos.x // M.cell, b.pos.y // M.cell, b.pos.z // M.cell
		local t1 = if math.abs(n.y) > 0.5 then vector.create(1, 0, 0) else UP
		local t2 = vector.cross(n, t1)
		face = vector.normalize(n + t1 * (hash(x, y, z) * M.tilt) + t2 * (hash(y, z, x + 7) * M.tilt))
		rebound += hash(z, x + 3, y) * M.spread
	elseif surface == "glass" and math.abs(b.pos.x) > C.halfWidth - R - 0.03 and math.abs(b.pos.z) > C.halfLength - R - 0.03 then
		rebound *= 0.8 -- wedged into the joint of two panes
	end
	if vn > -0.25 and surface ~= "glass" then rebound = 0 end
	local into = vector.dot(b.vel, face)
	if into >= 0 then face = n; into = vn end
	-- friction at the contact point: slides, or grips and rolls, whichever needs less
	local slip = b.vel - face * into - vector.cross(b.spin, face) * R
	local need = slip * (B.inertia / (1 + B.inertia))
	local size, most = vector.magnitude(need), spec.grip * (1 + rebound) * -into
	if size > most and size > 0 then need *= most / size end
	b.vel -= face * (into * (1 + rebound)) + need
	b.spin += vector.cross(face, need) / (B.inertia * R)
	local out = vector.dot(b.vel, n)
	if out < 0 then b.vel -= n * out end
end
BallSim.bounce = bounce

local PAD = vector.create(R, R, R)
local LO, HI = {} :: { vector }, {} :: { vector }
for i, p in Court.panels do LO[i] = p.min - PAD; HI[i] = p.max + PAD end

-- Move one fixed step. Every touch is reported in order.
function BallSim.step(b: Ball, dt: number, contacts: { Contact }?)
	local move, left = advance(b, dt), 1
	for _ = 1, 8 do
		local t, normal, surface, name = 1.0, UP, "", ""
		local p, q = b.pos, b.pos + move
		if q.y < R and move.y < 0 then
			t = math.clamp((R - p.y) / move.y, 0, 1)
			surface = if Court.inside(p.x, p.z) then "turf" else "floor"
			name = "Ground"
		end
		if math.min(p.z, q.z) < 0.05 and math.max(p.z, q.z) > -0.05 and math.min(p.y, q.y) < 1.1 then
			local h = Court.netHeight(p.x)
			local s, n = sweep(p, move, vector.create(-C.halfWidth, -1, -NET_HALF - R), vector.create(C.halfWidth, h + R, NET_HALF + R))
			if s and s < t then t, normal, surface, name = s, n, "net", "Net" end
		end
		if math.max(math.abs(p.x), math.abs(q.x)) > C.halfWidth - 0.1 or math.max(math.abs(p.z), math.abs(q.z)) > C.halfLength - 0.1 then
			for i, panel in Court.panels do
				local s, n = sweep(p, move, LO[i], HI[i])
				if s and s < t then t, normal, surface, name = s, n, panel.surface, panel.name end
			end
		end
		if surface == "" then b.pos = q; return end
		if name == "Ground" then normal = UP end
		b.pos = p + move * t + normal * SKIN
		local speed = -vector.dot(b.vel, normal)
		if surface == "net" then
			local h = Court.netHeight(b.pos.x)
			if normal.y > 0.5 or (normal.z ~= 0 and b.pos.y > h - 0.015) then -- clips the tape and drops over
				b.pos = vector.create(b.pos.x, h + R + SKIN, b.pos.z)
				b.vel = vector.create(b.vel.x * 0.7, math.abs(b.vel.y) * 0.35 + 0.9, b.vel.z * 0.6)
				surface = "tape"
			else
				local out = b.vel - normal * vector.dot(b.vel, normal)
				b.vel = out * 0.25 + normal * (speed * 0.1)
			end
			b.spin *= 0.3
		else
			bounce(b, normal, surface)
		end
		if contacts and speed > 0.25 then
			table.insert(contacts, { surface = surface, name = name, pos = b.pos, normal = normal, speed = speed })
		end
		left *= 1 - t
		if left <= 1e-6 then return end
		move = b.vel * (dt * left)
	end
end

-- Where will it go? Runs a copy of the ball forward and calls `visit` each step; return true to stop.
function BallSim.predict(b: Ball, seconds: number, visit: (Ball, number, { Contact }) -> boolean?, dt: number?): Ball
	local copy, step, t = BallSim.clone(b), dt or BallSim.STEP, 0
	while t < seconds do
		local hits: { Contact } = {}
		BallSim.step(copy, step, hits)
		t += step
		if visit(copy, t, hits) then break end
	end
	return copy
end

return BallSim
