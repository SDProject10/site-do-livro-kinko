--!strict
-- The menus: one first screen, and one level below it. Everything the player picks is checked again by the server.
local GuiService = game:GetService("GuiService")
local Players = game:GetService("Players")
local SocialService = game:GetService("SocialService")
local UserInputService = game:GetService("UserInputService")
local Space = require("./Space")
local Ui = require("./Ui")
local Audio = require("./Audio")
local Controls = require("./Controls")
local Play = require("./Play")
local World = require("./World")
local Models = require("./Models")
local Hud = require("./Hud")
local Film = require("./Film")
local lib = Space.lib
local Words, Profile, Racket, Drills, Venues = lib("Words"), lib("Profile"), lib("Racket"), lib("Drills"), lib("Venues")
local make = Ui.make
local S = Space.S
local me = Players.LocalPlayer

local Menu: any = { p = Profile.new(), saved = true, slow = 0, courts = {}, ranking = {}, setup = { level = 1, format = "tiebreak", deuce = "star", seat = 1, venue = "sunset" }, screen = "" }
local queue: any, last: any = nil, nil
local pending: any = nil -- the server's answer after a match or a drill
local function W(k: string): string return Words.get(k, Menu.p.settings.language) end
local function named(id: string): string return W(if id == "star" then "star_" else id) end
local function send(w: any) Play.send(w) end

local gui = make("ScreenGui", { Name = "Menu", ResetOnSpawn = false, IgnoreGuiInset = false, DisplayOrder = 5, ZIndexBehavior = Enum.ZIndexBehavior.Sibling }, me:WaitForChild("PlayerGui"))
local back = make("ScreenGui", { Name = "Backdrop", ResetOnSpawn = false, IgnoreGuiInset = true, DisplayOrder = 4 }, me:WaitForChild("PlayerGui"))
local dim = make("Frame", { BackgroundColor3 = Ui.ink, Size = UDim2.fromScale(1, 1), BackgroundTransparency = 0.25 }, back)
local fadeGui = make("ScreenGui", { Name = "Fade", ResetOnSpawn = false, IgnoreGuiInset = true, DisplayOrder = 9 }, me:WaitForChild("PlayerGui"))
local dark = make("Frame", { BackgroundColor3 = Ui.ink, Size = UDim2.fromScale(1, 1) }, fadeGui)
local scale = make("UIScale", {}, gui)

function Menu.fade(on: boolean) dark.BackgroundTransparency = if on then 0 else 1 end

local function resize()
	local size = workspace.CurrentCamera.ViewportSize
	local k = math.clamp(math.min(size.X / 1000, size.Y / 600), 0.62, 1.35)
	if size.X < size.Y then k = math.clamp(size.X / 460, 0.62, 1.5) end
	scale.Scale, Hud.scale.Scale = k, k
end

-- ---- the frame every page sits in
local shop: any = nil
local function endShop()
	if shop then
		for _, r in shop.parts do r[1]:Destroy() end
		shop.folder:Destroy()
		shop = nil
	end
end
local function page(name: string, title: string?, wide: number?): Frame
	Menu.screen = name
	gui:FindFirstChildOfClass("ScrollingFrame") -- (kept simple: a page is always rebuilt)
	GuiService.SelectedObject = nil
	for _, o in gui:GetChildren() do if o:IsA("GuiObject") then o:Destroy() end end
	gui.Enabled, back.Enabled = true, true
	dim.BackgroundTransparency = if name == "home" then 0.62 elseif name == "racket" then 0.55 else 0.22
	Hud.show(nil)
	Controls.blocked, Play.paused = true, true
	UserInputService.MouseBehavior = Enum.MouseBehavior.Default
	UserInputService.MouseIconEnabled = true
	local narrow = workspace.CurrentCamera.ViewportSize.X < workspace.CurrentCamera.ViewportSize.Y
	local scroll = make("ScrollingFrame", { BackgroundTransparency = 1, Size = UDim2.fromScale(1, 1), CanvasSize = UDim2.new(), AutomaticCanvasSize = Enum.AutomaticSize.Y, ScrollBarThickness = 5, ScrollingDirection = Enum.ScrollingDirection.Y }, gui)
	local body = make("Frame", { Name = "Body", BackgroundTransparency = 1, AutomaticSize = Enum.AutomaticSize.Y, Size = if narrow then UDim2.new(1, -32, 0, 0) else UDim2.new(0, wide or 860, 0, 0), Position = UDim2.new(if name == "home" and not narrow then 0 else 0.5, if name == "home" and not narrow then 36 else 0, 0, 10), AnchorPoint = Vector2.new(if name == "home" and not narrow then 0 else 0.5, 0) }, scroll)
	Ui.list(body, 14)
	make("UIPadding", { PaddingBottom = UDim.new(0, 40) }, body)
	if title then
		local head = Ui.box(body)
		Ui.list(head, 14, true)
		Ui.button(head, "‹", "chip", function() if name == "pauseOptions" then Menu.pause() else Menu.go("home") end end, { TextSize = 26, Name = "Back" })
		Ui.label(head, W(title), 28, { Size = UDim2.new(1, -90, 0, 0) })
	end
	return body
