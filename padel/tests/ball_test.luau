--!strict
local T = require("./kit")
local Config = require("../src/shared/Config")
local Court = require("../src/shared/Court")
local Sim = require("../src/shared/BallSim")
local v = vector.create
local R = Config.Ball.radius

local function run(b: Sim.Ball, seconds: number): { Sim.Contact }
	local hits: { Sim.Contact } = {}
	for _ = 1, math.round(seconds / Sim.STEP) do Sim.step(b, Sim.STEP, hits) end
	return hits
end
local function apex(b: Sim.Ball): number -- height reached after the first bounce
	local hits, top = {} :: { Sim.Contact }, 0
	for _ = 1, 900 do Sim.step(b, Sim.STEP, hits); if #hits == 1 then top = math.max(top, b.pos.y - R) end; if #hits > 1 then break end end
	return top
end

return function()
	T.near("turf rebound after a 2.54 m drop", apex(Sim.new(v(0, 2.54 + R, 5))), 1.3, 0.15)
	local d = Sim.new(v(0, 40, 5)); for _ = 1, 2400 do Sim.fly(d, Sim.STEP); if d.pos.y < 1 then break end end
	T.near("terminal speed is that of a tennis-sized ball (m/s)", -d.vel.y, 22, 3)

	local function carry(top: number): number
		local b = Sim.new(v(0, 1, 9), v(0, 4, -14), v(-top, 0, 0)); for _ = 1, 900 do Sim.fly(b, Sim.STEP); if b.pos.y < R then break end end
		return 9 - b.pos.z
	end
	T.check("topspin dips, backspin carries", carry(200) < carry(0) - 0.5 and carry(-200) > carry(0) + 0.5, string.format("%.1f / %.1f / %.1f m", carry(200), carry(0), carry(-200)))
	local function kick(top: number): number
		local b = Sim.new(v(0, 1, 5), v(0, -5, -10), v(-top, 0, 0)); local h = {} :: { Sim.Contact }
		while #h == 0 do Sim.step(b, Sim.STEP, h) end
		return -b.vel.z
	end
	T.check("topspin leaves the turf faster than backspin", kick(250) > kick(-250) + 1, string.format("%.1f / %.1f m/s", kick(250), kick(-250)))

	-- energy: no surface may give the ball energy
	local worst = 0
	for _, n in { "turf", "glass", "mesh" } do
		for i = 1, 4000 do
			local a, s = i * 2.399963, 2 + (i % 40)
			local b = Sim.new(v((i % 97) * 0.1 - 4.8, 0.2 + (i % 31) * 0.1, 9.9), v(math.cos(a) * s * 0.7, math.sin(a) * s * 0.7, s), v(math.sin(i) * 300, math.cos(i) * 300, math.sin(i * 3) * 300))
			local function E(): number return 0.5 * vector.dot(b.vel, b.vel) + 0.5 * 0.55 * R * R * vector.dot(b.spin, b.spin) end
			local before = E(); Sim.bounce(b, v(0, 0, -1), n)
			worst = math.max(worst, E() / before)
			if b.vel.z > 1e-4 then worst = 99 end
		end
	end
	T.check("no bounce ever adds energy or pushes through", worst <= 1.0001, worst)

	local glass = Sim.new(v(0, 1.5, 9), v(0, 0, 15)); run(glass, 0.12)
	local mesh = Sim.new(v(-3 + 8, 1.5, 4), v(0, 0, 0)); mesh = Sim.new(v(4, 1.5, 4), v(15, 0, 0)); run(mesh, 0.12)
	T.check("glass returns the ball livelier than mesh", -glass.vel.z > -mesh.vel.x + 1, string.format("%.1f / %.1f m/s", -glass.vel.z, -mesh.vel.x))

	-- mesh: irregular from one cell to the next, but identical when repeated
	local function mesher(y: number): vector local b = Sim.new(v(4, y, 4), v(15, 0, 0)); run(b, 0.12); return b.vel end
	local same, spread = true, 0
	for i = 0, 40 do
		local y = 1 + i * 0.05
		same = same and mesher(y) == mesher(y)
		spread = math.max(spread, math.abs(mesher(y).z), math.abs(mesher(y).y - mesher(1).y))
	end
	T.check("mesh rebounds are irregular", spread > 1, spread)
	T.check("mesh rebounds repeat exactly", same)

	local c = Sim.new(v(3, 1.2, 8), v(12, 1, 11)); local names = {}
	for _, h in run(c, 0.5) do table.insert(names, h.name) end
	T.check("a corner ball meets both panes", table.find(names, "SideGlass") ~= nil and table.find(names, "BackGlass") ~= nil, table.concat(names, " > "))

	-- net
	local low = Sim.new(v(0, 0.6, 2), v(0, 0, -20)); local hits = run(low, 1)
	T.check("a low ball stops at the net", low.pos.z > 0 and hits[1].surface == "net", low.pos.z)
	local over = Sim.new(v(0, 1.2, 2), v(0, 0, -20)); run(over, 0.3)
	T.check("a high ball passes over the net", over.pos.z < -2)
	local clip = Sim.new(v(0, 0.925, 1), v(0, 0, -20)); hits = run(clip, 1)
	T.check("a ball that clips the tape drops over", hits[1].surface == "tape" and clip.pos.z < 0, clip.pos.z)
	T.near("net height at the centre", Court.netHeight(0), 0.88, 1e-6); T.near("net height at the ends", Court.netHeight(-5), 0.92, 1e-6)

	local function wall(x: number, y: number, z: number): string
		for _, p in Court.panels do if x > p.min.x and x < p.max.x and y > p.min.y and y < p.max.y and z > p.min.z and z < p.max.z then return p.surface end end
		return "open"
	end
	T.check("side wall follows FIP variant 1 (stepped glass, mesh to 4 m then 3 m)", wall(5.005, 2.9, 9) == "glass" and wall(5.005, 3.5, 9) == "mesh" and wall(5.005, 1.9, 7) == "glass" and wall(5.005, 2.5, 7) == "mesh" and wall(5.005, 3.5, 7) == "open" and wall(5.005, 1, 4) == "mesh" and wall(5.005, 1, 0.6) == "open" and wall(0, 2.9, 10.005) == "glass" and wall(0, 3.5, 10.005) == "mesh")

	-- gates are real holes; the wall next to them is not
	local gate = Sim.new(v(4, 1, 0.6), v(20, 0, 0)); run(gate, 0.2)
	T.check("a ball can leave through the side gate", gate.pos.x > 5.1, gate.pos.x)

	-- the big one: very fast, spinning balls from everywhere, checked at every step
	local leaks, through, steps, nan = 0, 0, 0, 0
	local seed = 7; local function rnd(): number seed = (seed * 48271) % 2147483647; return seed / 2147483647 end
	local t0 = os.clock()
	for _ = 1, 3000 do
		local s, a, u = 10 + rnd() * 90, rnd() * 6.283, rnd() * 2 - 1
		local b = Sim.new(v(rnd() * 9.6 - 4.8, 0.1 + rnd() * 3, rnd() * 19 - 9.5), v(math.cos(a) * s, u * s * 0.4, math.sin(a) * s), v(rnd() * 800 - 400, rnd() * 800 - 400, rnd() * 800 - 400))
		if math.abs(b.pos.z) < 0.1 then b.pos += v(0, 0, 0.3) end
		for _ = 1, 480 do
			local p = b.pos; Sim.step(b, Sim.STEP); local q = b.pos; steps += 1
			if q ~= q then nan += 1; break end
			if math.abs(q.x) < 5.2 and (p.z > 0) ~= (q.z > 0) and math.abs(p.x) < 5 and math.abs(q.x) < 5 then
				local k = p.z / (p.z - q.z); local y = p.y + (q.y - p.y) * k
				if y < Court.netHeight(p.x) - 0.02 then through += 1 end
			end
			local wasIn, isIn = math.abs(p.x) < 5 and math.abs(p.z) < 10, math.abs(q.x) < 5 and math.abs(q.z) < 10
			if wasIn and not isIn then
				-- the exact point where it crossed the wall line, and what stands there
				local kx = if math.abs(q.x) >= 5 then (5 - math.abs(p.x)) / (math.abs(q.x) - math.abs(p.x)) else 9
				local kz = if math.abs(q.z) >= 10 then (10 - math.abs(p.z)) / (math.abs(q.z) - math.abs(p.z)) else 9
				local at = p + (q - p) * math.min(kx, kz)
				local hole = if kx <= kz then wall(math.sign(at.x) * 5.005, at.y, at.z) else wall(at.x, at.y, math.sign(at.z) * 10.005)
				if hole ~= "open" then leaks += 1; print("    leak", at, hole, p, q) end
				break
			end
			if q.y < R - 0.002 then leaks += 1 end
		end
	end
	T.check("3000 balls at up to 100 m/s: none through glass, mesh or turf", leaks == 0, leaks .. " leaks in " .. steps .. " steps")
	T.check("... and none through the net", through == 0, through)
	T.check("... and no broken numbers", nan == 0)
	T.check("fast enough: one ball costs under 1% of a 60 fps frame budget here", (os.clock() - t0) / steps * 4 / (1 / 60) < 0.01, string.format("%.1f microseconds a step", (os.clock() - t0) / steps * 1e6))

	-- frame rate must not matter
	local function at(fps: number): vector
		local b, acc = Sim.new(v(1, 1, -7), v(1, 5, 13), v(60, 0, 0)), 0
		local n = 0
		while n < 360 do acc += 1 / fps; while acc >= Sim.STEP and n < 360 do acc -= Sim.STEP; n += 1; Sim.step(b, Sim.STEP) end end
		return b.pos
	end
	T.check("the same flight at 30, 60 and 144 fps", at(30) == at(60) and at(60) == at(144))
end
