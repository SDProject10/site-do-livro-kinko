--!strict
-- The training programme as data. Texts are in Words, under "d_<id>" (name) and "h_<id>" (what to do).
-- kind: "shot" play the fed ball, "serve", "read" the ball disappears and you go where it will be, "decide" choose the shot,
-- "place" stand in the right spot, "endless" until three misses, "rally" keep it going with a partner.
export type Drill = {
	id: string, group: string, kind: string, skill: string, level: number, balls: number,
	from: { number }, target: { number }, jitter: { number }, speed: number, top: number, clear: number, mirror: boolean,
	stand: { number }, want: { string }, zone: { number }, walls: { string }, -- zone: x0, x1 (mirrored with the ball), depth0, depth1 on the far side
	serve: boolean,
}

local function d(id: string, group: string, kind: string, skill: string, level: number, balls: number, o: any): Drill
	return {
		id = id, group = group, kind = kind, skill = skill, level = level, balls = balls, from = o.from or { 0, 1, -7 }, target = o.target or { 1.2, 6.3 }, jitter = o.jitter or { 0.8, 0.3 },
		speed = o.speed or 11, top = o.top or 0, clear = o.clear or 0.4, mirror = o.mirror ~= false, stand = o.stand or { 0.6, 7.2 }, want = o.want or {}, zone = o.zone or {}, walls = o.walls or {}, serve = o.serve == true,
	}
end

local Drills = {}
local BACK, SIDE = "BackGlass", "SideGlass"
Drills.list = {
	-- reading the glass
	d("back", "glass", "shot", "glass", 1, 10, { from = { 0, 1.2, -7 }, target = { 1.4, 7.6 }, jitter = { 1.2, 0.3 }, speed = 13, top = -20, walls = { BACK }, want = { "backExit", "bajada", "doubleExit" }, zone = { -5, 5, 5, 10 } }),
	d("side", "glass", "shot", "glass", 1, 10, { from = { -3.2, 1.1, -6 }, target = { 4, 6.9 }, jitter = { 0.15, 0.2 }, speed = 13, clear = 0.35, walls = { SIDE }, want = { "sideExit", "doubleExit" }, zone = { -5, 5, 5, 10 } }),
	d("corner", "glass", "shot", "glass", 2, 10, { from = { -3.4, 1.2, -6 }, target = { 3.7, 7 }, jitter = { 0.15, 0.15 }, speed = 15, clear = 0.3, walls = { SIDE, BACK }, want = { "doubleExit", "backExit", "bajada" }, zone = { -5, 5, 4, 10 } }),
	d("bajada", "glass", "shot", "glass", 3, 8, { from = { 0, 0.9, -6.5 }, target = { 1.2, 6.9 }, jitter = { 1.2, 0.2 }, speed = 8.6, top = 60, clear = 3, walls = { BACK }, want = { "bajada" }, zone = { -5, 5, 5, 10 }, stand = { 0.6, 7 } }),
	d("contrapared", "glass", "shot", "glass", 4, 8, { from = { 0, 0.9, -6 }, target = { 0.6, 9.1 }, jitter = { 1, 0.1 }, speed = 6.6, top = -40, clear = 2.2, want = { "contrapared" }, stand = { 0.2, 8.6 } }),
	-- the net
	d("volley", "net", "shot", "net", 1, 10, { target = { 0.8, 7.4 }, speed = 14, clear = 0.32, want = { "volley", "block" }, zone = { 1.5, 5, 6, 10 }, stand = { 0, 2.6 } }),
	d("dropvolley", "net", "shot", "net", 3, 8, { target = { 0.7, 6.8 }, speed = 13, clear = 0.32, want = { "drop" }, zone = { -5, 5, 0, 3.6 }, stand = { 0, 2.4 } }),
	d("reflex", "net", "endless", "reflex", 1, 0, { target = { 0, 7 }, jitter = { 2, 0.8 }, speed = 11, clear = 0.34, want = { "volley", "block" }, stand = { 0, 2.6 } }),
	-- overhead
	d("bandeja", "air", "shot", "air", 1, 8, { from = { 0, 0.9, -6.5 }, target = { 0.8, 6.4 }, jitter = { 1, 0.3 }, speed = 6.6, clear = 2.4, want = { "bandeja" }, zone = { -5, 5, 6.5, 10 }, stand = { 0.4, 3.4 } }),
	d("vibora", "air", "shot", "air", 3, 8, { from = { 0, 0.9, -6.5 }, target = { 0.8, 6.4 }, jitter = { 1, 0.3 }, speed = 6.6, clear = 2.4, want = { "vibora" }, zone = { -5, 5, 5.5, 10 }, stand = { 0.4, 3.8 } }),
	d("smash", "air", "shot", "air", 2, 8, { from = { 0, 0.9, -6.5 }, target = { 0.6, 4.4 }, jitter = { 1, 0.2 }, speed = 5.8, clear = 2.4, want = { "smash", "kick", "x3", "x4" }, stand = { 0.2, 2.6 } }),
	-- defence and tactics
	d("lob", "tactic", "shot", "lob", 1, 8, { from = { 0, 1, -3 }, target = { 1, 6.6 }, jitter = { 1.4, 0.4 }, speed = 10, clear = 0.3, want = { "lob" }, zone = { -5, 5, 6.5, 10 } }),
	d("chiquita", "tactic", "shot", "lob", 2, 8, { from = { 0, 1, -3 }, target = { 1, 6.4 }, jitter = { 1.4, 0.4 }, speed = 10, clear = 0.3, want = { "chiquita" }, zone = { -5, 5, 1.5, 4.8 } }),
	d("return", "tactic", "shot", "serve", 1, 8, { from = { -1.2, 0.8, -7.4 }, target = { 2.4, 5.2 }, jitter = { 1, 0.4 }, speed = 14, top = -20, clear = 0.12, stand = { 2.6, 8 }, serve = true, mirror = true, zone = { -5, 5, 5, 10 } }),
	d("serve", "tactic", "serve", "serve", 1, 8, { zone = { 2.6, 5, 3.5, 7 } }),
	-- the head
	d("read1", "head", "read", "read", 1, 8, { from = { 0, 1.2, -7 }, target = { 1.2, 7.5 }, jitter = { 1.8, 0.5 }, speed = 13, top = -20, walls = { BACK } }),
	d("read2", "head", "read", "read", 2, 8, { from = { -3.3, 1.2, -6 }, target = { 3.8, 6.9 }, jitter = { 0.35, 0.4 }, speed = 14, clear = 0.32, walls = { SIDE } }),
	d("decide", "head", "decide", "mind", 1, 8, {}),
	d("place", "head", "place", "mind", 1, 6, {}),
	-- just play
	d("rally", "net", "rally", "rally", 1, 0, { target = { 0.8, 6.4 }, jitter = { 1, 0.4 }, speed = 10, clear = 0.5, stand = { 0.8, 7 } }),
} :: { Drill }