end
local function focus(b: GuiObject?)
	if b and Controls.pad then GuiService.SelectedObject = b end
end
local function click(f: () -> ()): () -> () return function() Audio.play("tap", 0.5); f() end end
local function field(parent: Instance, title: string): Frame
	local f = Ui.box(parent)
	Ui.list(f, 8)
	Ui.label(f, title, 14, { TextColor3 = Ui.soft })
	return f
end
local function chips(parent: Instance, list: { any }, now: any, label: (any) -> string, pick: (any) -> ())
	local row = Ui.box(parent)
	Ui.list(row, 8, true, true)
	local all = {}
	for _, x in list do
		local b: any = nil
		b = Ui.button(row, label(x), if x == now then "picked" else "chip", click(function()
			for _, o in all do o.BackgroundColor3, o.TextColor3 = Ui.panel, Ui.text end
			b.BackgroundColor3, b.TextColor3 = Ui.lime, Ui.ink
			pick(x)
		end))
		table.insert(all, b)
	end
end
local function demo()
	endShop()
	if Play.kind ~= "demo" then
		World.venue(Menu.setup.venue, Menu.low())
		Play.demo()
		Audio.ambience(Menu.ambience())
	end
end
local AMBIENCE: any = { club = { hall = 1 }, sunset = { sea = 1 }, rooftop = { city = 1 }, arena = { crowd = 1, hall = 0.5 } }
function Menu.ambience(): any return AMBIENCE[World.id] or {} end
function Menu.low(): boolean
	local q = Menu.p.settings.quality
	return q == "low" or (q == "auto" and Menu.slow >= 2)
end

-- ---- pages
local pages: any = {}
function Menu.go(name: string, ...: any)
	queue = if name == "training" or name == "home" then nil else queue
	if name ~= "racket" then endShop() end
	pages[name](...)
end

function pages.home()
	demo()
	send({ k = "leave" })
	local p = Menu.p
	local level = Profile.level(p.xp)
	local body = page("home", nil, 440)
	Ui.label(body, "FOUR WALLS\nPADEL", 44, { FontFace = Font.fromEnum(Enum.Font.GothamBlack), LineHeight = 0.95 })
	Ui.label(body, W("tagline"), 16, { TextColor3 = Ui.soft })
	if not Menu.saved then Ui.label(body, W("saveOff"), 14, { TextColor3 = Color3.fromRGB(255, 176, 58) }) end
	local main = Ui.tile(body, W("quick"), W("quickOnline"), false, click(function() last = { k = "quick", seat = Menu.setup.seat }; Menu.wait(last) end), { Size = UDim2.new(1, 0, 0, 74), BackgroundColor3 = Ui.lime, Name = "Quick" })
	for _, o in main:GetDescendants() do if o:IsA("TextLabel") then o.TextColor3 = Ui.ink end end
	focus(main)
	local grid = Ui.box(body)
	make("UIGridLayout", { CellSize = UDim2.new(0.5, -5, 0, 74), CellPadding = UDim2.fromOffset(10, 10), SortOrder = Enum.SortOrder.LayoutOrder }, grid)
	Ui.tile(grid, W("training"), W("trainingNote"), true, click(function() Menu.go("training") end), { Name = "Training" })
	Ui.tile(grid, W("solo"), W("quickNote"), false, click(function() Menu.go("play", "solo") end), { Name = "Solo" })
	Ui.tile(grid, W("friends"), W("friendsNote"), false, click(function() Menu.go("play", "friends") end), { Name = "Friends" })
	Ui.tile(grid, W("tournament"), W("tournamentNote"), false, click(function() Menu.go("tournament") end), { Name = "Tournament" })
	Ui.tile(grid, W("racket"), "", false, click(function() Menu.go("racket") end), { Name = "Racket" })
	Ui.tile(grid, W("profile"), W("level") .. " " .. level, false, click(function() Menu.go("profile") end), { Name = "Profile" })
	local today = field(body, W("today"))
	for _, t in Profile.daily(p.day) do
		local n = math.min(t.goal, p.counts[t.count] or 0)
		Ui.label(today, W(t.id) .. "   " .. n .. "/" .. t.goal, 15)
		Ui.bar(today, n / t.goal)
	end
	Menu.list = field(body, W("courts"))
	Menu.drawCourts()
	Ui.button(body, W("options"), "plain", click(function() Menu.go("options") end), { Name = "Options" })
