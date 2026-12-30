--!strict
-- How the body plays each shot, as numbers. The first-person arms, the other players and the browser version all read this.
-- Space: origin at the eyes, x towards the racket hand, y up, z towards the back (forward is negative). Metres and radians.
-- side is +1 for the racket-hand side of the body and -1 for the backhand side; x values are mirrored by it.
local Moves = {}

export type Move = {
	back: vector, backTip: vector, -- where the racket is taken, and where its tip points
	meetTip: vector, open: number, -- at contact: tip direction, and how much the face looks up (+ slice) or down (- topspin)
	thru: vector, thruTip: vector, follow: number, -- end of the swing, seconds to get there
	twist: number, unwind: number, lean: number, crouch: number, jump: number, -- shoulders before and after, forward lean, knees, leap
	off: string, -- the other hand: "throat" holds the racket's throat, "point" points at the ball, "balance" spreads out
}
export type Pose = { at: vector, tip: vector, look: vector, twist: number, lean: number, crouch: number, jump: number, off: string, reach: number }
local v = vector.create

local function move(back: vector, backTip: vector, meetTip: vector, open: number, thru: vector, thruTip: vector, follow: number, twist: number, unwind: number, lean: number, crouch: number, jump: number, off: string): Move
	return { back = back, backTip = backTip, meetTip = meetTip, open = open, thru = thru, thruTip = thruTip, follow = follow, twist = twist, unwind = unwind, lean = lean, crouch = crouch, jump = jump, off = off }
end

