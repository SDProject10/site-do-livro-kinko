--!strict
-- The club house: who is here, which courts are open, and what each player is allowed to ask for. No Roblox calls, so it can be
-- tested. `out(user, message)` sends to one player.
local Room = require("./Room")
local Profile = require("./Profile")
local Racket = require("./Racket")
local Drills = require("./Drills")
local Venues = require("./Venues")
local Match = require("./Match")

export type Lobby = any
local Lobby = {}
Lobby.MOST = 16 -- courts in one server
local CUP = { "club", "rooftop", "arena" }
local FORMATS = { tiebreak = true, short = true, set = true, fullSuper = true, full = true }
local DEUCES = { star = true, golden = true, advantage = true }

function Lobby.new(out: (number, any) -> (), seed: number): Lobby
	return { out = out, people = {}, rooms = {}, count = 0, seed = seed, now = 0, day = 0, ticks = 0, onNews = nil, friends = function() return false end }
end

local function dice(l: Lobby): number
	l.seed = (l.seed * 48271) % 2147483647
	return l.seed
end

function Lobby.cupLevel(p: any, round: number): number return math.min(4, round + math.min(1, p.cups)) end

function Lobby.enter(l: Lobby, id: number, name: string, profile: any)
	Profile.today(profile, l.day)
	l.people[id] = { id = id, name = name, p = profile, room = nil, watch = nil, drill = nil, tokens = 60 }
	l.out(id, { k = "profile", p = profile })
	Lobby.courts(l)
end

local function who(u: any): any
	local s = u.p.settings
	return { id = u.id, name = u.name, hand = if s.hand == "leftHand" then -1 else 1, assisted = s.mode == "assisted", racket = u.p.racket, side = u.side or 1 }
end

local function close(l: Lobby, r: any)
	l.rooms[r.id] = nil
	for _, u in l.people do if u.watch == r then u.watch = nil; l.out(u.id, { k = "gone" }) end end
end

function Lobby.out(l: Lobby, u: any)
	local r = u.room
	u.watch, u.drill, u.room = nil, nil, nil
	if r then
		Room.leave(r, u.id)
		if Room.count(r) == 0 then close(l, r) end
	end
end

function Lobby.exit(l: Lobby, id: number)
	local u = l.people[id]
	if not u then return end
	Lobby.out(l, u)
	l.people[id] = nil
	Lobby.courts(l)
end

local function sit(l: Lobby, u: any, r: any): boolean
	if Room.join(r, who(u)) == nil then return false end
	u.room, r.done = r, false
	l.out(u.id, { k = "state", state = Room.state(r) })
	return true
end

local function open(l: Lobby, u: any, o: any): boolean
	local n = 0
	for _ in l.rooms do n += 1 end
	if n >= Lobby.MOST then l.out(u.id, { k = "full" }); return false end
	l.count += 1
	o.id, o.seed, o.owner = "c" .. l.count, dice(l), u.id
	o.assisted = u.p.settings.mode == "assisted"
	local r = Room.new(o)
	l.rooms[r.id] = r
	return sit(l, u, r)
end

-- The open courts, for the list on the first screen
function Lobby.courts(l: Lobby)
	for _, u in l.people do
		if not u.room then
			local list = {}
			for _, r in l.rooms do
				local names = {}
				for _, x in r.members do table.insert(names, x.name) end
				local room = (r.kind == "quick" or (r.kind == "friends" and l.friends(u.id, r.owner))) and #names < 4
				table.insert(list, { id = r.id, kind = r.kind, venue = r.venue, names = names, join = room, at = r.owner })
			end
			table.sort(list, function(a: any, b: any): boolean return a.id < b.id end)
			l.out(u.id, { k = "courts", list = list })
		end
	end
end