end
function Menu.drawCourts()
	local f = Menu.list
	if Menu.screen ~= "home" or not f or not f.Parent then return end
	for _, o in f:GetChildren() do if o.Name == "Row" then o:Destroy() end end
	if #Menu.courts == 0 then Ui.label(f, W("noCourts"), 14, { TextColor3 = Ui.soft, Name = "Row" }) end
	for _, c in Menu.courts do
		local row = Ui.box(f, { Name = "Row" })
		Ui.list(row, 8, true)
		Ui.label(row, W(c.venue) .. "\n" .. table.concat(c.names, ", "), 14, { Size = UDim2.new(1, -210, 0, 0) })
		if c.join then Ui.button(row, W("join"), "picked", click(function() last = { k = "quick" }; Menu.wait({ k = "enter", id = c.id }) end)) end
		Ui.button(row, W("watch"), "chip", click(function() Menu.wait({ k = "watch", id = c.id }) end))
	end
end

function pages.play(kind: string)
	demo()
	local set = Menu.setup
	local body = page("play", if kind == "friends" then "friends" else "solo")
	if kind == "friends" then
		Ui.label(body, W("friendsNote") .. ". " .. W("waiting"), 15, { TextColor3 = Ui.soft })
		local ok, can = pcall(function() return SocialService:CanSendGameInviteAsync(me) end)
		if ok and can then Ui.button(body, W("invite"), "plain", click(function() pcall(function() SocialService:PromptGameInvite(me) end) end), { Size = UDim2.fromOffset(260, 50) }) end
	else chips(field(body, W("opponents")), { 1, 2, 3, 4 }, set.level, function(x) return W("bot" .. x) end, function(x) set.level = x end) end
	chips(field(body, W("format")), { "tiebreak", "short", "set", "fullSuper", "full" }, set.format, W, function(x) set.format = x end)
	chips(field(body, W("side")), { 1, 2 }, set.seat, function(x) return W(if x == 1 then "left" else "right") end, function(x) set.seat = x end)
	chips(field(body, W("venue")), Venues.order, set.venue, W, function(x) set.venue = x; World.venue(x, Menu.low()); Audio.ambience(Menu.ambience()) end)
	chips(field(body, W("deuce")), { "star", "golden", "advantage" }, set.deuce, W, function(x) set.deuce = x end)
	focus(Ui.button(body, W("start"), "main", click(function()
		last = { k = kind, level = set.level, format = set.format, deuce = set.deuce, seat = set.seat, venue = set.venue }
		Menu.wait(last)
	end), { Size = UDim2.fromOffset(360, 60), Name = "Start" }))
end

function pages.training()
	demo()
	local p = Menu.p
	local body = page("training", "training")
	local s = field(body, W("session"))
	local row = Ui.box(s)
	Ui.list(row, 8, true, true)
	local function session(list: { string }) return click(function() queue = { list = list, at = 1, got = 0 }; Menu.drill(list[1]) end) end
	focus(Ui.button(row, W("s_mine"), "picked", session(Profile.plan(p)), { Name = "Mine" }))
	for _, x in Drills.sessions do Ui.button(row, W("s_" .. x.id), "chip", session(x.list)) end
	Ui.label(s, W("sessionNote"), 14, { TextColor3 = Ui.soft })
	for _, g in { "glass", "net", "air", "tactic", "head" } do
		local f = field(body, W("g_" .. g))
		local grid = Ui.box(f)
		make("UIGridLayout", { CellSize = UDim2.fromOffset(204, 70), CellPadding = UDim2.fromOffset(10, 10), SortOrder = Enum.SortOrder.LayoutOrder }, grid)
		for _, d in Drills.list do
			if d.group == g then Ui.tile(grid, W("d_" .. d.id), Ui.stars(p.stars[d.id] or 0) .. (if p.scores[d.id] then "   " .. p.scores[d.id] else ""), false, click(function() queue = nil; Menu.drill(d.id) end), { Name = "Drill_" .. d.id }) end
		end
	end
end

function pages.tournament()
	demo()
	local p, set = Menu.p, Menu.setup
	local body = page("tournament", "tournament")
	Ui.label(body, W("tournamentNote"), 16, { TextColor3 = Ui.soft })
	local row = Ui.box(body)
	make("UIGridLayout", { CellSize = UDim2.fromOffset(204, 80), CellPadding = UDim2.fromOffset(10, 10), SortOrder = Enum.SortOrder.LayoutOrder }, row)
	for r = 1, 3 do
		local t = Ui.tile(row, W("round" .. r), W("bot" .. math.min(4, r + math.min(1, p.cups))), false, function() end, { AutoButtonColor = false, Active = false, Selectable = false })
		if r <= p.cup then t.BackgroundColor3 = Ui.lime; for _, o in t:GetDescendants() do if o:IsA("TextLabel") then o.TextColor3 = Ui.ink end end elseif r == p.cup + 1 then t.BackgroundColor3 = Ui.clay end
	end
	chips(field(body, W("side")), { 1, 2 }, set.seat, function(x) return W(if x == 1 then "left" else "right") end, function(x) set.seat = x end)
	focus(Ui.button(body, W("round" .. (p.cup + 1)), "main", click(function() last = { k = "cup", seat = set.seat }; Menu.wait(last) end), { Size = UDim2.fromOffset(360, 60), Name = "Start" }))
