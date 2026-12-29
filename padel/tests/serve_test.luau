--!strict
local T = require("./kit")
local Serve = require("../src/shared/Serve")
local Rally = require("../src/shared/Rally")
local Sim = require("../src/shared/BallSim")
local Shots = require("../src/shared/Shots")
local v = vector.create
return function()
	local player = Serve.stance(1, true)
	T.check("first serve: from the server's right, to the box across", player.x > 0 and select(1, Serve.box(1, true)) == -1)
	T.check("the far side is mirrored", Serve.stance(-1, true).x < 0 and select(1, Serve.box(-1, true)) == 1)
	local d = Serve.drop(player, 1, 1); local top, bounced = 0, 0
	for _ = 1, 200 do local h = {} :: { Sim.Contact }; Sim.step(d, Sim.STEP, h); if #h > 0 then bounced += 1 end; if bounced == 1 then top = math.max(top, d.pos.y) end end
	T.check("the dropped ball rises to a height you may hit", top > 0.55 and top < 1, top)
	local p = v(player.x + 0.4, 0.7, player.z - 0.3)
	T.check("a legal strike", Serve.checkStrike(p, 1, player, 1, true) == nil, Serve.checkStrike(p, 1, player, 1, true))
	T.check("no bounce first is a fault", Serve.checkStrike(p, 0, player, 1, true) ~= nil)
	T.check("above the waist is a fault", Serve.checkStrike(v(p.x, 1.2, p.z), 1, player, 1, true) ~= nil)
	T.check("standing inside the line is a fault", Serve.checkStrike(p, 1, v(1.6, 0, 6.5), 1, true) ~= nil)
	T.check("ball over the service line is a fault", Serve.checkStrike(v(1.6, 0.7, 6.8), 1, player, 1, true) ~= nil)
	T.check("ball over the centre line is a fault", Serve.checkStrike(v(-0.1, 0.7, 7.3), 1, player, 1, true) ~= nil)

	local function judge(hits: { { any } }): string
		local s = Serve.begin(1, true)
		for _, h in hits do
			local r = Serve.contact(s, { surface = h[1], name = "", pos = v(h[2], 0, h[3]), normal = v(0, 1, 0), speed = 5 })
			if r then return r end
		end
		return "none"
	end
	T.check("in the box, then a second bounce", judge({ { "turf", -2, -5 }, { "turf", -2, -9 } }) == "good")
	T.check("in the box, then glass, is good", judge({ { "turf", -4, -6.5 }, { "glass", -5, -8 } }) == "good")
	T.check("in the box, then mesh, is a fault", judge({ { "turf", -4, -4 }, { "mesh", -5, -5 } }) == "fault")
	T.check("the wrong box is a fault", judge({ { "turf", 2, -5 } }) == "fault")
	T.check("long is a fault", judge({ { "turf", -2, -7.4 } }) == "fault")
	T.check("on the line is in", judge({ { "turf", -2, -6.98 }, { "turf", -2, -9 } }) == "good")
	T.check("net", judge({ { "net", -1, 0 } }) == "fault")
	T.check("tape, then the box: serve again", judge({ { "tape", -1, 0 }, { "turf", -2, -4 }, { "turf", -2, -6 } }) == "let")
	T.check("tape, box, then mesh is a fault", judge({ { "tape", -1, 0 }, { "turf", -4, -3 }, { "mesh", -5, -4 } }) == "fault")
	for _, name in { "serveFlat", "serveSlice" } do
		local good, n = 0, 0
		for x = 1, 4 do
			local k = Shots.kinds[name]; local s = Shots.solve(p, v(-x, 0, -k.depth), k.hard, k.top, k.side, k.clear)
			local b, st = Sim.new(p, s.vel, s.spin), Serve.begin(1, true); n += 1
			Sim.predict(b, 4, function(_, _, hits) for _, h in hits do Serve.contact(st, h) end; return st.verdict ~= nil end)
			if st.verdict == "good" then good += 1 end
		end
		T.check(Shots.kinds[name].label .. " aimed at the box is good in the real court", good >= n - 1, good .. "/" .. n)
	end

	local function rally(hits: { { any } }): string
		local s = Rally.new(); Rally.hit(s, 1)
		for _, h in hits do local r = Rally.contact(s, { surface = h[1], name = "", pos = v(0, 0, h[2]), normal = v(0, 1, 0), speed = 5 }); if r and r.over then return r.winner .. " " .. r.reason end end
		return "live"
	end
	T.check("own glass is allowed", rally({ { "glass", 10 }, { "turf", -5 } }) == "live")
	T.check("own mesh is not", rally({ { "mesh", 5 } }) == "-1 own mesh")
	T.check("their wall before the ground is out", rally({ { "glass", -10 } }) == "-1 wall before bounce")
	T.check("two bounces win the point", rally({ { "turf", -5 }, { "glass", -10 }, { "turf", -8 } }) == "1 second bounce")
	T.check("bounce and back over the net wins", rally({ { "turf", -5 }, { "glass", -10 }, { "turf", 3 } }) == "1 back over the net")
end
