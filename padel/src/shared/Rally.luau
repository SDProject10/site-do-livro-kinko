--!strict
-- Follows one ball through a practice rally and says what just happened. Sides: 1 = the +z half, -1 = the -z half.
-- Milestone 1 needs in/out/net/double bounce. The complete FIP referee arrives in Milestone 2 and grows from here.
local BallSim = require("./BallSim")

export type State = { hitter: number, bounces: number, over: boolean, serving: boolean }
export type Verdict = { over: boolean, winner: number, reason: string }

local Rally = {}

function Rally.new(): State
	return { hitter = 0, bounces = 0, over = true, serving = false }
end

function Rally.hit(s: State, side: number)
	s.hitter, s.bounces, s.over = side, 0, false
end

local function finish(s: State, winner: number, reason: string): Verdict
	s.over = true
	return { over = true, winner = winner, reason = reason }
end

function Rally.contact(s: State, c: BallSim.Contact): Verdict?
	if s.over or s.hitter == 0 then return nil end
	local at = if c.pos.z > 0 then 1 else -1
	local mine = at == s.hitter
	if c.surface == "turf" or c.surface == "floor" then
		if mine then
			if s.bounces == 0 then return finish(s, -s.hitter, "short") end
			return finish(s, s.hitter, "back over the net")
		end
		s.bounces += 1
		if s.bounces == 1 then
			if c.surface == "floor" then return finish(s, -s.hitter, "out") end
			return { over = false, winner = 0, reason = "in" }
		end
		return finish(s, s.hitter, "second bounce")
	elseif c.surface == "glass" or c.surface == "mesh" then
		if s.bounces == 0 then
			if not mine then return finish(s, -s.hitter, "wall before bounce") end
			if c.surface == "mesh" then return finish(s, -s.hitter, "own mesh") end
		end
	end
	return nil
end

return Rally