end

function pages.racket(tab: string?)
	local p = Menu.p
	local level = Profile.level(p.xp)
	local mode = tab or "feel"
	if not shop then
		Play.stop()
		local folder = Instance.new("Folder")
		folder.Name, folder.Parent = "Workshop", workspace
		shop = { folder = folder, parts = {}, turn = 0 }
	end
	for _, r in shop.parts do r[1]:Destroy() end
	shop.parts = Models.racket(p.racket, shop.folder)
	local body = page("racket", "racket", 520)
	local narrow = workspace.CurrentCamera.ViewportSize.X < workspace.CurrentCamera.ViewportSize.Y
	if narrow then Ui.box(body, { Size = UDim2.new(1, 0, 0, 230), AutomaticSize = Enum.AutomaticSize.None }) else body.Position, body.AnchorPoint = UDim2.new(1, -30, 0, 10), Vector2.new(1, 0) end
	local row = Ui.box(body)
	Ui.list(row, 8, true)
	Ui.button(row, W("feelTab"), if mode == "feel" then "picked" else "chip", click(function() Menu.go("racket", "feel") end))
	Ui.button(row, W("lookTab"), if mode == "look" then "picked" else "chip", click(function() Menu.go("racket", "look") end), { Name = "Look" })
	if mode == "feel" then
		local stats = Racket.stats(p.racket)
		local f = Ui.box(body)
		Ui.list(f, 6)
		for _, k in { "power", "control", "spin", "sweet", "speed" } do Ui.label(f, W(k), 14); Ui.bar(f, math.clamp(0.5 + stats[k] * 0.06, 0.06, 1)) end
		Ui.label(f, W("racketNote"), 13, { TextColor3 = Ui.soft })
	end
	for _, part in Racket.parts do
		if part.look == (mode == "look") then
			local f = field(body, W("p_" .. part.id))
			local r = Ui.box(f)
			Ui.list(r, 8, true, true)
			for _, o in part.options do
				local open = o.level <= level
				local b = Ui.button(r, named(o.id) .. (if open then "" else " · " .. W("unlockAt") .. " " .. o.level), if p.racket[part.id] == o.id then "picked" else "chip", click(function()
					if not open then return end
					p.racket[part.id] = o.id
					send({ k = "racket", build = p.racket })
					local at = (gui:FindFirstChildOfClass("ScrollingFrame") :: ScrollingFrame).CanvasPosition
					Menu.go("racket", mode)
					task.defer(function() local s = gui:FindFirstChildOfClass("ScrollingFrame"); if s then s.CanvasPosition = at end end)
				end), { AutoButtonColor = open })
				if not open then b.TextTransparency, b.BackgroundTransparency = 0.5, 0.4 end
				local c = Racket.colours[o.id]
				if part.look and c then make("UIStroke", { Name = "Colour", Color = Space.color(c), Thickness = 3, ApplyStrokeMode = Enum.ApplyStrokeMode.Border }, b) end
			end
		end
	end
end

function pages.profile()
	demo()
	send({ k = "ranking" })
	local p = Menu.p
	local level, left, need = Profile.level(p.xp)
	local body = page("profile", "profile")
	Ui.label(body, W("level") .. " " .. level .. "     " .. left .. "/" .. need, 24)
	Ui.bar(body, left / need)
	local grid = Ui.box(body)
	make("UIGridLayout", { CellSize = UDim2.fromOffset(115, 62), CellPadding = UDim2.fromOffset(8, 8), SortOrder = Enum.SortOrder.LayoutOrder }, grid)
	for _, x in { { "matches", p.matches }, { "wins", p.wins }, { "winners", p.winners }, { "errors", p.errors }, { "glassShots", p.glass }, { "longest", p.longest }, { "fastest", p.fastest .. " km/h" } } do
		local f = Ui.box(grid)
		Ui.list(f, 0)
		Ui.label(f, tostring(x[2]), 22)
		Ui.label(f, W(x[1] :: string), 13, { TextColor3 = Ui.soft })
	end
	local skills = field(body, W("skills"))
	for _, k in Drills.skills do
		Ui.label(skills, W("k_" .. k) .. "   " .. (if p.skills[k] then tostring(p.skills[k]) else W("notYet")), 15)
		Ui.bar(skills, (p.skills[k] or 0) / 100)
	end
	local days = 0
	for _ in p.weekDays do days += 1 end
	local week = field(body, W("week"))
	Ui.label(week, W("weekNote") .. "   " .. math.min(2, days) .. "/2", 15)
	Ui.bar(week, days / 2)
	local badges = Ui.box(field(body, W("badges")))
	Ui.list(badges, 8, true, true)
	for _, b in Profile.badges do Ui.button(badges, W("b_" .. b), if p.badges[b] then "picked" else "chip", function() end, { TextTransparency = if p.badges[b] then 0 else 0.5, AutoButtonColor = false, Active = false, Selectable = false }) end
	Menu.top = field(body, W("ranking"))
	Menu.drawRanking()
