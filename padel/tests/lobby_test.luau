--!strict
local T = require("./kit")
local Lobby, Vault, Profile, Room, Match, Racket = require("../src/shared/Lobby"), require("../src/shared/Vault"), require("../src/shared/Profile"), require("../src/shared/Room"), require("../src/shared/Match"), require("../src/shared/Racket")

return function()
	local box: any = {}
	local function last(id: number, k: string): any
		for i = #box, 1, -1 do if box[i][1] == id and box[i][2].k == k then return box[i][2] end end
		return nil
	end
	local l = Lobby.new(function(id: number, m: any) table.insert(box, { id, m }) end, 77)
	l.day = 20000
	local now = 0
	local function run(seconds: number) for _ = 1, seconds * 30 do now += 1 / 30; Lobby.step(l, 1 / 30, now, function() end) end end
	local function rooms(): number local n = 0; for _ in l.rooms do n += 1 end; return n end
	for i = 1, 6 do Lobby.enter(l, i, "p" .. i, Profile.new()) end
	Lobby.wish(l, 1, { k = "quick" }); Lobby.wish(l, 2, { k = "quick" })
	T.check("quick match puts two people on one court", rooms() == 1 and l.people[1].room == l.people[2].room)
	T.check("everybody else sees that court in the list", #last(3, "courts").list == 1 and last(3, "courts").list[1].join == true and #last(3, "courts").list[1].names == 2)
	for i = 3, 5 do Lobby.wish(l, i, { k = "quick" }) end
	T.check("the fifth player gets a second court", rooms() == 2)
	Lobby.wish(l, 6, { k = "friends", venue = "club" })
	local id = l.people[6].room.id
	Lobby.wish(l, 5, { k = "enter", id = id })
	T.check("a stranger cannot enter a friends' court", l.people[5].room == nil and last(5, "full") ~= nil)
	l.friends = function(a: number, b: number): boolean return a == 5 and b == 6 end
	Lobby.wish(l, 5, { k = "enter", id = id })
	T.check("a friend can", l.people[5].room == l.people[6].room and l.people[5].room ~= nil)
	Lobby.wish(l, 4, { k = "watch", id = id })
	T.check("others may watch", last(4, "state").watch == true and l.people[4].room == nil)
	Lobby.exit(l, 5); Lobby.exit(l, 6)
	T.check("an empty court closes, and its watchers are told", l.rooms[id] == nil and last(4, "gone") ~= nil)
	for i = 1, 4 do Lobby.exit(l, i) end
	T.check("nothing is left behind", rooms() == 0)

	-- one player against bots, a whole match without touching anything
	Lobby.enter(l, 7, "solo", Profile.new())
	Lobby.wish(l, 7, { k = "solo", level = 1 / 0, format = "nonsense", venue = 5, deuce = {} })
	T.check("nonsense wishes give a normal court", l.people[7].room ~= nil and l.people[7].room.level == 4 and l.people[7].room.format == "tiebreak")
	Lobby.wish(l, 7, { k = "solo", level = 1 })
	run(2)
	local r = l.people[7].room
	Lobby.wish(l, 7, { k = "pause", on = true })
	run(0.1)
	local tick, stage = r.m.tick, r.m.stage
	run(30)
	T.check("alone with bots you can pause", r.m.tick == tick and r.m.stage == stage)
	Lobby.wish(l, 7, { k = "pause", on = false })
	local t = 0
	while r.m.stage ~= "over" and t < 3000 do run(10); t += 10 end
	local done = last(7, "profile")
	T.check("the result is counted once, by the server", r.m.stage == "over" and done.result ~= nil and l.people[7].p.matches == 1, done.result and tostring(done.result.won))
	Lobby.wish(l, 7, { k = "again" })
	run(3)
	T.check("play again starts a new match", l.people[7].room.m.stage ~= "over" and l.people[7].p.matches == 1)
	Lobby.wish(l, 7, { k = "leave" })

	-- tournament rounds
	Lobby.wish(l, 7, { k = "cup" })
	r = l.people[7].room
	T.check("the tournament starts in the club", r.venue == "club" and r.round == 1)
	r.m.score.winner, r.m.stage = 1, "over"
	run(0.1)
	T.check("winning a round opens the next one", l.people[7].p.cup == 1, l.people[7].p.cup)

	-- drills
	local p = l.people[7].p
	local xp = p.xp
	Lobby.wish(l, 7, { k = "drill", id = "back" })
	Lobby.wish(l, 7, { k = "drilled", e = { score = 30, rating = 100 } })
	T.check("a drill finished in no time is not believed", p.xp == xp)
	Lobby.wish(l, 7, { k = "drill", id = "back" })
	run(60)
	Lobby.wish(l, 7, { k = "drilled", e = { score = 1e5, rating = 1e5, stars = 99, id = "read1" } })
	T.check("a real one counts, with its true maximum", p.stars.back == 3 and p.scores.back == 30 and p.xp > xp and p.xp < xp + 300, p.scores.back)
	Lobby.wish(l, 7, { k = "racket", build = { shape = "diamond", colour = "gold", power = 99 } })
	T.check("locked racket parts stay locked", p.racket.colour ~= "gold")
	Lobby.wish(l, 7, { k = "set", id = "language", value = "pt" }); Lobby.wish(l, 7, { k = "set", id = "language", value = "<b>" })
	T.check("settings take only known values", p.settings.language == "pt")
	for _ = 1, 500 do Lobby.wish(l, 7, { k = "solo" }) end
	T.check("a flood of messages is cut off", l.count < 80, l.count .. " courts opened")

	-- saving
	local function copy(x: any): any
		if type(x) ~= "table" then return x end
		local o: any = {}
		for k, y in x do o[k] = copy(y) end
		return o
	end
	local data: any, fail, writes = {}, 0, 0
	local store = { update = function(key: string, change: any)
		if fail > 0 then fail -= 1; error("service down") end
		local new = copy(change(copy(data[key])))
		if new ~= nil then data[key] = new; writes += 1 end
	end }
	local clock = 1000
	local function time(): number return clock end
	local function wait(s: number) clock += s end
	local a, good = Vault.load(store, "u1", "A", time, wait)
	T.check("a new player starts fresh", good and a.xp == 0)
	a.xp = 500
	T.check("saving works", Vault.save(store, "u1", "A", a, time, false, wait) and data.u1.profile.xp == 500)
	fail = 3
	local b, good2 = Vault.load(store, "u1", "A", time, wait)
	T.check("three failures in a row lose nothing", good2 and b.xp == 500)
	fail = 99
	local c, good3 = Vault.load(store, "u1", "A", time, wait)
	T.check("if the service is down, play goes on but nothing is written over", not good3 and c.xp == 0 and data.u1.profile.xp == 500)
	fail = 0
	local from = clock
	local d = Vault.load(store, "u1", "B", time, wait)
	T.check("a second server waits for the first one", clock - from >= 15 and d.xp == 500, (clock - from) .. " s")
	a.xp = 1
	T.check("the old server can no longer overwrite", not Vault.save(store, "u1", "A", a, time, false, wait) and data.u1.profile.xp == 500)
	d.xp = 700
	Vault.save(store, "u1", "B", d, time, true, wait)
	from = clock
	local e = Vault.load(store, "u1", "C", time, wait)
	T.check("after a clean exit the next server starts at once", clock == from and e.xp == 700)
	data.u1.profile = { xp = 0 / 0, racket = 7, stars = "x", settings = { fov = "900" } }
	local f = Vault.load(store, "u1", "C", time, wait)
	T.check("damaged data is repaired, not fatal", f.xp == 0 and f.settings.fov ~= "900")
end
