--!strict
local T = require("./kit")
local Shots = require("../src/shared/Shots")
local v = vector.create
return function()
	for name, k in Shots.kinds do
		if name == "contrapared" or name == "x3" or name == "x4" or name == "kick" or name == "recovery" then continue end
		local worst, bad, n, ms, tight = 0, 0, 0, 0, 9
		local serve = string.sub(name, 1, 5) == "serve"
		for i = 0, 59 do
			local from = if serve then v(1.6 + (i % 3) * 0.3, 0.75 + (i % 4) * 0.07, 7.2) else v((i % 7) - 3, 0.4 + (i % 5) * 0.3, if name == "volley" or name == "block" then 1.6 + (i % 4) * 0.7 else 4 + (i % 6))
			local target = if serve then v(-1 - (i % 4), 0, -k.depth) else v((i * 1.7 % 8) - 4, 0, -k.depth + (i % 3) * 0.5)
			local t0 = os.clock()
			local s = Shots.solve(from, target, k.soft + (k.hard - k.soft) * (i % 5) / 4, k.top, k.side, k.clear)
			ms = math.max(ms, os.clock() - t0)
			local land = Shots.flight(from, s.vel, s.spin)
			n += 1; if not s.ok then bad += 1 end
			worst = math.max(worst, math.sqrt((land.x - target.x) ^ 2 + (land.z - target.z) ^ 2)); tight = math.min(tight, s.clear)
		end
		T.check(string.format("%-12s lands where aimed and clears the net", name), bad == 0 and worst < 0.2, string.format("off by %.2f m at most, net gap %.2f m, %.1f ms", worst, tight, ms * 1000))
	end
	local m = { height = 0.9, bounced = true, sinceBounce = 0.5, side = 0.7, netDistance = 7, back = false, sideWall = false, behind = 0, forward = 8, depth = 7, outside = false, wantLob = false, wantTouch = false, isReturn = false, charge = 0.4, aimX = 0, aimZ = 0.5, speed = 10, short = false }
	local function named(want: string, o: { [string]: any })
		local c: any = table.clone(m)
		for a, b in o do c[a] = b end
		local got = Shots.choose(c)
		T.check("suggests " .. want, got == want, got)
	end
	named("forehand", {}); named("backhand", { side = -0.7 }); named("slice", { wantTouch = true, charge = 0.7 }); named("return", { isReturn = true }); named("half", { sinceBounce = 0.05, height = 0.2 })
	named("volley", { bounced = false, netDistance = 2.5 }); named("block", { bounced = false, charge = 0 }); named("lob", { wantLob = true }); named("chiquita", { wantTouch = true }); named("drop", { bounced = false, wantTouch = true, netDistance = 2 })
	named("counterDrop", { wantTouch = true, short = true, netDistance = 2 }); named("backExit", { back = true }); named("sideExit", { sideWall = true }); named("doubleExit", { back = true, sideWall = true }); named("bajada", { back = true, height = 1.5, charge = 0.7 })
	named("contrapared", { behind = 0.5, depth = 9, forward = -2 }); named("bandeja", { height = 2.4, bounced = false }); named("vibora", { height = 2.4, bounced = false, charge = 0.7, netDistance = 4 }); named("rulo", { height = 2.4, wantTouch = true, aimX = 0.9 })
	named("smash", { height = 2.4, charge = 0.7, netDistance = 2.5 }); named("kick", { height = 2.4, charge = 1, netDistance = 4 }); named("x4", { height = 2.4, charge = 1, netDistance = 2 }); named("x3", { height = 2.4, charge = 1, netDistance = 3, aimX = 0.9 }); named("recovery", { outside = true })
	local function does(what: string, name: string, from: vector, aim: number)
		local s = Shots.build(name, from, 1, aim, 0.5, 1, 1, 1, 1)
		local got = Shots.outcome(from, s.vel, s.spin)
		T.check(name .. " really does it: " .. what, got == what, got)
	end
	does("x4", "x4", v(0.5, 2.75, 1.8), 0.1); does("x3", "x3", v(0.5, 2.75, 2.8), 0.9); does("back", "kick", v(0.5, 2.7, 3.5), 0.1)
	does("in", "bandeja", v(0.5, 2.5, 4), 0.6); does("in", "bajada", v(1, 1.6, 7.5), 0.5)
	local c = Shots.build("contrapared", v(1, 0.8, 8.8), 1, 0, 0.5, 0.4, 1, 1, 1)
	T.check("contrapared: own glass, over the net, in", c.ok and c.vel.z > 0, vector.magnitude(c.vel))
	does("in", "recovery", v(7, 0.9, 5), -0.2)
	local k = Shots.kinds.forehand; local vel = v(0, 3, -14)
	T.check("a perfect swing is not changed", vector.magnitude(Shots.miss(vel, k, 0, 0, 0.5, 1, 1) - vel) < 1e-4)
	T.check("early pulls across the body, late pushes wide", Shots.miss(vel, k, 1, 0, 0.5, 1, 1).x < -0.5 and Shots.miss(vel, k, -1, 0, 0.5, 1, 1).x > 0.5)
	T.check("stretching loses pace", vector.magnitude(Shots.miss(vel, k, 0, 1, 0.5, 1, 1)) < 12)
	local function off(a: number): number return vector.magnitude(Shots.miss(vel, k, 1, 0.5, 1, 1, a) - vel) end
	T.check("assisted mode forgives more", off(0.4) < off(1))
end