end
function Menu.drawRanking()
	local f = Menu.top
	if Menu.screen ~= "profile" or not f or not f.Parent then return end
	for _, o in f:GetChildren() do if o.Name == "Row" then o:Destroy() end end
	for i, x in Menu.ranking do Ui.label(f, i .. ".  " .. x[1] .. "   " .. x[2] .. " " .. string.lower(W("wins")), 15, { Name = "Row" }) end
end

local function options(name: string)
	local p = Menu.p
	local body = page(name, "options")
	for _, s in Profile.settings do
		local list = table.clone(s.options)
		if s.id == "fov" then table.sort(list, function(x: string, y: string) return (tonumber(x) or 0) < (tonumber(y) or 0) end) end
		chips(field(body, W("o_" .. s.id)), list, p.settings[s.id], function(o) return if s.id == "fov" then o .. "°" elseif s.id == "language" then Words.names[o] else W(o) end, function(o)
			p.settings[s.id] = o
			send({ k = "set", id = s.id, value = o })
			Menu.apply()
			if s.id == "language" then options(name) end
		end)
	end
	local how = field(body, W("howRing"))
	for _, k in Controls.how() do Ui.label(how, W(k), 15) end
end
function pages.options() demo(); options("options") end

function Menu.apply()
	local s = Menu.p.settings
	Play.settings, Hud.language, Hud.matches, Hud.best = s, s.language, Menu.p.matches, Menu.p.scores
	Audio.volume(({ on = 1, low_ = 0.35, off = 0 } :: any)[s.sound] or 1)
	local c = ({ normal = { 0xd8ff3e, 0xff7a4d }, redgreen = { 0x7fd6ff, 0xffb347 }, blueyellow = { 0xff9fc4, 0x6ff0c8 }, contrast = { 0xffff00, 0xffffff } } :: any)[s.colours]
	local good, aim = Color3.fromHex(string.format("%06x", c[1])), Color3.fromHex(string.format("%06x", c[2]))
	Ui.good, Ui.bad = good, aim
	World.colours(good, aim)
	World.medium = s.quality == "medium" or (s.quality == "auto" and Menu.slow == 1)
	Film.on, Film.light = s.replays ~= "off", Menu.low() or World.medium
	if World.id ~= "" then World.venue(World.id, Menu.low()) end
	if Play.me and Play.kind == "drill" then Play.me.hand, Play.me.assisted = if s.hand == "leftHand" then -1 else 1, s.mode == "assisted" end
end

-- ---- cards on top of the court
local function card(name: string): Frame
	Menu.screen = name
	GuiService.SelectedObject = nil
	for _, o in gui:GetChildren() do if o:IsA("GuiObject") then o:Destroy() end end
	gui.Enabled, back.Enabled, dim.BackgroundTransparency = true, true, 0.45
	Controls.blocked, Play.paused = true, true
	Controls.drop()
	UserInputService.MouseBehavior = Enum.MouseBehavior.Default
	UserInputService.MouseIconEnabled = true
	local small = workspace.CurrentCamera.ViewportSize
	local scroll = make("ScrollingFrame", { BackgroundTransparency = 1, Size = UDim2.fromScale(1, 1), CanvasSize = UDim2.new(), AutomaticCanvasSize = Enum.AutomaticSize.Y, ScrollBarThickness = 5 }, gui)
	local f = make("Frame", { Name = "Card", BackgroundColor3 = Ui.ink, BackgroundTransparency = 0.04, AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, 0, if small.Y > small.X then 0.18 else 0.06, 0), Size = UDim2.new(0, math.min(520, small.X / scale.Scale - 28), 0, 0), AutomaticSize = Enum.AutomaticSize.Y }, scroll)
	Ui.round(f, 16)
	Ui.pad(f, 22, 20)
	Ui.list(f, 10)
	return f
end
local function enter(kind: string)
	GuiService.SelectedObject = nil
	for _, o in gui:GetChildren() do if o:IsA("GuiObject") then o:Destroy() end end
	gui.Enabled, back.Enabled = false, false
	Menu.screen = "court"
	Controls.drop()
	Controls.blocked, Play.paused = false, false
	GuiService.SelectedObject = nil
	Hud.show(kind)
	Hud.resume()