function Drills.find(id: string): Drill
	for _, x in Drills.list do if x.id == id then return x end end
	return Drills.list[1]
end

-- Moments from real points. Players: me, partner, two opponents as { x, distance from the net }. ball: x, height, distance from the net (negative: far side).
-- options are shots or actions in Words; right first. ok: also acceptable.
export type Scene = { id: string, me: { number }, mate: { number }, a: { number }, b: { number }, ball: { number }, options: { string }, best: string, ok: string }
Drills.scenes = {
	{ id = "s1", me = { 2.2, 8.2 }, mate = { -2.4, 7.6 }, a = { -2.3, 2.4 }, b = { 2.3, 2.4 }, ball = { 1.6, 1, 8 }, options = { "a_lob", "a_hard", "a_drop" }, best = "a_lob", ok = "" },
	{ id = "s2", me = { 2.2, 8.4 }, mate = { -2.4, 7.6 }, a = { -2.3, 4.6 }, b = { 2.3, 4.8 }, ball = { 1.7, 0.5, 8.1 }, options = { "a_chiquita", "a_hard", "a_smash" }, best = "a_chiquita", ok = "" },
	{ id = "s3", me = { 2.2, 3.6 }, mate = { -2.4, 3.2 }, a = { -2.3, 8 }, b = { 2.3, 8 }, ball = { 2, 2.5, 4 }, options = { "a_bandeja", "a_smash", "a_glass" }, best = "a_bandeja", ok = "" },
	{ id = "s4", me = { 1.8, 1.9 }, mate = { -2.4, 2.4 }, a = { -2.3, 7.6 }, b = { 2.3, 8 }, ball = { 1.7, 2.6, 1.7 }, options = { "a_smash", "a_bandeja", "a_lob" }, best = "a_smash", ok = "" },
	{ id = "s5", me = { 2.2, 6.6 }, mate = { -2.4, 6.4 }, a = { -2.3, 3 }, b = { 2.3, 3 }, ball = { 2, 1.7, 5.8 }, options = { "a_glass", "a_volley", "a_smash" }, best = "a_glass", ok = "" },
	{ id = "s6", me = { 2.2, 2.4 }, mate = { -2.4, 2.4 }, a = { -2.3, 7.8 }, b = { 2.3, 8 }, ball = { 1.6, 0.5, 2 }, options = { "a_deepsoft", "a_hard", "a_drop" }, best = "a_deepsoft", ok = "" },
	{ id = "s7", me = { 2.2, 2.4 }, mate = { -2.4, 2.4 }, a = { -2.3, 9 }, b = { 2.3, 8.8 }, ball = { 1.6, 1.2, 2.1 }, options = { "a_corner", "a_drop", "a_middleback" }, best = "a_corner", ok = "a_drop" },
	{ id = "s8", me = { 2.4, 9 }, mate = { -2.4, 7.6 }, a = { -2.3, 2 }, b = { 2.3, 2 }, ball = { 2.4, 0.5, 9.5 }, options = { "a_contrapared", "a_hard", "a_wait" }, best = "a_contrapared", ok = "" },
	{ id = "s9", me = { 2.2, 8 }, mate = { -2.4, 7.6 }, a = { -2.3, 7.4 }, b = { 2.3, 7.6 }, ball = { 1.7, 0.9, 7.6 }, options = { "a_deepup", "a_drop", "a_hard" }, best = "a_deepup", ok = "a_lob" },
	{ id = "s10", me = { 2.2, 7.6 }, mate = { -2.4, 7.6 }, a = { -2.3, 2.2 }, b = { 2.3, 2.2 }, ball = { 1.9, 1.7, 7.9 }, options = { "a_bajada", "a_drop", "a_wait" }, best = "a_bajada", ok = "" },
	{ id = "s11", me = { 2.2, 5 }, mate = { -2.4, 2.6 }, a = { -2.3, 7.8 }, b = { 2.3, 7.8 }, ball = { 2.1, 2.7, 5.6 }, options = { "a_bandeja", "a_smash", "a_volley" }, best = "a_bandeja", ok = "" },
	{ id = "s12", me = { 2.2, 7.6 }, mate = { -2.4, 7.6 }, a = { -0.6, 2.2 }, b = { 3.4, 2.4 }, ball = { 1.8, 0.9, 7.6 }, options = { "a_middle", "a_atbody", "a_drop" }, best = "a_middle", ok = "a_lob" },
} :: { Scene }

