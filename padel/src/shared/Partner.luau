--!strict
-- The practice partner: a stand-in that returns balls so Milestone 1 can be played alone. It is NOT the bot of Milestone 3.
local Config = require("./Config")
local BallSim = require("./BallSim")
local Shots = require("./Shots")

export type Reply = { time: number, spot: vector, ball: vector }

local Partner = {}
Partner.SPEED = 5.2

-- After the player's shot: when and where can the partner (on the -z side) meet it, after one bounce?
function Partner.plan(ball: BallSim.Ball, at: vector): Reply?
	local best: Reply?, cost, bounces = nil, math.huge, 0
	BallSim.predict(ball, 4.5, function(b, t, hits)
		for _, h in hits do
			if h.surface == "turf" or h.surface == "floor" then bounces += 1 end
			if bounces == 0 and h.surface ~= "tape" then bounces = 9 end -- it will not be a good ball
		end
		if bounces == 1 and b.pos.z < -0.8 and math.abs(b.pos.x) < Config.Court.halfWidth and b.pos.y > 0.3 and b.pos.y < 1.8 then
			local spot = vector.create(b.pos.x + (if b.pos.x > at.x then -0.7 else 0.7), 0, b.pos.z - 0.2)
			spot = vector.create(math.clamp(spot.x, -4.6, 4.6), 0, math.clamp(spot.z, -9.6, -1))
			local need = vector.magnitude(spot - at) / Partner.SPEED
			if need <= t - 0.1 then
				local c = math.abs(b.pos.y - 0.95) + need * 0.1
				if c < cost then cost, best = c, { time = t, spot = spot, ball = b.pos } end
			end
		end
		return bounces > 1
	end, 1 / 120)
	return best
end

function Partner.launch(from: vector, target: vector, speed: number, top: number, clear: number): BallSim.Ball
	local s = Shots.solve(from, target, speed, top, 0, clear)
	return BallSim.new(from, s.vel, s.spin)
end

return Partner