end
local function resume()
	if Play.m and Play.m.mirror then send({ k = "pause", on = false }) end
	enter(Play.kind)
end
function Menu.pause()
	if Menu.screen ~= "court" and Menu.screen ~= "pauseOptions" then
		if Menu.screen == "pause" then resume() end
		return
	end
	if Play.m and Play.m.mirror then send({ k = "pause", on = true }) end
	local f = card("pause")
	Ui.label(f, W("menu"), 28)
	focus(Ui.button(f, W("resume"), "main", click(resume), { Name = "Resume" }))
	Ui.button(f, W("options"), "plain", click(function() options("pauseOptions") end))
	Ui.button(f, W("leave"), "plain", click(function() local to = if Play.kind == "drill" then "training" else "home"; Play.stop(); Menu.go(to) end), { Name = "Leave" })
end
Hud.menu = function() Menu.pause() end
-- the circle (B) button: out of a page, or on with the match
function Menu.back()
	if Menu.screen == "pause" then Menu.pause()
	elseif Menu.screen == "pauseOptions" then Menu.screen = "court"; Menu.pause()
	elseif Menu.screen == "play" or Menu.screen == "training" or Menu.screen == "tournament" or Menu.screen == "racket" or Menu.screen == "profile" or Menu.screen == "options" then Menu.go("home") end
end
Controls.act = function(what: string)
	if what == "back" then Menu.back()
	elseif what == "menu" then Menu.pause() elseif Menu.screen == "court" then Hud.answer(tonumber(what) or 1) end
end

local function intro(keys: { string }, title: string)
	local how = Controls.how()
	local f = card("intro")
	Ui.label(f, W(title), 28)
	for _, k in keys do Ui.label(f, W(k), 17) end
	local seen = if Controls.pad then "pad" else "keys"
	if not Menu.p.seen[seen] then
		for _, k in how do Ui.label(f, W(k), 15, { TextColor3 = Ui.soft }) end
		Menu.p.seen[seen] = true
		send({ k = "seen", id = seen })
	end
	focus(Ui.button(f, W("start"), "main", click(resume), { Name = "Go" }))
end

-- ---- matches
function Menu.wait(w: any)
	Menu.fade(true)
	send(w)
	task.delay(6, function() Menu.fade(false) end) -- never leave anybody in the dark
end
function Menu.state(state: any, watch: boolean)
	endShop()
	World.venue(state.venue, Menu.low())
	Audio.ambience(Menu.ambience())
	pending = nil
	Hud.points = { 0, 0 }
	Play.online(state, if watch then 0 else me.UserId, { racket = Menu.p.racket })
	enter(Play.kind)
	Menu.fade(false)
	if watch then Hud.say(W("watching"), W(state.venue), 2.5)
	elseif not Menu.p.seen.how then
		Menu.p.seen.how = true
		send({ k = "seen", id = "how" })
		if state.kind == "solo" or state.kind == "cup" then send({ k = "pause", on = true }); intro({ "howRing" }, "play") else Hud.say("", W("howRing"), 6) end
	elseif state.kind == "quick" or state.kind == "friends" then Hud.say(W(state.kind), W("waiting"), 3) end
end
local function newsList(f: Frame, news: { any })
	local xp = 0
	for _, n in news do
		local a: string?, b: string = nil, ""
		if n.kind == "xp" then xp += n.amount
		elseif n.kind == "level" then
			a = W("level") .. " " .. tostring(n.level)
			local names = {}
			for _, o in n.opened do table.insert(names, named(o)) end
			if #names > 0 then b = W("unlocked") .. ": " .. table.concat(names, ", ") end
		elseif n.kind == "badge" then a, b = W("badges"), W("b_" .. n.id)
		elseif n.kind == "task" then a, b = W("today"), W(n.id)
		elseif n.kind == "record" then a, b = W("best"), tostring(n.score)
		elseif n.kind == "week" then a, b = W("week"), "2/2" end
		if a then Ui.label(f, `{a}   {b}`, 16, { TextColor3 = Ui.lime }) end
	end
	if xp > 0 then Ui.label(f, "+" .. xp .. " " .. W("xp"), 16, { TextColor3 = Ui.soft }) end