local ask: { [string]: (Lobby, any, any) -> () } = {
	quick = function(l, u, w)
		u.side = if w.seat == 2 then 2 else 1
		local best, most = nil, 0
		for _, r in l.rooms do
			local n = Room.count(r)
			if r.kind == "quick" and r.assisted == (u.p.settings.mode == "assisted") and n < 4 and n > most then best, most = r, n end
		end
		if best and sit(l, u, best) then return end
		local level = math.clamp(1 + Profile.level(u.p.xp) // 5, 1, 3) -- the bots that fill up are near the player's own level
		open(l, u, { kind = "quick", format = "tiebreak", level = level, venue = Venues.order[dice(l) % #Venues.order + 1] })
	end,
	friends = function(l, u, w)
		u.side = if w.seat == 2 then 2 else 1
		open(l, u, { kind = "friends", format = if FORMATS[w.format] then w.format else "short", deuce = if DEUCES[w.deuce] then w.deuce else "star", level = 2, venue = Venues.get(w.venue).id })
	end,
	solo = function(l, u, w)
		u.side = if w.seat == 2 then 2 else 1
		local level = if type(w.level) == "number" and w.level == w.level then math.clamp(math.floor(w.level), 1, 4) else 1
		open(l, u, { kind = "solo", format = if FORMATS[w.format] then w.format else "tiebreak", deuce = if DEUCES[w.deuce] then w.deuce else "star", level = level, venue = Venues.get(w.venue).id })
	end,
	cup = function(l, u, w)
		u.side = if w.seat == 2 then 2 else 1
		local round = u.p.cup + 1
		open(l, u, { kind = "cup", format = "tiebreak", level = Lobby.cupLevel(u.p, round), venue = CUP[round], round = round })
	end,
	enter = function(l, u, w)
		local r = l.rooms[w.id]
		if r and (r.kind == "quick" or (r.kind == "friends" and l.friends(u.id, r.owner))) and sit(l, u, r) then return end
		l.out(u.id, { k = "full" })
	end,
	watch = function(l, u, w)
		local r = l.rooms[w.id]
		if r then u.watch = r; l.out(u.id, { k = "state", state = Room.state(r), watch = true }) end
	end,
}

local function finite(x: any): boolean return type(x) == "number" and x == x and math.abs(x) < 1e6 end

function Lobby.wish(l: Lobby, id: number, w: any)
	local u = l.people[id]
	if not u or type(w) ~= "table" or type(w.k) ~= "string" then return end
	if u.tokens < 1 then return end -- somebody is flooding the server
	u.tokens -= 1
	local k = w.k
	if k == "press" or k == "swing" or k == "choose" or k == "again" then
		if u.room then Room.act(u.room, id, w) end
	elseif ask[k] then
		Lobby.out(l, u)
		ask[k](l, u, w)
		Lobby.courts(l)
	elseif k == "leave" then Lobby.out(l, u); Lobby.courts(l)
	elseif k == "pause" then if u.room then Room.pause(u.room, w.on == true) end
	elseif k == "racket" then
		u.p.racket = Racket.clean(w.build, (Profile.level(u.p.xp)))
		u.dirty = true
	elseif k == "set" then
		for _, s in Profile.settings do
			if s.id == w.id then for _, o in s.options do if o == w.value then u.p.settings[s.id] = o; u.dirty = true end end end
		end
		local s = u.room and Match.find(u.room.m, u.room.members[id].seat)
		if s and s.user == id then local x = who(u); s.hand, s.assisted = x.hand, x.assisted end
	elseif k == "seen" then if w.id == "how" or w.id == "keys" or w.id == "pad" then u.p.seen[w.id] = true; u.dirty = true end
	elseif k == "drill" then
		for _, d in Drills.list do if d.id == w.id then Lobby.out(l, u); u.drill = { d = d, at = l.now } end end
	elseif k == "drilled" and u.drill then
		-- drills run on the player's own device; the server only believes what is possible, and they never count for the ranking
		local d, spent = u.drill.d, l.now - u.drill.at
		u.drill = nil
		local e = w.e
		if type(e) ~= "table" or not finite(e.score) or not finite(e.rating) then return end
		local shots = if d.balls > 0 then d.balls else math.floor(e.score)
		if spent < shots * 0.7 then return end
		local max = d.balls * 3
		local score = math.clamp(math.floor(e.score), 0, if max > 0 then max else 400)
		local part = if max > 0 then score / max else score / 30
		local stars = if max > 0 then (if part >= 0.8 then 3 elseif part >= 0.55 then 2 elseif part >= 0.3 then 1 else 0) else (if score >= 30 then 3 elseif score >= 15 then 2 elseif score >= 6 then 1 else 0)
		Profile.today(u.p, l.day)
		local news = Profile.drill(u.p, { id = d.id, score = score, max = max, stars = stars, skill = d.skill, rating = math.floor(100 * math.min(1, part) + 0.5) })
		u.dirty = true
		if l.onNews then (l.onNews :: any)(id, news) end
		l.out(id, { k = "profile", p = u.p, news = news, drill = d.id })
	end
end

function Lobby.move(l: Lobby, id: number, x: any, z: any, n: any)
	local u = l.people[id]
	if u and u.room then Room.move(u.room, id, x, z, n) end
end

local function results(l: Lobby, r: any)
	for id in r.members do
		local u = l.people[id]
		local s, o = Room.result(r, id)
		if u and s then
			Profile.today(u.p, l.day)
			local final = r.kind == "cup" and o.won and u.p.cup == 2
			o.cup = final
			if r.kind == "cup" then u.p.cup = if o.won then (u.p.cup + 1) % 3 else 0 end
			local news = Profile.match(u.p, s, o)
			u.dirty = true
			if l.onNews then (l.onNews :: any)(id, news) end
			l.out(id, { k = "profile", p = u.p, news = news, result = { won = o.won, cup = r.kind == "cup", final = final, longest = o.longest, winners = s.winners, errors = s.errors, glass = s.glass, best = s.best } })
		end
	end
end

-- near(users, list) sends the positions, which may get lost
function Lobby.step(l: Lobby, dt: number, now: number, near: ({ number }, { number }) -> ())
	l.now = now
	l.ticks += 1
	for _, u in l.people do u.tokens = math.min(60, u.tokens + dt * 30) end
	for _, r in l.rooms do
		local news = Room.step(r, dt, now)
		local users = {}
		for id in r.members do table.insert(users, id) end
		for id, u in l.people do if u.watch == r then table.insert(users, id) end end
		if #news > 0 then for _, id in users do l.out(id, { k = "news", list = news }) end end
		if l.ticks % 3 == 0 then near(users, Room.near(r)) end
		if r.m.stage == "over" then
			if not r.done then r.done = true; results(l, r) end
		else r.done = false end
	end
end

return Lobby
