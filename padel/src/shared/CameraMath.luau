--!strict
-- The hard part of first-person padel: following a ball that goes behind you. Pure maths, so it can be tested.
-- Yaw 0 looks at the net from the +z side (towards -z). Positive yaw turns left. Radians.
local CameraMath = {}

export type Comfort = { strength: number, maxSpeed: number, limit: number }
-- strength: how much of the way to the ball the view turns. maxSpeed: rad/s. limit: furthest turn from the net.
CameraMath.modes = {
	Full = { strength = 1, maxSpeed = 7.5, limit = math.pi },
	Soft = { strength = 0.75, maxSpeed = 4, limit = math.rad(125) },
	Off = { strength = 0, maxSpeed = 4, limit = math.pi },
} :: { [string]: Comfort }
CameraMath.order = { "Full", "Soft", "Off" }

function CameraMath.wrap(a: number): number
	return (a + math.pi) % (2 * math.pi) - math.pi
end

-- a spring without overshoot; never faster than maxSpeed
function CameraMath.damp(now: number, goal: number, vel: number, time: number, maxSpeed: number, dt: number): (number, number)
	local w = 2 / math.max(time, 1e-3)
	local x = w * dt
	local decay = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x)
	local gap = math.clamp(now - goal, -maxSpeed * time, maxSpeed * time)
	local aim = now - gap
	local temp = (vel + w * gap) * dt
	local out = aim + (gap + temp) * decay
	return out, (vel - w * temp) * decay
end

function CameraMath.angles(eye: vector, at: vector): (number, number)
	local d = at - eye
	local flat = math.sqrt(d.x * d.x + d.z * d.z)
	return math.atan2(-d.x, -d.z), math.atan2(d.y, math.max(flat, 0.35))
end

-- Where the view should point. `was` is the present yaw: close to straight behind, keep turning the same way
-- instead of flipping from one shoulder to the other.
function CameraMath.goal(eye: vector, ball: vector, mode: Comfort, was: number): (number, number)
	local yaw, pitch = CameraMath.angles(eye, ball)
	if math.abs(yaw) > math.rad(140) and yaw * was < 0 and math.abs(was) > math.rad(40) then
		yaw += if was > 0 then 2 * math.pi else -2 * math.pi
	end
	yaw = math.clamp(yaw * mode.strength, -mode.limit - 0.7, mode.limit + 0.7)
	return yaw, math.clamp(pitch * mode.strength * 0.8, math.rad(-50), math.rad(60))
end

return CameraMath