Moves.list = {
	-- the serve: sideways stance, low, slice under and forward
	serveFlat = move(v(0.55, -0.5, 0.2), v(0.7, 0.5, 0.5), v(1, -0.25, -0.1), 0.02, v(-0.15, 0, -0.75), v(-0.5, 0.8, -0.3), 0.32, 0.7, -0.35, 0.15, 0.35, 0, "balance"),
	serveSlice = move(v(0.5, -0.25, 0.25), v(0.5, 0.85, 0.3), v(1, -0.1, -0.1), 0.3, v(-0.2, -0.55, -0.65), v(-0.5, 0.35, -0.7), 0.34, 0.8, -0.3, 0.2, 0.4, 0, "balance"),
	-- ground strokes: short take-back, long finish
	forehand = move(v(0.65, -0.5, 0.18), v(0.75, 0.35, 0.55), v(1, 0.05, -0.15), -0.08, v(-0.4, 0.05, -0.5), v(-0.6, 0.75, 0.1), 0.3, 0.75, -0.45, 0.12, 0.3, 0, "point"),
	backhand = move(v(0.6, -0.45, 0.15), v(0.75, 0.5, 0.45), v(1, 0.05, -0.15), 0, v(-0.45, 0, -0.45), v(-0.7, 0.65, 0), 0.3, 0.85, -0.35, 0.12, 0.3, 0, "throat"),
	slice = move(v(0.5, -0.1, 0.1), v(0.35, 0.95, 0.25), v(0.95, 0.15, -0.1), 0.35, v(-0.2, -0.45, -0.75), v(-0.35, 0.6, -0.7), 0.34, 0.65, -0.2, 0.15, 0.25, 0, "throat"),
	["return"] = move(v(0.5, -0.45, 0.05), v(0.7, 0.55, 0.35), v(1, 0.1, -0.15), 0.05, v(-0.25, -0.05, -0.7), v(-0.5, 0.8, -0.3), 0.26, 0.5, -0.3, 0.15, 0.35, 0, "throat"),
	-- the net: racket up, step in, almost no swing
	volley = move(v(0.48, -0.12, -0.25), v(0.35, 0.9, 0.15), v(0.75, 0.55, -0.15), 0.2, v(0.05, -0.35, -0.85), v(0.1, 0.75, -0.6), 0.24, 0.35, -0.1, 0.18, 0.2, 0, "throat"),
	block = move(v(0.38, -0.22, -0.4), v(0.3, 0.92, 0), v(0.7, 0.65, -0.1), 0.12, v(0.25, -0.28, -0.7), v(0.4, 0.85, -0.2), 0.18, 0.15, 0, 0.1, 0.25, 0, "throat"),
	half = move(v(0.5, -0.8, -0.05), v(0.85, -0.2, 0.3), v(0.95, -0.35, -0.1), -0.05, v(0, -0.45, -0.75), v(0.2, 0.5, -0.8), 0.25, 0.4, -0.15, 0.3, 0.75, 0, "balance"),
	-- touch and height
	lob = move(v(0.5, -0.75, 0.1), v(0.8, -0.1, 0.5), v(0.95, -0.15, -0.2), 0.75, v(-0.1, 0.3, -0.55), v(-0.25, 0.95, 0), 0.42, 0.5, -0.25, 0.05, 0.55, 0, "balance"),
	chiquita = move(v(0.5, -0.55, 0), v(0.8, 0.2, 0.35), v(1, -0.05, -0.15), 0, v(-0.05, -0.2, -0.75), v(-0.1, 0.75, -0.6), 0.32, 0.45, -0.2, 0.2, 0.5, 0, "balance"),
	drop = move(v(0.42, -0.1, -0.3), v(0.3, 0.95, 0.1), v(0.8, 0.5, -0.1), 0.55, v(0.3, -0.35, -0.6), v(0.55, 0.4, -0.7), 0.24, 0.3, 0.1, 0.15, 0.3, 0, "balance"),
	counterDrop = move(v(0.45, -0.75, -0.2), v(0.85, -0.1, -0.2), v(0.9, -0.3, -0.3), 0.6, v(0.2, -0.4, -0.75), v(0.4, 0.5, -0.75), 0.26, 0.25, 0, 0.35, 0.7, 0, "balance"),
	-- after the glass: wait low, meet it in front
	backExit = move(v(0.62, -0.6, 0.2), v(0.8, 0.1, 0.55), v(1, -0.05, -0.15), 0, v(-0.4, 0.05, -0.55), v(-0.6, 0.75, 0), 0.32, 0.95, -0.4, 0.15, 0.5, 0, "point"),
	sideExit = move(v(0.55, -0.55, 0.15), v(0.8, 0.25, 0.45), v(1, 0, -0.15), 0.05, v(-0.3, 0, -0.6), v(-0.55, 0.8, -0.1), 0.3, 0.8, -0.35, 0.15, 0.45, 0, "balance"),
	doubleExit = move(v(0.55, -0.65, 0.2), v(0.85, 0, 0.5), v(1, -0.1, -0.15), 0.1, v(-0.25, -0.05, -0.65), v(-0.5, 0.8, -0.2), 0.32, 1.05, -0.3, 0.18, 0.55, 0, "balance"),
	bajada = move(v(0.5, 0.2, 0.2), v(0.4, 0.9, 0.4), v(0.85, 0.5, -0.1), -0.12, v(-0.4, -0.5, -0.5), v(-0.6, 0.1, -0.7), 0.3, 1, -0.5, 0.2, 0.15, 0.05, "point"),
	contrapared = move(v(0.45, -0.7, -0.4), v(0.8, -0.2, -0.5), v(0.95, -0.2, 0.2), 0.5, v(0.1, 0.15, 0.6), v(0, 0.9, 0.45), 0.34, 1.9, 2.3, 0.1, 0.55, 0, "balance"),
	-- over the head
	bandeja = move(v(0.4, 0.12, 0.2), v(0.25, 0.95, 0.35), v(0.5, 0.85, -0.05), 0.22, v(0.1, -0.35, -0.75), v(-0.15, 0.35, -0.95), 0.36, 0.95, -0.15, 0.08, 0.1, 0, "point"),
	vibora = move(v(0.45, 0.05, 0.25), v(0.45, 0.85, 0.45), v(0.85, 0.55, -0.05), 0.08, v(-0.45, -0.35, -0.5), v(-0.8, 0.05, -0.6), 0.26, 1.1, -0.45, 0.12, 0.15, 0.05, "point"),
	rulo = move(v(0.2, 0.1, 0.3), v(0.1, 0.9, 0.5), v(0.1, 0.98, 0), 0, v(0.55, -0.15, -0.6), v(0.8, 0.3, -0.5), 0.3, 0.9, 0.1, 0.1, 0.1, 0.05, "point"),
	smash = move(v(0.3, 0.05, 0.4), v(0.15, -0.6, 0.8), v(0.15, 0.98, -0.05), -0.16, v(-0.3, -0.65, -0.5), v(-0.3, -0.7, -0.6), 0.24, 1, -0.5, 0.25, 0.1, 0.22, "point"),
	kick = move(v(0.22, 0, 0.42), v(0.1, -0.7, 0.7), v(0.05, 1, 0.05), -0.1, v(0.1, -0.7, -0.5), v(0.3, -0.8, -0.4), 0.22, 1.05, -0.45, 0.3, 0.1, 0.3, "point"),
	x3 = move(v(0.22, 0, 0.42), v(0.1, -0.7, 0.7), v(0.2, 0.98, 0.05), -0.1, v(0.3, -0.65, -0.55), v(0.5, -0.7, -0.4), 0.22, 1.15, -0.55, 0.3, 0.1, 0.34, "point"),
	x4 = move(v(0.28, 0.05, 0.45), v(0.1, -0.75, 0.65), v(0.05, 1, 0), -0.2, v(-0.25, -0.75, -0.5), v(-0.3, -0.8, -0.5), 0.2, 1.05, -0.6, 0.35, 0.1, 0.4, "point"),
	-- running outside the cage, scooping it back
	recovery = move(v(0.6, -0.8, 0), v(0.9, -0.1, 0.4), v(1, -0.1, -0.2), 0.6, v(-0.05, 0.2, -0.65), v(-0.1, 0.95, -0.2), 0.4, 0.4, -0.2, 0.25, 0.45, 0, "balance"),
} :: { [string]: Move }

local READY_AT, READY_TIP, READY_LOOK = v(0.16, -0.36, -0.55), v(-0.45, 0.8, -0.3), v(-0.35, 0, -1)

local function mix(a: vector, b: vector, t: number): vector return a + (b - a) * t end
local function n(a: vector): vector return vector.normalize(a) end

