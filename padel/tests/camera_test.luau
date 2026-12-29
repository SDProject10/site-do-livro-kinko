--!strict
local T = require("./kit")
local Cam = require("../src/shared/CameraMath")
local Drills = require("../src/shared/Drills")
local Shots = require("../src/shared/Shots")
local Sim = require("../src/shared/BallSim")
local v = vector.create
return function()
	local y1 = Cam.angles(v(0, 1.6, 7), v(0, 1.6, 0)); local y2 = Cam.angles(v(0, 1.6, 7), v(-3, 1.6, 7))
	T.near("the net is straight ahead", y1, 0, 1e-6); T.near("left is a positive turn", y2, math.pi / 2, 1e-6)
	for _, id in { "back", "side", "corner", "lob" } do
		for _, name in { "Full", "Soft" } do
			local d: Drills.Drill = Drills.list[1]; for _, x in Drills.list do if x.id == id then d = x end end
			local mode = Cam.modes[name]
			local from = v(d.from[1], d.from[2], d.from[3])
			local go = Shots.solve(from, v(d.target[1], 0, d.target[2]), d.speed, d.top, 0, d.clear)
			local b = Sim.new(from, go.vel, go.spin)
			local eye = v(d.target[1] - 1.5, 1.6, 7.3)
			local yaw, vel, fastest, flips, jerk, seen, n, last = 0, 0, 0, 0, 0, 0, 0, 0
			Sim.predict(b, 4, function(p, t, hits)
				local goal = Cam.goal(eye, p.pos, mode, yaw)
				local ny, nv = Cam.damp(yaw, goal, vel, 0.12, mode.maxSpeed, Sim.STEP)
				local rate = (ny - yaw) / Sim.STEP
				fastest = math.max(fastest, math.abs(rate)); jerk = math.max(jerk, math.abs(rate - last)); if math.abs(ny - yaw) > 0.2 then flips += 1 end
				last, yaw, vel = rate, ny, nv; n += 1
				local real = Cam.angles(eye, p.pos)
				if math.abs(Cam.wrap(real - yaw)) < math.rad(50) then seen += 1 end
				return b.pos.y < 0
			end)
			T.check(string.format("%-12s %s tracking: smooth, no flips, ball in view", d.id, name), flips == 0 and fastest <= mode.maxSpeed * 1.35 and jerk < 1.5 and seen / n > (if name == "Full" then 0.93 else 0.7), string.format("%d%% in view, fastest %d deg/s", seen / n * 100, math.deg(fastest)))
		end
	end
	local g = Cam.goal(v(0, 1.6, 7), v(3, 1, 9), Cam.modes.Off, 0); T.near("tracking off never moves the view", g, 0, 1e-9)
end
