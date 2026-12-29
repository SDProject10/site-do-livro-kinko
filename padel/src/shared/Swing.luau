--!strict
-- Turns "the player let go of the button now" into a contact: when, where, and how well timed.
local Config = require("./Config")
local BallSim = require("./BallSim")
local P = Config.Player

export type Plan = { time: number, ball: BallSim.Ball, timing: number, stretch: number, side: number, bounced: boolean, sinceBounce: number }

local Swing = {}

-- facing: +1 when the player looks towards -z (the near side), -1 on the far side. hand: +1 right-handed.
function Swing.sideOf(ballX: number, playerX: number, facing: number, hand: number): number
	return (ballX - playerX) * facing * hand
end

function Swing.distance(pos: vector, player: vector): number
	return math.sqrt((pos.x - player.x) ^ 2 + (pos.z - player.z) ^ 2)
end

-- `bounces` = how often the ball has already bounced on this side; two is too late.
function Swing.plan(ball: BallSim.Ball, player: vector, facing: number, bounces: number, sinceBounce: number, waitForBounce: boolean): Plan?
	local best: Plan?, bestCost = nil, math.huge
	local count, since = bounces, sinceBounce
	local function consider(b: BallSim.Ball, t: number)
		if b.pos.z * facing < 0.05 or count > 1 or (waitForBounce and count == 0) then return end
		local d = Swing.distance(b.pos, player)
		if d > P.reach or b.pos.y > P.reachHigh then return end
		local ahead = (player.z - b.pos.z) * facing -- in front of the body is comfortable, behind is late
		local cost = math.abs(d - P.idealSide) + math.abs(b.pos.y - 0.95) * 0.35 + math.max(0, 0.15 - ahead) * 0.6 + t * 0.15
		if cost < bestCost then
			bestCost = cost
			local stretch = math.clamp((math.abs(d - P.idealSide) - 0.3) / 0.35, 0, 1)
			best = { time = t, ball = BallSim.clone(b), timing = 0, stretch = stretch, side = 0, bounced = count > 0, sinceBounce = since }
		end
	end
	consider(ball, 0)
	BallSim.predict(ball, P.planAhead, function(b, t, hits)
		since += BallSim.STEP
		for _, h in hits do
			if h.surface == "turf" or h.surface == "floor" then count += 1; since = 0 end
		end
		consider(b, t)
		return count > 1
	end)
	if best then best.timing = math.clamp((best.time - P.swingLead) / P.swingWindow, -1, 1) end
	return best
end

-- Best place to stand for the next ball: the training ring on the floor.
function Swing.meet(ball: BallSim.Ball, player: vector, facing: number, bounces: number, hand: number): (vector?, number)
	local at: vector?, when, bestCost, count = nil, 0, math.huge, bounces
	BallSim.predict(ball, 4, function(b, t, hits)
		for _, h in hits do
			if h.surface == "turf" or h.surface == "floor" then count += 1 end
		end
		if count == 1 and b.pos.z * facing > 0.5 and b.pos.y > 0.35 and b.pos.y < 1.5 then
			local spot = vector.create(b.pos.x - P.idealSide * facing * hand, 0, b.pos.z + 0.25 * facing)
			local late = math.max(0, Swing.distance(spot, player) / P.speed - t)
			local cost = math.abs(b.pos.y - 0.9) + late * 6 + t * 0.05
			if cost < bestCost then bestCost, at, when = cost, spot, t end
		end
		return count > 1
	end, 1 / 120)
	return at, when
end

return Swing
