--!strict
-- The workshop. Every performance choice gives with one hand and takes with the other: the five stats of any option add up to zero.
-- Real rackets behave this way: round = low balance and a big sweet spot (control), diamond = high balance (power),
-- soft core = forgiving, hard core = precise and explosive, rough face = more spin.
export type Stats = { power: number, control: number, spin: number, sweet: number, speed: number } -- each point is about 1 %
export type Option = { id: string, level: number, stats: Stats? } -- level needed to unlock
export type Part = { id: string, look: boolean, options: { Option } }
export type Build = { [string]: string }

local Racket = {}

local function o(id: string, level: number, power: number, control: number, spin: number, sweet: number, speed: number): Option
	return { id = id, level = level, stats = { power = power, control = control, spin = spin, sweet = sweet, speed = speed } }
end
local function l(id: string, level: number): Option return { id = id, level = level, stats = nil } end

Racket.parts = {
	{ id = "shape", look = false, options = { o("round", 1, -2, 2, 0, 2, -2), o("teardrop", 1, 0, 0, 0, 0, 0), o("diamond", 3, 3, -1, 0, -2, 0) } },
	{ id = "weight", look = false, options = { o("light", 1, -2, 0, 0, 0, 2), o("medium", 1, 0, 0, 0, 0, 0), o("heavy", 4, 2, 0, 0, 0, -2) } },
	{ id = "balance", look = false, options = { o("low", 2, -2, 1, 0, 0, 1), o("mid", 1, 0, 0, 0, 0, 0), o("high", 2, 2, -1, 0, 0, -1) } },
	{ id = "core", look = false, options = { o("soft", 1, 1, -2, 0, 1, 0), o("mediumCore", 1, 0, 0, 0, 0, 0), o("hard", 5, 0, 2, 0, -2, 0) } },
	{ id = "face", look = false, options = { o("fibreglass", 1, 0, -1, 0, 1, 0), o("carbon", 3, 0, 1, 0, -1, 0), o("aluminised", 6, 1, 0, 0, -1, 0) } },
	{ id = "surface", look = false, options = { o("smooth", 1, 0, 1, -1, 0, 0), o("sandy", 2, 0, -1, 2, 0, -1), o("relief", 7, -1, 0, 2, -1, 0) } },
	{ id = "grip", look = false, options = { o("thin", 1, 0, -1, 1, 0, 0), o("standard", 1, 0, 0, 0, 0, 0), o("thick", 2, 0, 1, -1, 0, 0) } },
	{ id = "colour", look = true, options = { l("clay", 1), l("sea", 1), l("lime", 1), l("night", 2), l("coral", 3), l("snow", 4), l("grape", 6), l("gold", 12) } },
	{ id = "second", look = true, options = { l("ink", 1), l("snow", 1), l("clay", 2), l("sea", 2), l("lime", 3), l("coral", 5), l("gold", 14) } },
	{ id = "pattern", look = true, options = { l("plain", 1), l("stripe", 1), l("split", 3), l("rings", 5), l("wave", 8), l("glassLines", 10) } },
	{ id = "finish", look = true, options = { l("matt", 1), l("gloss", 2), l("metal", 9) } },
	{ id = "guard", look = true, options = { l("ink", 1), l("snow", 1), l("same", 2), l("gold", 11) } },
	{ id = "cord", look = true, options = { l("ink", 1), l("snow", 1), l("clay", 3), l("lime", 4) } },
	{ id = "overgrip", look = true, options = { l("snow", 1), l("ink", 1), l("sea", 2), l("coral", 4), l("lime", 5) } },
	{ id = "sticker", look = true, options = { l("none", 1), l("ball", 2), l("bolt", 4), l("star", 6), l("crab", 8), l("crown", 15) } },
	{ id = "trail", look = true, options = { l("classic", 1), l("sea", 3), l("ember", 6), l("ribbon", 9), l("stars", 13) } },
} :: { Part }

Racket.colours = {
	clay = { 0.89, 0.34, 0.18 }, sea = { 0.11, 0.55, 0.78 }, lime = { 0.78, 0.95, 0.2 }, night = { 0.09, 0.13, 0.24 }, coral = { 1, 0.45, 0.42 },
	snow = { 0.95, 0.96, 0.97 }, grape = { 0.42, 0.24, 0.62 }, gold = { 0.93, 0.72, 0.26 }, ink = { 0.1, 0.12, 0.15 },
} :: { [string]: { number } }

Racket.standard = {
	shape = "teardrop", weight = "medium", balance = "mid", core = "mediumCore", face = "fibreglass", surface = "smooth", grip = "standard",
	colour = "clay", second = "ink", pattern = "stripe", finish = "matt", guard = "ink", cord = "ink", overgrip = "snow", sticker = "none", trail = "classic",
} :: Build

function Racket.option(part: string, id: string): Option?
	for _, p in Racket.parts do
		if p.id == part then
			for _, x in p.options do if x.id == id then return x end end
		end
	end
	return nil
end

-- keeps only known, unlocked choices: used for saved data and for anything a client sends
function Racket.clean(build: any, level: number): Build
	local out: Build = {}
	for _, p in Racket.parts do
		local want = if type(build) == "table" then (build :: any)[p.id] else nil
		local x = if type(want) == "string" then Racket.option(p.id, want) else nil
		out[p.id] = if x and x.level <= level then x.id else Racket.standard[p.id]
	end
	return out
end

function Racket.stats(build: Build): Stats
	local sum: Stats = { power = 0, control = 0, spin = 0, sweet = 0, speed = 0 }
	for _, p in Racket.parts do
		if not p.look then
			local x = Racket.option(p.id, build[p.id])
			if x and x.stats then
				sum.power += x.stats.power
				sum.control += x.stats.control
				sum.spin += x.stats.spin
				sum.sweet += x.stats.sweet
				sum.speed += x.stats.speed
			end
		end
	end
	return sum
end

export type Feel = { power: number, error: number, spin: number, window: number, reach: number }
-- what the stats do in play. The best and the worst racket differ by a few per cent only.
function Racket.feel(build: Build): Feel
	local s = Racket.stats(build)
	return {
		power = 1 + s.power * 0.01, -- ball speed
		error = 1 - s.control * 0.03, -- size of mistakes
		spin = 1 + s.spin * 0.05,
		window = 1 + s.sweet * 0.025, -- timing window
		reach = 1 + s.speed * 0.006, -- a quick racket gets to more balls
	}
end

return Racket
