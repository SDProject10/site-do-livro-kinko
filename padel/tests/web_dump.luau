-- Writes reference numbers from the real Luau physics for tests/web_check.mjs. Run: lune run tests/web_dump
local BallSim, Shots, Drills, Swing = require("../src/shared/BallSim"), require("../src/shared/Shots"), require("../src/shared/Drills"), require("../src/shared/Swing")
local out = {}
local function a(v) return { v.x, v.y, v.z } end
for i, d in Drills.list do
	for n = -1, 1 do
		local from, target = vector.create(d.from[1], d.from[2], d.from[3]), vector.create(d.target[1] + n * d.jitter[1], 0, d.target[2] + n * d.jitter[2])
		local s = Shots.solve(from, target, d.speed, d.top, 0, d.clear)
		local b, path, touches = BallSim.new(from, s.vel, s.spin), {}, {}
		local spot = Swing.meet(b, vector.create(0, 0, 7), 1, 0, 1)
		for k = 1, 480 do
			local hits = {}
			BallSim.step(b, BallSim.STEP, hits)
			for _, h in hits do table.insert(touches, h.name) end
			if k % 40 == 0 then table.insert(path, a(b.pos)) end
		end
		table.insert(out, { drill = i, n = n, vel = a(s.vel), path = path, touches = touches, spot = spot and a(spot) })
	end
end
print(require("@lune/serde").encode("json", out))
