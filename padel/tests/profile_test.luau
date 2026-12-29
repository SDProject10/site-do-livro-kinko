--!strict
local T = require("./kit")
local Profile, Racket, Drills, Words, Venues, Moves, Shots = require("../src/shared/Profile"), require("../src/shared/Racket"), require("../src/shared/Drills"), require("../src/shared/Words"), require("../src/shared/Venues"), require("../src/shared/Moves"), require("../src/shared/Shots")
return function()
	local p = Profile.new()
	Profile.today(p, 20000)
	T.check("a new player is level 1", Profile.level(p.xp) == 1)
	local s = { winners = 4, errors = 3, glass = 14, best = 30, kinds = { lob = 9, bandeja = 6, volley = 22, chiquita = 5, recovery = 1 } }
	local news = Profile.match(p, s, { won = true, points = 12, longest = 13, perfect = 16, level = 2, wonWith = { x3 = true } })
	local kinds: any = {}
	for _, n in news do kinds[n.kind] = (kinds[n.kind] or 0) + 1 end
	T.check("a match gives experience, a level, badges and tasks", kinds.xp and kinds.level and kinds.badge >= 3 and kinds.task >= 1)
	local xp = p.xp
	Profile.match(p, s, { won = true, points = 12, longest = 13, perfect = 16, level = 2 })
	T.check("a task of the day pays once", p.xp - xp < 100, p.xp - xp)
	Profile.today(p, 20001); T.check("a new day brings new tasks", next(p.counts) == nil and next(p.claimed) == nil)
	T.check("three different tasks each day, the same for everybody", (function(): boolean for d = 1, 400 do local a, b = Profile.daily(d), Profile.daily(d); if #a ~= 3 or a[1].id == a[2].id or a[2].id == a[3].id or a[1].id == a[3].id or a[1].id ~= b[1].id then return false end end return true end)())
	local n2 = Profile.drill(p, { id = "read1", stars = 3, score = 24, max = 24, skill = "read", rating = 100 })
	T.check("a drill saves stars and skill", p.stars.read1 == 3 and p.skills.read == 100 and #n2 > 0)
	Profile.drill(p, { id = "read1", stars = 1, score = 8, max = 24, skill = "read", rating = 33 })
	T.check("a bad day does not take stars away, and skill moves slowly", p.stars.read1 == 3 and p.skills.read == 80, p.skills.read)
	T.check("the personal session starts with weak spots", (function(): boolean p.skills.net = 5; for _, d in Drills.list do if d.id == Profile.plan(p)[1] then return d.skill == "net" end end return false end)(), table.concat(Profile.plan(p), " "))
	for _, bad in { nil, 5, "x", {}, { xp = -5, stars = "a", racket = 3 }, { xp = 0 / 0, stars = { back = 99 }, racket = { shape = {}, colour = "gold" }, settings = { fov = "9999" } } } :: { any } do
		local c = Profile.clean(bad)
		if c.xp ~= 0 or (c.stars.back or 0) > 3 or c.racket.colour == "gold" or c.settings.fov ~= "80" then T.check("damaged saves are repaired", false) end
	end
	local back = Profile.clean(p)
	T.check("a good save comes back whole", back.xp == p.xp and back.stars.read1 == 3 and back.badges.x3 and back.racket.shape == p.racket.shape)
	-- words
	local missing = ""
	local function need(k: string) local w = Words.all[k]; if not w or #w ~= 3 or w[1] == "" or w[2] == "" or w[3] == "" then missing ..= k .. " " end end
	for _, d in Drills.list do need("d_" .. d.id); need("h_" .. d.id); need("g_" .. d.group) end
	for _, x in Drills.scenes do need("w_" .. x.id); for _, o in x.options do need(o) end end
	for _, x in Drills.spots do need("w_" .. x.id) end
	for _, x in Drills.skills do need("k_" .. x) end
	for k in Shots.kinds do need(k) end
	for _, x in Profile.tasks do need(x.id) end
	for _, x in Profile.badges do need("b_" .. x) end
	for _, x in Venues.order do need(x) end
	for _, x in Profile.settings do need("o_" .. x.id); for _, o in x.options do if x.id ~= "fov" and x.id ~= "language" then need(o) end end end
	for _, part in Racket.parts do need("p_" .. part.id); for _, o in part.options do need(if o.id == "star" then "star_" else o.id) end end
	for _, f in { "src/shared/Referee.luau" } do for r in string.gmatch(require("@lune/fs").readFile(f), '"(%a+)"%)') do if r ~= "let" then need(r) end end end
	T.check("every text exists in three languages", missing == "", missing)
	-- moves
	local lost = ""
	for k in Shots.kinds do if not Moves.list[k] then lost ..= k .. " " end end
	T.check("every shot has its own animation", lost == "", lost)
	local jump = 0
	for k in Moves.list do
		local ball, last = vector.create(0.6, -0.5, -0.5), Moves.swing(k, 1, 0, vector.create(0.6, -0.5, -0.5))
		for i = 1, 300 do
			local now = Moves.swing(k, 1, i / 100, ball)
			jump = math.max(jump, vector.magnitude(now.at - last.at)); last = now
			if now.at.x ~= now.at.x or now.tip.x ~= now.tip.x or now.look.x ~= now.look.x then lost ..= k end
		end
		if vector.magnitude(Moves.swing(k, 1, 1, ball).at - ball) > 1e-6 then lost ..= k .. " misses the ball " end
	end
	T.check("swings are smooth and meet the ball", lost == "" and jump < 0.09, string.format("%.3f m between frames %s", jump, lost))
	T.check("four venues", #Venues.order == 4 and #Venues.get("arena").shapes > 300)
end