-- Where should I be? best: { x, distance from the net }
export type Spot = { id: string, mate: { number }, a: { number }, b: { number }, ball: { number }, start: { number }, best: { number } }
Drills.spots = {
	{ id = "p1", mate = { -2.2, 2.6 }, a = { -2.3, 7.8 }, b = { 2.3, 8 }, ball = { 2, 0.8, -8 }, start = { 2.4, 6 }, best = { 2.2, 2.6 } },
	{ id = "p2", mate = { -2.2, 7.6 }, a = { -2.3, 2.4 }, b = { 2.3, 2.4 }, ball = { 2, 1.1, -2.2 }, start = { 2.4, 4 }, best = { 2.3, 7.5 } },
	{ id = "p3", mate = { -3, 2.6 }, a = { -3.4, 8 }, b = { 1.6, 7.8 }, ball = { -3.6, 0.8, -8.2 }, start = { 3.4, 2.6 }, best = { 1.2, 2.6 } },
	{ id = "p4", mate = { -2.4, 7.4 }, a = { -2.3, 2.6 }, b = { 2.3, 3 }, ball = { 2.2, 2.6, -3 }, start = { 2.4, 3 }, best = { 2.3, 7.7 } },
	{ id = "p5", mate = { -2.2, 2.6 }, a = { -2.4, 7.6 }, b = { 2.3, 8 }, ball = { 1.6, 0.9, -7.5 }, start = { 1.6, 7.5 }, best = { 2.2, 2.7 } },
	{ id = "p6", mate = { -0.6, 7.6 }, a = { -2.3, 2.4 }, b = { 2.3, 2.6 }, ball = { -2.2, 1.1, -2.3 }, start = { 3.8, 7.6 }, best = { 2.8, 7.5 } },
} :: { Spot }

-- Rest-day sessions: minutes and the drills in order. The daily one is built from your weakest skills.
Drills.sessions = {
	{ id = "quick", minutes = 5, list = { "read1", "decide", "volley" } },
	{ id = "full", minutes = 10, list = { "read1", "back", "decide", "bandeja", "lob", "reflex" } },
	{ id = "deep", minutes = 15, list = { "read2", "side", "corner", "place", "decide", "chiquita", "bandeja", "serve", "reflex" } },
} :: { { id: string, minutes: number, list: { string } } }
Drills.skills = { "read", "glass", "net", "air", "lob", "serve", "mind", "reflex" }

return Drills
