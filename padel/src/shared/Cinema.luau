--!strict
-- The film crew: camera paths for the menu, the walk-in before a match, slow-motion replays and the winners, and the tape that the
-- replays are played from. Metres and seconds. Both versions of the game use it, so both show the same film.
local Cinema = {}
local v = vector.create

export type Shot = { eye: vector, at: vector, fov: number, open: number, focus: number } -- open: 0 all sharp .. 1 soft background

Cinema.INTRO = 6.8
Cinema.REPLAY = 4.4 -- the longest a replay takes
Cinema.HOLD = 1.35 -- everybody sees the real point first
Cinema.WIN = 5.5

local function ease(t: number): number
	local k = math.clamp(t, 0, 1)
	return k * k * (3 - 2 * k)
end
local function shot(eye: vector, at: vector, fov: number, open: number, focus: number?): Shot
	return { eye = eye, at = at, fov = fov, open = open, focus = focus or vector.magnitude(at - eye) }
end
local function glide(a: vector, b: vector, atA: vector, atB: vector, t: number, fov: number, open: number, focus: number?): Shot
	local k = ease(t) * 0.35 + math.clamp(t, 0, 1) * 0.65 -- never quite still, never sudden
	return shot(a + (b - a) * k, atA + (atB - atA) * k, fov, open, focus)
end

local ENTER: { [string]: { vector } } = {
	club = { v(-13, 6.4, 14.5), v(-8.6, 4.2, 12.4), v(1, 1.4, -4), v(0, 0.9, -1) },
	sunset = { v(10.5, 1.9, 15), v(6.4, 4.9, 13.6), v(-3, 3, -14), v(-0.5, 1, -2) },
	rooftop = { v(-9.5, 6.8, 14.6), v(-4.4, 4.6, 13.4), v(2, 5, -16), v(0, 1.2, -3) },
	arena = { v(-7.4, 6.6, 15), v(-2.4, 4.2, 12.6), v(1, 2.6, -8), v(0, 1, -2) },
}

-- three cuts: the place, the net close to the turf, a player on the other side. side: where you stand (+1 or -1), who: that player's place
function Cinema.intro(venue: string, t: number, side: number, who: vector?): Shot
	if t < 2.6 then
		local e = ENTER[venue] or ENTER.club
		return glide(e[1], e[2], e[3], e[4], t / 2.6, 52, 0)
	elseif t < 4.6 then return glide(v(-3.9, 0.3, 1.5 * side), v(-1.5, 0.52, 2.2 * side), v(0.6, 0.75, -1.4 * side), v(1.6, 0.8, -1.6 * side), (t - 2.6) / 2, 44, 0.9, 3.2) end
	local p = who or v(1.5, 0, -7 * side)
	local z = if math.abs(p.z) < 4.6 then p.z + side * 1.2 else p.z + side * 2.9 -- in front of them, on their half of the court
	local s = if p.x > 0 then -1 else 1
	return glide(v(p.x + s * 1.9, 1.0, z), v(p.x + s * 0.9, 1.2, z), v(p.x, 1.25, p.z), v(p.x, 1.35, p.z), (t - 4.6) / 2.2, 40, 0.9)
end

