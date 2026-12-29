--!strict
-- Turns "the player let go of the button now" into a contact: when, where, and how well timed.
local Config = require("./Config")
local BallSim = require("./BallSim")
local P, C = Config.Player, Config.Court

export type Flight = { bounces: number, since: number, back: boolean, side: boolean, short: boolean } -- what the ball did on this half so far
export type Plan = {
	time: number, ball: BallSim.Ball, timing: number, stretch: number, side: number,
	bounced: boolean, sinceBounce: number, back: boolean, sideWall: boolean, short: boolean, behind: number,
}

local Swing = {}

function Swing.fresh(): Flight return { bounces = 0, since = 9, back = false, side = false, short = false } end
function Swing.copy(f: Flight): Flight return { bounces = f.bounces, since = f.since, back = f.back, side = f.side, short = f.short } end

-- keep the flight notes up to date with what the ball touched
function Swing.note(f: Flight, c: BallSim.Contact)
	if c.name == "Ground" then
		f.bounces += 1
		f.since = 0
		f.back, f.side = false, false
		if f.bounces == 1 then f.short = math.abs(c.pos.z) < 3 end
	elseif c.surface == "glass" or c.surface == "mesh" then
		if math.abs(c.normal.z) > 0.5 then f.back = true else f.side = true end
	end
end

-- facing: the side the player is on; they look towards the net. hand: +1 right-handed.
function Swing.sideOf(ballX: number, playerX: number, facing: number, hand: number): number
	return (ballX - playerX) * facing * hand
end

function Swing.distance(pos: vector, player: vector): number
	local x, z = pos.x - player.x, pos.z - player.z
	return math.sqrt(x * x + z * z)
end

-- how comfortable is it to meet the ball here? 0 is perfect
function Swing.comfort(pos: vector, player: vector, facing: number): number
	local d, ahead = Swing.distance(pos, player), (player.z - pos.z) * facing
	if pos.y > P.overhead then
		return math.abs(d - P.overheadSide) * 0.8 + math.abs(pos.y - 2.45) * 0.35 + math.max(0, -ahead) * 0.5
	end
	return math.abs(d - P.idealSide) + math.abs(pos.y - 0.95) * 0.35 + math.max(0, 0.15 - ahead) * 0.6
end

-- `reach`: 1 for a normal player. A forgiving racket widens the timing window (`window`).
function Swing.plan(ball: BallSim.Ball, player: vector, facing: number, flight: Flight, waitForBounce: boolean, reach: number, window: number): Plan?
	local best: Plan?, bestCost = nil, math.huge
	local f = Swing.copy(flight)
	local function consider(b: BallSim.Ball, t: number)
		if f.bounces > 1 or (waitForBounce and f.bounces == 0) then return end
		local over = b.pos.z * facing < 0.05
		if over and not (f.bounces == 1 and b.pos.z * facing > -0.7) then return end -- reaching over is only legal after it bounced here
		local d = Swing.distance(b.pos, player)
		if d > P.reach * reach or b.pos.y > P.reachHigh then return end
		local cost = Swing.comfort(b.pos, player, facing) + t * 0.15 + (if f.bounces == 0 and player.z * facing > 6 then 0.6 else 0) -- at the back, let it bounce
		if cost < bestCost then
			bestCost = cost
			local ideal = if b.pos.y > P.overhead then P.overheadSide else P.idealSide
			best = {
				time = t, ball = BallSim.clone(b), timing = 0, stretch = math.clamp((math.abs(d - ideal) - 0.3) / 0.35, 0, 1), side = 0,
				bounced = f.bounces > 0, sinceBounce = f.since, back = f.back, sideWall = f.side, short = f.short,
				behind = (b.pos.z - player.z) * facing,
			}
		end
	end
	consider(ball, 0)
	BallSim.predict(ball, P.planAhead, function(b, t, hits)
		f.since += BallSim.STEP
		for _, h in hits do Swing.note(f, h) end
		consider(b, t)
		return f.bounces > 1
	end)
	if best then best.timing = math.clamp((best.time - P.swingLead) / (P.swingWindow * window), -1, 1) end
	return best
end

-- Best place to stand for the next ball: the training ring on the floor.
-- mode: "any" easiest ball, "volley" before the bounce near the net, "air" overhead before the bounce, "glass" only after the glass,
-- "high" after the back glass and still high (bajada), "behind" played into your own glass (contrapared)
function Swing.meet(ball: BallSim.Ball, player: vector, facing: number, flight: Flight, hand: number, mode: string): (vector?, number)
	local at: vector?, when, bestCost = nil, 0, math.huge
	local f = Swing.copy(flight)
	BallSim.predict(ball, 4.5, function(b, t, hits)
		for _, h in hits do Swing.note(f, h) end
		f.since += 1 / 120
		local y, z, high = b.pos.y, b.pos.z * facing, b.pos.y > P.overhead
		local fine = z > 0.5 and z < C.halfLength + 0.3 and y > 0.35 and math.abs(b.pos.x) < C.halfWidth
		if mode == "volley" then fine = fine and f.bounces == 0 and z < 4 and not high
		elseif mode == "air" then fine = fine and f.bounces == 0 and z < 5.6 and y > 2.1 and y < 2.7 and b.vel.y < 0
		elseif mode == "glass" then fine = fine and f.bounces == 1 and (f.back or f.side) and y < 1.5
		elseif mode == "high" then fine = fine and f.bounces == 1 and f.back and y > 1.3 and not high
		elseif mode == "behind" then fine = fine and f.bounces == 1 and z > 8.1 and -b.vel.z * facing < 2 and y < 1.5
		else fine = fine and f.bounces == 1 and y < 1.5 end
		if fine then
			local gap = if high then P.overheadSide else P.idealSide
			local spot = vector.create(b.pos.x - gap * facing * hand, 0, b.pos.z + (if mode == "behind" then -0.4 else 0.25) * facing)
			if spot.z * facing < C.halfLength - 0.3 then
				local late = math.max(0, Swing.distance(spot, player) / P.speed - t)
				local cost = (if high then math.abs(y - 2.45) + 0.25 elseif mode == "high" then math.abs(y - 1.5) else math.abs(y - 0.9)) + late * 6 + t * 0.05
				if cost < bestCost then bestCost, at, when = cost, spot, t end
			end
		end
		return f.bounces > 1
	end, 1 / 120)
	return at, when
end

return Swing