end
local function results()
	local x = pending
	if not x or not Play.m or Play.kind ~= "match" then return end
	pending = nil
	local r = x.result
	local f = card("end")
	Ui.label(f, W(if r.final then "cupWon" elseif r.won then "win" else "lose"), 32)
	local s, mine, text = Play.m.score, Play.me.pair, ""
	if s.format == "tiebreak" then text = Hud.points[1] .. " - " .. Hud.points[2] else for _, h in s.history do text ..= h[mine] .. "-" .. h[3 - mine] .. "   " end end
	Ui.label(f, text, 30, { TextColor3 = Ui.lime })
	if r.cup and not r.won then Ui.label(f, W("cupLost"), 16) end
	Ui.label(f, W("winners") .. " " .. r.winners .. "     " .. W("errors") .. " " .. r.errors .. "     " .. W("glassShots") .. " " .. r.glass, 16)
	Ui.label(f, W("longest") .. " " .. r.longest .. "     " .. W("fastest") .. " " .. math.floor(r.best * 3.6 + 0.5) .. " km/h", 16)
	newsList(f, x.news)
	if r.cup then focus(Ui.button(f, W("next"), "main", click(function() Menu.go("tournament") end)))
	else
		focus(Ui.button(f, W("again_"), "main", click(function() send({ k = "again" }); if Play.kind == "match" then enter("match") end end), { Name = "Again" }))
		if last and (last.k == "quick" or last.k == "friends") then Ui.label(f, W("nextSoon"), 14, { TextColor3 = Ui.soft }) end
		Ui.button(f, W("menu"), "plain", click(function() Menu.go("home") end), { Name = "Home" })
	end
	Audio.play(if r.won then "win" else "game", 0.6)
	if r.won then Audio.play("cheer", 0.5); World.cheer(1) end
end
Play.on.match = function(e: any)
	Hud.score()
	local m = Play.m
	local function done() if Menu.screen == "court" and Play.m == m then results() end end
	if not Film.on or Play.kind ~= "match" then task.delay(1.9, done); return end
	Audio.play("cheer", 0.45)
	World.cheer(1)
	task.delay(0.9, function()
		if Play.m ~= m or Menu.screen ~= "court" then return end
		local side, x, z, n = Space.lib("Match").sideOf(m, e.pair), 0, 0, 0
		for _, s in m.seats do if s.pair == e.pair then x += s.pos.x; z += math.abs(s.pos.z); n += 1 end end
		Film.begin("win", { pair = e.pair, mid = vector.create(math.clamp(x / n, -2.4, 2.4), 0, side * math.clamp(z / n, 3.2, 6)) })
	end)
	Play.on.film = function(kind: string) if kind == "win" then done() end end
end

-- ---- drills
function Menu.drill(id: string)
	Menu.fade(true)
	endShop()
	World.venue(Menu.setup.venue, Menu.low())
	send({ k = "drill", id = id })
	local s = Menu.p.settings
	Play.drill(id, { racket = Menu.p.racket, assisted = s.mode == "assisted", hand = if s.hand == "leftHand" then -1 else 1, user = me.UserId })
	last = { drill = id }
	Hud.show("drill")
	intro({ "h_" .. id }, "d_" .. id)
	Menu.fade(false)
