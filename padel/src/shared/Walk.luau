--!strict
-- Where feet may go: inside the cage, through the four gates, and round the outside. Metres.
local Config = require("./Config")
local C = Config.Court
local BODY = 0.25

local Walk = {}
Walk.OUT = 3.6 -- how far outside the cage a player may run

function Walk.isOut(p: vector): boolean
	return math.abs(p.x) > C.halfWidth
end

local function inGate(z: number): boolean
	local a = math.abs(z)
	return a > C.gateFrom + 0.12 and a < C.gateFrom + C.gateWidth - 0.12
end

-- One step from `p` by (dx, dz), staying on the player's own half. keepOff: smallest distance to the net.
function Walk.step(p: vector, dx: number, dz: number, side: number, keepOff: number): vector
	local x, z = p.x + dx, p.z + dz
	local out = Walk.isOut(p)
	local e = if p.x < 0 then -1 else 1
	local gate = inGate(p.z) and inGate(z)
	if not out then
		if math.abs(x) > C.halfWidth - BODY and not gate then x = math.clamp(x, -C.halfWidth + BODY, C.halfWidth - BODY) end
		if math.abs(p.x) > C.halfWidth - BODY then z = math.clamp(math.abs(z), C.gateFrom + 0.13, C.gateFrom + C.gateWidth - 0.13) * (if p.z < 0 then -1 else 1) end
		z = math.clamp(z, -C.halfLength + BODY, C.halfLength - BODY)
	else
		if math.abs(x) < C.halfWidth + BODY and not gate then x = e * (C.halfWidth + BODY) end
		x = math.clamp(x, -C.halfWidth - Walk.OUT, C.halfWidth + Walk.OUT)
		z = math.clamp(z, -C.halfLength, C.halfLength)
	end
	if z * side < keepOff then z = keepOff * side end
	return vector.create(x, 0, z)
end

-- Which way to run to reach `goal`, using the gate when it is on the other side of the wall
function Walk.route(p: vector, goal: vector, side: number): vector
	if Walk.isOut(p) == Walk.isOut(goal) then return goal end
	local e = if Walk.isOut(p) then (if p.x < 0 then -1 else 1) else (if goal.x < 0 then -1 else 1)
	local z = side * (C.gateFrom + C.gateWidth / 2)
	if math.abs(p.z - z) > 0.3 then return vector.create(e * (C.halfWidth + (if Walk.isOut(p) then 0.6 else -0.6)), 0, z) end
	return vector.create(goal.x, 0, z)
end

return Walk