function Moves.ready(breath: number): Pose
	return { at = READY_AT + v(0, 0.008 * math.sin(breath * 2.2), 0), tip = n(READY_TIP), look = n(READY_LOOK), twist = 0, lean = 0.12, crouch = 0.18, jump = 0, off = "throat", reach = 0 }
end

-- after a point that deserves it. The free hand has two more places: "up" and "hang"
function Moves.mood(name: string, clock: number): Pose
	if name == "joy" then
		local hop = math.abs(math.sin(clock * 6.2))
		return { at = v(0.3, 0.2 + 0.07 * math.sin(clock * 12.4), -0.14), tip = n(v(0.12, 1, -0.1)), look = n(v(-0.25, 0, -1)), twist = 0.22 * math.sin(clock * 3.1), lean = -0.08, crouch = 0.3 - 0.25 * hop, jump = 0.3 * hop, off = "up", reach = 0 }
	end
	return { at = v(0.29, -0.8, -0.1 + 0.02 * math.sin(clock * 1.6)), tip = n(v(0.12, -0.8, -0.6)), look = n(v(-1, 0, -0.15)), twist = 0.06 * math.sin(clock * 1.1), lean = 0.34, crouch = 0.14, jump = 0, off = "hang", reach = 0 }
end

-- the button is held: 0..1. The body turns and the racket goes back.
function Moves.prepare(name: string, side: number, amount: number, breath: number): Pose
	local r, s = Moves.ready(breath), Moves.list[name]
	local t = amount * amount * (3 - 2 * amount)
	return {
		at = mix(r.at, v(s.back.x * side, s.back.y, s.back.z), t), tip = n(mix(r.tip, v(s.backTip.x * side, s.backTip.y, s.backTip.z), t)), look = n(mix(r.look, v(side, 0.05, -0.5), t)),
		twist = s.twist * side * t, lean = r.lean + (s.lean * 0.5 - r.lean) * t, crouch = r.crouch + (s.crouch - r.crouch) * t, jump = 0, off = if t > 0.5 then s.off else "throat", reach = 0,
	}
end

-- u: 0 start of the swing, 1 contact, 2 end of the follow-through, 3 back to ready. ball: contact point in the same space as above.
function Moves.swing(name: string, side: number, u: number, ball: vector): Pose
	local s = Moves.list[name]
	local back, backTip, thru, thruTip = v(s.back.x * side, s.back.y, s.back.z), v(s.backTip.x * side, s.backTip.y, s.backTip.z), v(s.thru.x * side, s.thru.y, s.thru.z), v(s.thruTip.x * side, s.thruTip.y, s.thruTip.z)
	local meetTip = v(s.meetTip.x * side, s.meetTip.y, s.meetTip.z)
	local turned = name == "contrapared"
	local face = v(-0.1 * side, s.open, if turned then 1 else -1)
	if u < 1 then
		local t = u * u -- slow start, fast at the ball
		return { at = mix(back, ball, t), tip = n(mix(backTip, meetTip, t)), look = n(mix(v(side, 0.05, if turned then 0.3 else -0.5), face, t)), twist = s.twist * side * (1 - t) + s.unwind * 0.3 * side * t, lean = s.lean * t, crouch = s.crouch, jump = s.jump * math.sin(math.min(1, u) * math.pi / 2), off = s.off, reach = t }
	elseif u < 2 then
		local t = 1 - (2 - u) * (2 - u)
		return { at = mix(ball, thru, t), tip = n(mix(meetTip, thruTip, t)), look = n(mix(face, v(-side, face.y - 0.1, face.z * 0.5), t)), twist = s.unwind * side * (0.3 + 0.7 * t), lean = s.lean, crouch = s.crouch * (1 - 0.4 * t), jump = s.jump * (1 - t), off = s.off, reach = 1 - t }
	end
	local t = math.min(1, u - 2)
	local r = Moves.ready(0)
	t = t * t * (3 - 2 * t)
	return { at = mix(thru, r.at, t), tip = n(mix(thruTip, r.tip, t)), look = n(mix(v(-side, face.y - 0.1, -0.5), r.look, t)), twist = s.unwind * side * (1 - t), lean = s.lean + (r.lean - s.lean) * t, crouch = s.crouch * 0.6 + (r.crouch - s.crouch * 0.6) * t, jump = 0, off = "throat", reach = 0 }
end

-- Legs. phase grows with distance run; pace 0..1. Angles in radians: hips forward/back, knees bent. crouch 0..1 bends both.
function Moves.legs(phase: number, pace: number, crouch: number): (number, number, number, number, number)
	local a, b = math.sin(phase), math.sin(phase + math.pi)
	local bend = crouch * 0.9
	local hipA, hipB = a * 0.75 * pace + bend * 0.55, b * 0.75 * pace + bend * 0.55
	local kneeA, kneeB = math.max(0, math.cos(phase)) * 1.15 * pace + bend, math.max(0, math.cos(phase + math.pi)) * 1.15 * pace + bend
	return hipA, kneeA, hipB, kneeB, math.abs(math.cos(phase)) * 0.035 * pace
end

return Moves
