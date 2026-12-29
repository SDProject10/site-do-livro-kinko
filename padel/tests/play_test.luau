--!strict
local T = require("./kit")
local Config = require("../src/shared/Config")
local Drills = require("../src/shared/Drills")
local Partner = require("../src/shared/Partner")
local Sim = require("../src/shared/BallSim")
local Swing = require("../src/shared/Swing")
local Shots = require("../src/shared/Shots")
local v = vector.create
return function()
	for _, d in Drills.list do
		local good, playable, n = 0, 0, 0
		local last = ""
		for _, jx in { -1, 0, 1 } do for _, jz in { -1, 0, 1 } do
			n += 1
			local b = Partner.launch(v(d.from[1], d.from[2], d.from[3]), v(d.target[1] + jx * d.jitter[1], 0, d.target[2] + jz * d.jitter[2]), d.speed, d.top, d.clear)
			local seen, count, reach = {} :: { string }, 0, false
			Sim.predict(b, 5, function(p, _, hits)
				for _, h in hits do table.insert(seen, h.name); if h.name == "Ground" then count += 1 end end
				if count == 1 and #seen >= 1 + #d.walls and p.pos.y > 0.4 and p.pos.y < 1.7 and p.pos.z > 1 then reach = true end
				return count > 1
			end)
			last = table.concat(seen, " > ")
			local ok = seen[1] == "Ground"
			for i, w in d.walls do ok = ok and seen[i + 1] == w end
			if ok then good += 1 end
			if reach then playable += 1 end
		end end
		T.check(string.format("%-13s bounces in, meets the right walls, and comes back playable", d.label), good == n and (playable == n or d.id == "volley"), string.format("%d/%d, playable %d: %s", good, n, playable, last))
	end

	-- a tireless test player: stands on the ring, swings on time, and rallies with the partner
	local shots, rallies, longest, glass = 0, 0, 0, 0
	local seed = 11; local function rnd(): number seed = (seed * 48271) % 2147483647; return seed / 2147483647 end
	for _ = 1, 25 do
		local me, him = v(0, 0, 7), v(0, 0, -7)
		local b = Partner.launch(v(0, 1, -7), v(rnd() * 5 - 2.5, 0, 6 + rnd() * 1.6), 11, 20, 0.5); local len = 0
		rallies += 1
		while len < 60 do
			local spot, when = Swing.meet(b, me, 1, 0, 1)
			if not spot or Swing.distance(spot, me) / Config.Player.speed > when then break end
			me = spot
			local press, bounces, plan = math.max(0, when - Config.Player.swingLead), 0, nil :: Swing.Plan?
			for _ = 1, math.floor(press / Sim.STEP) do local h = {} :: { Sim.Contact }; Sim.step(b, Sim.STEP, h); for _, c in h do if c.name == "Ground" then bounces += 1 elseif c.surface == "glass" then glass += 1 end end end
			plan = Swing.plan(b, me, 1, bounces, 0.3, false)
			if not plan then break end
			local k = Shots.kinds.forehand
			local s = Shots.solve(plan.ball.pos, v(rnd() * 6 - 3, 0, -7), 14, k.top, 0, k.clear)
			b = Sim.new(plan.ball.pos, Shots.miss(s.vel, k, plan.timing, plan.stretch, 0.4, 1, 0.45), s.spin); shots += 1; len += 1
			local r = Partner.plan(b, him); if not r then break end
			him = r.spot
			b = Partner.launch(r.ball, v(rnd() * 5 - 2.5, 0, 6 + rnd() * 1.6), 11, 20, 0.5); len += 1
		end
		longest = math.max(longest, len)
	end
	T.check("a player who follows the ring and swings on time can rally", shots / rallies > 5, string.format("%.1f shots a rally, longest %d, %d off the glass", shots / rallies, longest, glass))

	local b = Sim.new(v(0.7, 1, 4), v(0, 0.8, 8))
	local plan = Swing.plan(b, v(0, 0, 6), 1, 0, 9, false)
	T.check("a ball coming through the hitting zone can be volleyed", plan ~= nil and not (plan :: Swing.Plan).bounced, plan and (plan :: Swing.Plan).time)
	T.check("too early is a miss", Swing.plan(Sim.new(v(0.7, 1, -6), v(0, 2, 12)), v(0, 0, 6), 1, 0, 9, false) == nil)
	T.check("too far away is a miss", Swing.plan(Sim.new(v(4, 1, 5), v(0, 1, 6)), v(0, 0, 6), 1, 0, 9, false) == nil)
	T.check("a second bounce cannot be played", Swing.plan(Sim.new(v(0.7, 0.8, 6), v(0, 0, 1)), v(0, 0, 6), 1, 2, 9, false) == nil)
	T.check("the serve return must wait for the bounce", Swing.plan(b, v(0, 0, 6), 1, 0, 9, true) == nil)
end