end
local function sessionDone()
	Play.stop()
	demo()
	local weak, stars = queue.list[1], 9
	for _, id in queue.list do local n = Menu.p.stars[id] or 0; if n < stars then weak, stars = id, n end end
	local f = card("end")
	Ui.label(f, W("sessionDone"), 30)
	Ui.label(f, queue.got .. "/" .. #queue.list * 3 .. " ★", 28, { TextColor3 = Ui.lime })
	Ui.label(f, W("takeToCourt"), 18)
	Ui.label(f, W("h_" .. weak), 16)
	focus(Ui.button(f, W("done"), "main", click(function() Menu.go("training") end)))
	Audio.play("win", 0.6)
end
Play.on.done = function(d: any)
	send({ k = "drilled", e = { score = d.score, rating = d.rating } })
	if queue then queue.got += d.stars end
	Audio.play(if d.stars > 0 then "star" else "game", 0.6)
	local f = card("end")
	Ui.label(f, W("d_" .. d.id), 28)
	Ui.label(f, Ui.stars(d.stars), 44, { TextColor3 = Ui.lime })
	Ui.label(f, if d.max > 0 then d.score .. "/" .. d.max else tostring(d.score), 30)
	if d.stars < 3 then Ui.label(f, W("h_" .. d.id), 16) end
	Menu.newsAt = Ui.box(f)
	Ui.list(Menu.newsAt, 6)
	if queue then
		focus(Ui.button(f, W("next"), "main", click(function()
			queue.at += 1
			if queue.at <= #queue.list then Menu.drill(queue.list[queue.at]) else sessionDone() end
		end), { Name = "Next" }))
	else focus(Ui.button(f, W("again_"), "main", click(function() Menu.drill(d.id) end), { Name = "Again" })) end
	Ui.button(f, W(if queue then "again_" else "menu"), "plain", click(function() if queue then queue.got -= d.stars; Menu.drill(d.id) else Play.stop(); Menu.go("training") end end), { Name = "Home" })
end

-- ---- news from the server
function Menu.hear(w: any)
	if w.k == "profile" then
		local first = Menu.known ~= true
		Menu.p, Menu.known = w.p, true
		if w.saved ~= nil then Menu.saved = w.saved end
		Menu.apply()
		if w.result then
			pending = w
			if Menu.screen ~= "court" then return end
		elseif w.news and Menu.newsAt and Menu.newsAt.Parent then newsList(Menu.newsAt, w.news)
		elseif first then Menu.go("home"); Menu.fade(false) end
	elseif w.k == "state" then Menu.state(w.state, w.watch == true)
	elseif w.k == "news" then
		for _, e in w.list do
			if e.kind == "state" and Play.kind ~= "none" then -- the next match on the same court
				local watch = Play.kind == "watch"
				if Menu.screen == "end" or Menu.screen == "court" then Menu.state(e.state, watch) end
				return
			end
		end
		Play.receive(w.list)
	elseif w.k == "courts" then Menu.courts = w.list; Menu.drawCourts()
	elseif w.k == "ranking" then Menu.ranking = w.list; Menu.drawRanking()
	elseif w.k == "gone" then Play.stop(); Menu.go("home")
	elseif w.k == "full" then Menu.fade(false); Menu.go("home"); Ui.label(gui:FindFirstChildOfClass("ScrollingFrame"):FindFirstChild("Body") :: any, W("courtFull"), 16, { LayoutOrder = -1, TextColor3 = Color3.fromRGB(255, 176, 58) }) end
end

-- with a controller something must always be selected while buttons are on the screen, and nothing on the court
local lastText, lastAt = "", Vector2.zero
local function steer()
	local now = GuiService.SelectedObject
	local ask = Hud.gui:FindFirstChild("Ask") :: any
	local box: any = if not Controls.pad then nil elseif gui.Enabled and Menu.screen ~= "court" then gui elseif Hud.asking() then ask else nil
	if not box then
		if now and (now:IsDescendantOf(gui) or now:IsDescendantOf(Hud.gui)) then GuiService.SelectedObject = nil end
		return
	end
	if now and now:IsDescendantOf(box) then lastText, lastAt = (now :: any).Text or "", now.AbsolutePosition; return end
	if now and not now:IsDescendantOf(gui) and not now:IsDescendantOf(Hud.gui) then return end -- a Roblox menu is open
	local best: any, least = nil, math.huge
	for i, b in box:GetDescendants() do
		if b:IsA("TextButton") and b.Selectable and b.Visible and b.Active then
			local far = if b.Text ~= "" and b.Text == lastText then (b.AbsolutePosition - lastAt).Magnitude elseif b.BackgroundColor3 == Ui.lime then 1e5 + i elseif b.Name ~= "Back" then 2e5 + i else 3e5 + i
			if far < least then best, least = b, far end
		end
	end
	GuiService.SelectedObject = best
end

-- the Blender models arrive a few seconds after the start: change to them behind the menu or between two points
local look = 0
function Menu.arrivals(dt: number)
	look += dt
	if look < 1.5 then return end
	look = 0
	local m = Play.m
	if shop or World.id == "" or (m and (m.stage == "live" or m.stage == "drop") and Play.kind ~= "demo") or Film.scene then return end
	if (World.how ~= "blender" or not World.fine) and Models.pack("court") and Models.pack("world_" .. World.id) and Models.pack("props") and Models.pack("fans") then World.venue(World.id, Menu.low()) end
	if not Play.sculpted and Models.pack("player") then Play.sculpted = true; Play.redress() end
end
function Menu.racketsReady() if not shop then Play.redress() end end

function Menu.frame(dt: number)
	Menu.arrivals(dt)
	if shop then
		shop.turn += dt * 0.7
		local camera = workspace.CurrentCamera
		local wide = camera.ViewportSize.X > camera.ViewportSize.Y
		camera.FieldOfView = 40
		camera.CFrame = CFrame.new(0, 1.35 * S, 3.2 * S) * CFrame.Angles(-0.02, 0, 0)
		local at = CFrame.new((if wide then -0.27 else 0) * S, (if wide then 1.36 else 1.58) * S, 2.1 * S) * CFrame.Angles(0, math.sin(shop.turn) * 0.9 + math.pi, 0) * CFrame.Angles(0, 0, 0.2)
		for _, r in shop.parts do r[1].CFrame = at * r[2] end
	end
	steer()
	-- hide and lock the mouse pointer only while playing with a mouse
	local lock = Menu.screen == "court" and Play.kind ~= "watch" and not Controls.touch and not Controls.pad and UserInputService.MouseEnabled and not Hud.gui.Ask.Visible
	UserInputService.MouseBehavior = if lock then Enum.MouseBehavior.LockCenter else Enum.MouseBehavior.Default
	UserInputService.MouseIconEnabled = not lock
end

workspace.CurrentCamera:GetPropertyChangedSignal("ViewportSize"):Connect(resize)
resize()
return Menu
