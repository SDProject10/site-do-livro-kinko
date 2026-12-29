--!strict
-- The serve: stand diagonally, let the ball drop, hit it after the bounce at or below the waist.
local Config = require("./Config")
local BallSim = require("./BallSim")
local C, P = Config.Court, Config.Player

export type Verdict = "good" | "let" | "fault"
export type State = { side: number, box: number, tape: boolean, bounced: boolean, verdict: Verdict?, reason: string }

local Serve = {}

-- side: +1 server on the +z half. fromRight: the first serve of each game starts on the server's right.
function Serve.stance(side: number, fromRight: boolean): vector
	return vector.create((if fromRight then 1 else -1) * side * 1.6, 0, side * (C.serviceLine + 0.55))
end

-- The box is diagonally opposite: x sign and z sign of the receiving service box.
function Serve.box(side: number, fromRight: boolean): (number, number)
	return (if fromRight then -1 else 1) * side, -side
end

function Serve.drop(player: vector, side: number, hand: number): BallSim.Ball
	return BallSim.new(vector.create(player.x + 0.45 * side * hand, 1.05, player.z - 0.3 * side), vector.create(0, -1.2, 0))
end

-- Is this contact a legal strike? Returns the fault, or nil when it is fine.
function Serve.checkStrike(ball: vector, bounced: number, player: vector, side: number, fromRight: boolean): string?
	if bounced == 0 then return "Let the ball bounce first" end
	if bounced > 1 then return "The ball bounced twice" end
	if ball.y - Config.Ball.radius > P.waist then return "Hit it at or below the waist" end
	if player.z * side < C.serviceLine then return "Stay behind the service line" end
	if ball.z * side < C.serviceLine then return "The ball crossed the service line" end
	local half = (if fromRight then 1 else -1) * side
	if ball.x * half < 0 or player.x * half < 0 then return "Stay on your side of the centre line" end
	return nil
end

function Serve.begin(side: number, fromRight: boolean): State
	return { side = side, box = Serve.box(side, fromRight), tape = false, bounced = false, verdict = nil, reason = "" }
end

function Serve.contact(s: State, c: BallSim.Contact): Verdict?
	if s.verdict then return nil end
	local function say(v: Verdict, why: string): Verdict
		s.verdict, s.reason = v, why
		return v
	end
	local over = c.pos.z * s.side < 0
	if c.surface == "tape" then
		s.tape = true
	elseif c.surface == "net" then
		return say("fault", "Net")
	elseif c.surface == "turf" or c.surface == "floor" then
		if s.bounced then return say(if s.tape then "let" else "good", if s.tape then "Net: serve again" else "Good serve") end
		local e = C.lineWidth / 2 + Config.Ball.radius -- a ball that touches the line is in
		local inBox = over and math.abs(c.pos.z) <= C.serviceLine + e and c.pos.x * s.box >= -e and math.abs(c.pos.x) <= C.halfWidth
		if not inBox then return say("fault", if over then "Outside the service box" else "Did not cross the net") end
		s.bounced = true
	elseif not s.bounced then
		return say("fault", "Wall before the bounce")
	elseif c.surface == "mesh" then
		return say("fault", "Touched the mesh")
	else
		return say(if s.tape then "let" else "good", if s.tape then "Net: serve again" else "Good serve")
	end
	return nil
end

return Serve
