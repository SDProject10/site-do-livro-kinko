--!strict
-- What a player keeps: experience, stars, skills, racket, settings, tasks of the day. Plain data, so it can be saved anywhere.
-- Nothing here can be bought. Coming back is welcomed, staying away is never punished.
local Drills = require("./Drills")
local Racket = require("./Racket")

export type Profile = any
local Profile = {}
Profile.VERSION = 1

Profile.settings = {
	{ id = "mode", options = { "assisted", "advanced" } }, { id = "tracking", options = { "full_", "soft_", "off" } }, { id = "fov", options = { "80", "90", "100", "70" } },
	{ id = "vignette", options = { "off", "on" } }, { id = "shake", options = { "off", "on" } }, { id = "dot", options = { "off", "on" } }, { id = "cue", options = { "on", "off" } },
	{ id = "hand", options = { "rightHand", "leftHand" } }, { id = "colours", options = { "normal", "redgreen", "blueyellow", "contrast" } }, { id = "sound", options = { "on", "low_", "off" } },
	{ id = "quality", options = { "auto", "low", "medium", "high" } }, { id = "replays", options = { "on", "off" } }, { id = "language", options = { "en", "pt", "es" } },
} :: { { id: string, options: { string } } }

Profile.tasks = {
	{ id = "t_win", count = "win", goal = 1 }, { id = "t_glass", count = "glass", goal = 12 }, { id = "t_lob", count = "lob", goal = 8 }, { id = "t_bandeja", count = "bandeja", goal = 6 }, { id = "t_perfect", count = "perfect", goal = 15 },
	{ id = "t_rally", count = "rally12", goal = 1 }, { id = "t_drill", count = "drill", goal = 2 }, { id = "t_stars", count = "stars", goal = 4 }, { id = "t_chiquita", count = "chiquita", goal = 5 }, { id = "t_volley", count = "volley", goal = 20 },
} :: { { id: string, count: string, goal: number } }
Profile.badges = { "first", "win10", "glass", "x3", "x4", "contra", "rally", "cup", "reader", "reflex", "outside", "all" }

function Profile.new(): Profile
	local settings: any = {}
	for _, s in Profile.settings do settings[s.id] = s.options[1] end
	return {
		v = Profile.VERSION, xp = 0, matches = 0, wins = 0, points = 0, winners = 0, errors = 0, glass = 0, longest = 0, fastest = 0, cups = 0, cup = 0,
		stars = {}, scores = {}, skills = {}, badges = {}, racket = table.clone(Racket.standard), settings = settings,
		day = 0, counts = {}, claimed = {}, week = 0, weekDays = {}, seen = {},
	}
end

local function number(x: any, most: number): number
	return if type(x) == "number" and x == x and x >= 0 then math.min(x, most) else 0
end
local function numbers(x: any, most: number): any
	local out: any = {}
	if type(x) == "table" then
		for k, n in x :: any do if type(k) == "string" and #k < 24 then out[k] = number(n, most) end end
	end
	return out
end
local function flags(x: any): any
	local out: any = {}
	if type(x) == "table" then
		for k, n in x :: any do if type(k) == "string" and #k < 24 and n == true then out[k] = true end end
	end
	return out
end

-- Experience needed grows slowly: level 2 after one match, level 10 after a week of evenings
function Profile.need(level: number): number return 60 + 35 * level end
function Profile.level(xp: number): (number, number, number)
	local level, left = 1, xp
	while level < 60 and left >= Profile.need(level) do
		left -= Profile.need(level)
		level += 1
	end
	return level, left, Profile.need(level)
end

-- Saved data may be old, damaged or missing: keep what makes sense and fill in the rest
function Profile.clean(raw: any): Profile
	local p = Profile.new()
	if type(raw) ~= "table" then return p end
	local r: any = raw
	for _, k in { "xp", "matches", "wins", "points", "winners", "errors", "glass", "longest", "fastest", "cups", "day", "week" } do p[k] = math.floor(number(r[k], 1e8)) end
	p.cup = math.min(2, math.floor(number(r.cup, 2)))
	p.stars, p.scores, p.skills, p.counts = numbers(r.stars, 3), numbers(r.scores, 1e5), numbers(r.skills, 100), numbers(r.counts, 1e5)
	p.badges, p.claimed, p.weekDays, p.seen = flags(r.badges), flags(r.claimed), flags(r.weekDays), flags(r.seen)
	for _, s in Profile.settings do
		local want = if type(r.settings) == "table" then r.settings[s.id] else nil
		for _, o in s.options do if o == want then p.settings[s.id] = o end end
	end
	local level = Profile.level(p.xp)
	p.racket = Racket.clean(r.racket, level)
	return p
end

-- day: whole days since 1970, in the player's own time
function Profile.today(p: Profile, day: number)
	if p.day ~= day then p.day, p.counts, p.claimed = day, {}, {} end
	local week = (day + 3) // 7
	if p.week ~= week then p.week, p.weekDays = week, {} end
end