-- behind the menu: long quiet shots. Returns the shot and how dark the cut between two shots is (0..1)
function Cinema.menu(t: number): (Shot, number)
	local LONG = 13
	local n, u = (t // LONG) % 4, (t % LONG) / LONG
	local dark = math.max(0, 1 - math.min(t % LONG, LONG - t % LONG) / 0.5)
	if n == 0 then return shot(v(math.sin(u * 1.6 - 0.8) * 3.6, 4.3, 13.2), v(0, 0.4, 0), 48, 0), dark
	elseif n == 1 then return glide(v(-3.6, 0.55, 5.8), v(-1.2, 0.85, 6.4), v(1.5, 1, -3), v(0.4, 1, -3), u, 46, 0.35, 7), dark
	elseif n == 2 then return glide(v(4.3, 1.9, 9.2), v(4.2, 2.3, 7.4), v(-1.6, 0.9, 0), v(-1.2, 0.9, -2.5), u, 50, 0.25, 9), dark end
	return glide(v(-4.4, 5.6, -12.6), v(3.8, 4.4, -12.9), v(0, 0.2, 1), v(0, 0.4, 0.5), u, 46, 0), dark
end

-- the winners: a slow half circle at chest height. centre: between them, side: their half of the court
function Cinema.win(t: number, centre: vector, side: number): Shot
	local a = (t * 0.2 - 0.55) + (if side > 0 then math.pi else 0)
	local far = 4.1 - ease(t / 5) * 0.8
	local eye = v(math.clamp(centre.x + math.sin(a) * far, -4.6, 4.6), 0.95 + t * 0.09, math.clamp(centre.z + math.cos(a) * far, -9.6, 9.6))
	return shot(eye, v(centre.x, 1.25, centre.z), 44, 0.8)
end

-- ---- replays
local WORTH = { x3 = true, x4 = true, contrapared = true, recovery = true, bajada = true, kick = true, vibora = true, counterDrop = true }
-- since: points since the last replay. Rare enough to stay special
function Cinema.great(name: string, shots: number, winner: boolean, since: number): boolean
	return since >= 2 and shots >= 2 and ((winner and WORTH[name] == true) or shots >= 11 or (winner and shots >= 7) or (winner and since >= 6 and shots >= 4))
end

-- the tape: what was drawn, frame by frame. row: anything the drawing side needs. events: what happened in this frame
function Cinema.tape(): any return { rows = {}, first = 1, last = 0, t = 0, hits = {} } end
function Cinema.record(tape: any, dt: number, row: any)
	tape.t += dt
	row.t = tape.t
	tape.last += 1
	tape.rows[tape.last] = row
	while tape.first < tape.last and tape.rows[tape.first].t < tape.t - 7 do
		tape.rows[tape.first] = nil
		tape.first += 1
	end
end
function Cinema.hit(tape: any, by: number, pos: vector)
	table.insert(tape.hits, { t = tape.t, by = by, pos = pos })
	if #tape.hits > 6 then table.remove(tape.hits, 1) end
end

-- starts a replay of the last hit on the tape, or nil when there is nothing worth showing
function Cinema.start(tape: any): any
	local h = tape.hits[#tape.hits]
	if not h or tape.last - tape.first < 10 then return nil end
	local from = math.max(tape.rows[tape.first].t, h.t - 0.95)
	local at = tape.first
	while at < tape.last and tape.rows[at].t < from do at += 1 end
	local side = if h.pos.z >= 0 then 1 else -1
	return { tape = tape, at = at, t = from, till = math.min(tape.t, h.t + 0.95), hit = h.t, by = h.by, spot = h.pos, side = side, look = h.pos, x = if h.pos.x > 0 then -3.9 else 3.9, clock = 0, done = false }
end

function Cinema.pace(r: any): number
	local d = r.t - r.hit
	if d < -0.16 then return 0.72 elseif d < 0.16 then return 0.19 end
	return 0.5
end

-- moves the replay on. Returns the row to draw, the next one, how far between them, and the rows passed since the last call
function Cinema.play(r: any, dt: number): (any, any, number, { any })
	r.clock += dt
	r.t = math.min(r.till, r.t + dt * Cinema.pace(r))
	local rows, passed = r.tape.rows, {}
	while r.at < r.tape.last and rows[r.at + 1].t <= r.t do
		r.at += 1
		table.insert(passed, rows[r.at])
	end
	r.done = r.t >= r.till or r.clock > Cinema.REPLAY
	local a, b = rows[r.at], rows[math.min(r.at + 1, r.tape.last)]
	return a, b, math.clamp((r.t - a.t) / math.max(b.t - a.t, 0.001), 0, 1), passed
end

-- low in the corner the ball flies to: the hitter fills the picture, then the ball comes at you. ball: where it is now
function Cinema.watch(r: any, dt: number, ball: vector?): Shot
	local before = r.t < r.hit + 0.05
	local body = v(r.spot.x, math.max(1, r.spot.y * 0.6), r.spot.z)
	local goal = if before or not ball then body + ((ball or body) - body) * 0.3 else body + (ball - body) * 0.72
	r.look += (goal - r.look) * (1 - math.exp(-dt * (if before then 6 else 9)))
	local eye = v(r.x + r.clock * 0.08 * (if r.x > 0 then -1 else 1), 1.05 + r.clock * 0.07, -r.side * (if math.abs(r.spot.z) < 4 then 7.6 else 4.4))
	local far = vector.magnitude(body - eye)
	return shot(eye, r.look, math.clamp(330 / far, 26, 52), 0.7, if before then far else vector.magnitude(r.look - eye))
end

return Cinema
