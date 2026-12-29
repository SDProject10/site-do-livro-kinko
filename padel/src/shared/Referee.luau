--!strict
-- The umpire of one point, following the FIP rules in force from 1 January 2026.
-- It never looks at the picture: it is told what the ball and the players touched, and answers with a verdict.
-- side: +1 is the half where z > 0, -1 the half where z < 0.
local Config = require("./Config")
local C = Config.Court
local TOUCH = C.lineWidth / 2 + Config.Ball.radius -- a ball that touches the line is in

export type Verdict = { kind: string, winner: number, reason: string } -- kind: "point", "fault" or "let". winner is a side.
export type State = {
	serving: boolean, -- the serve has been hit and not yet returned
	server: number, box: number, -- side of the server; x sign of the box it must land in
	hitter: number, -- side that hit last
	bounces: number, -- on the ground since that hit
	tape: boolean, -- the serve clipped the net
	outside: boolean, -- is play outside the cage allowed on this court?
	over: boolean,
}
export type Touch = { surface: string, name: string, pos: vector }

local Referee = {}

-- reasons are keys; the words for each language live in Words
function Referee.serve(side: number, fromRight: boolean, outside: boolean): State
	return { serving = true, server = side, box = (if fromRight then -1 else 1) * side, hitter = side, bounces = 0, tape = false, outside = outside, over = false }
end

function Referee.rally(hitter: number, outside: boolean): State
	return { serving = false, server = hitter, box = 0, hitter = hitter, bounces = 0, tape = false, outside = outside, over = false }
end

function Referee.copy(s: State): State
	return { serving = s.serving, server = s.server, box = s.box, hitter = s.hitter, bounces = s.bounces, tape = s.tape, outside = s.outside, over = s.over }
end

local function point(s: State, winner: number, reason: string): Verdict
	s.over = true
	return { kind = "point", winner = winner, reason = reason }
end
local function fault(s: State, reason: string): Verdict
	s.over = true
	return { kind = "fault", winner = 0, reason = reason }
end
local function let(s: State): Verdict
	s.over = true
	return { kind = "let", winner = 0, reason = "let" }
end

-- Is this a legal serve strike? nil when it is, otherwise the reason of the fault.
function Referee.strikeServe(ball: vector, bounced: number, player: vector, side: number, fromRight: boolean, waist: number): string?
	if bounced == 0 then return "serveNoBounce" end
	if bounced > 1 then return "serveTwice" end
	if ball.y - Config.Ball.radius > waist then return "serveHigh" end
	-- at least one foot behind the line: the feet are about 0.2 m around the middle of the body
	if player.z * side + 0.2 < C.serviceLine then return "serveFoot" end
	if ball.z * side < C.serviceLine then return "serveCross" end
	local half = (if fromRight then 1 else -1) * side
	if ball.x * half < 0 or player.x * half < 0 then return "serveCentre" end
	return nil
end

-- A racket met the ball. `side`: who swung. `receiver`: is this the player who must return the serve?
-- `outsideCage`: the player stands outside the court.
function Referee.racket(s: State, side: number, ball: vector, receiver: boolean, outsideCage: boolean): Verdict?
	if s.over then return nil end
	if side == s.hitter then return point(s, -side, "doubleHit") end
	if s.serving then
		if s.tape and s.bounces > 0 then return let(s) end
		if s.bounces == 0 then return point(s, s.server, "returnVolley") end
		if not receiver then return point(s, s.server, "wrongReceiver") end
	end
	-- a ball still on the other side may only be touched if it already bounced here and came back over the net
	if ball.z * side < 0 and s.bounces == 0 then return point(s, -side, "reachOver") end
	if outsideCage and not s.outside then return point(s, -side, "outsideNotAllowed") end
	s.serving, s.hitter, s.bounces, s.tape = false, side, 0, false
	return nil
end

-- The ball touched the ground, a wall or the net.
function Referee.ball(s: State, c: Touch): Verdict?
	if s.over then return nil end
	local side = if c.pos.z > 0 then 1 else -1
	local mine = side == s.hitter
	local ground = c.surface == "turf" or c.surface == "floor"
	if c.surface == "tape" then
		if s.serving and s.bounces == 0 then s.tape = true end
		return nil
	end
	if s.serving then
		if s.bounces > 0 then
			if c.surface == "mesh" then return fault(s, "serveMesh") end
			if s.tape then return let(s) end
			if ground then return point(s, s.server, "ace") end
			return nil
		end
		if c.surface == "net" then return fault(s, "serveNet") end
		if not ground then return fault(s, "serveWall") end
		local inBox = not mine and c.surface == "turf" and math.abs(c.pos.z) <= C.serviceLine + TOUCH and c.pos.x * s.box >= -TOUCH
		if not inBox then return fault(s, if mine then "serveShort" else "serveOut") end
		s.bounces = 1
		return nil
	end
	if s.bounces == 0 then
		if ground then
			if mine then return point(s, -s.hitter, if c.surface == "floor" then "out" else "ownGround") end
			if c.surface == "floor" then return point(s, -s.hitter, "out") end
			s.bounces = 1
			return nil
		end
		if c.surface == "net" then return nil end
		if not mine then return point(s, -s.hitter, "wallFirst") end
		if c.surface == "mesh" then return point(s, -s.hitter, "ownMesh") end
		return nil -- off your own glass and over: allowed
	end
	if c.surface == "net" then return nil end
	if mine then return point(s, s.hitter, "cameBack") end
	if ground then return point(s, s.hitter, if c.surface == "floor" then "outOfReach" else "secondBounce") end
	return nil
end

-- The ball left the cage after a good bounce. Without out-of-court play that ends the point.
function Referee.left(s: State): Verdict?
	if s.over or s.outside or s.bounces == 0 then return nil end
	return point(s, s.hitter, "outOfCourt")
end

-- The ball touched a player, their clothes or anything they carry (not the racket face).
function Referee.body(s: State, side: number): Verdict?
	if s.over then return nil end
	if s.serving and s.tape then return let(s) end
	return point(s, -side, "body")
end

function Referee.netTouch(s: State, side: number): Verdict?
	if s.over then return nil end
	return point(s, -side, "netTouch")
end

function Referee.droppedRacket(s: State, side: number): Verdict?
	if s.over then return nil end
	return point(s, -side, "racketDropped")
end

-- The ball split, something entered the court, or the receiver was not ready.
function Referee.interrupted(s: State): Verdict?
	if s.over then return nil end
	return let(s)
end

return Referee