-- three tasks for the day, the same for everybody
function Profile.daily(day: number): { { id: string, count: string, goal: number } }
	local list, used, seed = {}, {}, day * 7919 + 17
	while #list < 3 do
		seed = (seed * 48271) % 2147483647
		local t = Profile.tasks[seed % #Profile.tasks + 1]
		if not used[t.id] then used[t.id] = true; table.insert(list, t) end
	end
	return list
end

local function badge(p: Profile, id: string, news: { any })
	if not p.badges[id] then
		p.badges[id] = true
		table.insert(news, { kind = "badge", id = id })
	end
end

local function count(p: Profile, id: string, n: number) p.counts[id] = (p.counts[id] or 0) + n end

local function earn(p: Profile, xp: number, news: { any })
	local before = Profile.level(p.xp)
	p.xp += math.floor(xp)
	local after = Profile.level(p.xp)
	if xp > 0 then table.insert(news, { kind = "xp", amount = math.floor(xp) }) end
	for level = before + 1, after do
		local opened = {}
		for _, part in Racket.parts do for _, o in part.options do if o.level == level then table.insert(opened, o.id) end end end
		table.insert(news, { kind = "level", level = level, opened = opened })
	end
end

local function finishTasks(p: Profile, news: { any })
	for _, t in Profile.daily(p.day) do
		if not p.claimed[t.id] and (p.counts[t.count] or 0) >= t.goal then
			p.claimed[t.id] = true
			table.insert(news, { kind = "task", id = t.id })
			earn(p, 40, news)
		end
	end
end

local function played(p: Profile, news: { any })
	local key = "d" .. (p.day % 7)
	if not p.weekDays[key] then
		p.weekDays[key] = true
		local n = 0
		for _ in p.weekDays do n += 1 end
		if n == 2 then table.insert(news, { kind = "week" }); earn(p, 80, news) end
	end
end

-- s: the seat's own stats from the match engine; r: { won, points, longest, perfect, level, cup }
function Profile.match(p: Profile, s: any, r: any): { any }
	local news: { any } = {}
	p.matches += 1
	p.points += r.points; p.winners += s.winners; p.errors += s.errors; p.glass += s.glass
	p.longest = math.max(p.longest, r.longest)
	p.fastest = math.max(p.fastest, math.floor(s.best * 3.6))
	count(p, "glass", s.glass); count(p, "perfect", r.perfect)
	count(p, "volley", (s.kinds.volley or 0) + (s.kinds.block or 0)); count(p, "lob", s.kinds.lob or 0); count(p, "bandeja", s.kinds.bandeja or 0); count(p, "chiquita", s.kinds.chiquita or 0)
	if r.longest >= 12 then count(p, "rally12", 1) end
	if r.won then p.wins += 1; count(p, "win", 1) end
	badge(p, "first", news)
	if p.wins >= 10 then badge(p, "win10", news) end
	if p.glass >= 200 then badge(p, "glass", news) end
	if r.longest >= 25 then badge(p, "rally", news) end
	if (s.kinds.recovery or 0) > 0 then badge(p, "outside", news) end
	for _, k in { "x3", "x4" } do if (r.wonWith and r.wonWith[k]) then badge(p, k, news) end end
	if r.wonWith and r.wonWith.contrapared then badge(p, "contra", news) end
	if r.cup then p.cups += 1; badge(p, "cup", news) end
	played(p, news)
	earn(p, 25 + math.min(60, r.points * 2) + (if r.won then 15 * r.level else 0) + (if r.cup then 100 else 0), news)
	finishTasks(p, news)
	return news
end

-- d: the coach's "done" event
function Profile.drill(p: Profile, d: any): { any }
	local news: { any } = {}
	local before = p.stars[d.id] or 0
	if d.stars > before then p.stars[d.id] = d.stars elseif not p.stars[d.id] then p.stars[d.id] = 0 end
	if d.score > (p.scores[d.id] or 0) then
		p.scores[d.id] = d.score
		if before > 0 or d.max == 0 then table.insert(news, { kind = "record", id = d.id, score = d.score }) end
	end
	-- skills move slowly, so they show form and not one lucky day
	local old = p.skills[d.skill]
	if d.skill ~= "rally" then p.skills[d.skill] = if old then math.floor(old * 0.7 + d.rating * 0.3 + 0.5) else d.rating end
	count(p, "drill", 1); count(p, "stars", d.stars)
	if (p.stars.read1 or 0) >= 3 and (p.stars.read2 or 0) >= 3 then badge(p, "reader", news) end
	if d.id == "reflex" and d.score >= 30 then badge(p, "reflex", news) end
	local all = true
	for _, x in Drills.list do if not p.stars[x.id] then all = false end end
	if all then badge(p, "all", news) end
	played(p, news)
	earn(p, 12 + 10 * d.stars, news)
	finishTasks(p, news)
	return news
end

-- A session for this player: the three weakest skills first, one drill each, then something fast to finish
function Profile.plan(p: Profile): { string }
	local list = {}
	for i, s in Drills.skills do table.insert(list, { skill = s, rating = p.skills[s] or (30 + i), at = i }) end
	table.sort(list, function(a: any, b: any): boolean return if a.rating == b.rating then a.at < b.at else a.rating < b.rating end)
	local level = Profile.level(p.xp)
	local out: { string } = {}
	for i = 1, 4 do
		local pick, stars = "", 9
		for _, d in Drills.list do
			local s = p.stars[d.id] or 0
			if d.skill == list[i].skill and d.level <= 1 + level // 3 and s < stars then pick, stars = d.id, s end
		end
		if pick ~= "" and pick ~= "reflex" then table.insert(out, pick) end
	end
	table.insert(out, "reflex")
	return out
end

return Profile
