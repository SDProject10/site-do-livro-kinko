--!strict
local T = require("./kit")
local Shots = require("../src/shared/Shots")
local v = vector.create
return function()
	for name, k in Shots.kinds do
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
		T.check(string.format("%-12s lands where aimed and clears the net", k.label), bad == 0 and worst < 0.16, string.format("off by %.2f m at most, net gap %.2f m, %.1f ms", worst, tight, ms * 1000))
	end
	local m = { height = 0.9, bounced = true, sinceBounce = 0.5, side = 0.7, netDistance = 7, wantLob = false, wantSlice = false, isReturn = false, charge = 0.5, speed = 10 }
	local function with(o: { [string]: any }): string local c: any = table.clone(m); for a, b in o do c[a] = b end; return Shots.choose(c) end
	T.check("names the shot", with({}) == "forehand" and with({ side = -0.7 }) == "backhand" and with({ bounced = false }) == "volley" and with({ bounced = false, charge = 0 }) == "block" and with({ sinceBounce = 0.05, height = 0.2 }) == "half" and with({ wantLob = true }) == "lob" and with({ isReturn = true }) == "return" and with({ wantSlice = true }) == "slice")
	local k = Shots.kinds.forehand; local vel = v(0, 3, -14)
	T.check("a perfect swing is not changed", vector.magnitude(Shots.miss(vel, k, 0, 0, 0.5, 1, 1) - vel) < 1e-4)
	T.check("early pulls across the body, late pushes wide", Shots.miss(vel, k, 1, 0, 0.5, 1, 1).x < -0.5 and Shots.miss(vel, k, -1, 0, 0.5, 1, 1).x > 0.5)
	T.check("stretching loses pace", vector.magnitude(Shots.miss(vel, k, 0, 1, 0.5, 1, 1)) < 12)
	local function off(a: number): number return vector.magnitude(Shots.miss(vel, k, 1, 0.5, 1, 1, a) - vel) end
	T.check("assisted mode forgives more", off(0.4) < off(1))
end
