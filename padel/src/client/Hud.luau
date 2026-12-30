--!strict
-- What you see while playing: the score, who serves, one line of news, an optional timing cue, and the touch keys. Nothing more.
local Players = game:GetService("Players")
local GuiService = game:GetService("GuiService")
local Space = require("./Space")
local Ui = require("./Ui")
local Audio = require("./Audio")
local Controls = require("./Controls")
local Play = require("./Play")
local World = require("./World")
local Film = require("./Film")
local Words, Score, Coach = Space.lib("Words"), Space.lib("Score"), Space.lib("Coach")
local make = Ui.make

local Hud: any = { language = "en", points = { 0, 0 }, matches = 9, best = {}, menu = function() end }
local function W(k: string): string return Words.get(k, Hud.language) end

local gui = make("ScreenGui", { Name = "Court", ResetOnSpawn = false, IgnoreGuiInset = false, DisplayOrder = 1, Enabled = false, ZIndexBehavior = Enum.ZIndexBehavior.Sibling }, Players.LocalPlayer:WaitForChild("PlayerGui"))
Hud.gui = gui
local scale = make("UIScale", {}, gui)
Hud.scale = scale

-- score
local board = make("Frame", { Name = "Score", BackgroundColor3 = Ui.ink, BackgroundTransparency = 0.18, Position = UDim2.fromOffset(12, 6), Size = UDim2.fromOffset(230, 70) }, gui)
Ui.round(board, 10)
local rows: { any } = {}
for i = 1, 2 do
	local y = (i - 1) * 33 + 3
	rows[i] = {
		dot = make("Frame", { BackgroundColor3 = Ui.lime, Position = UDim2.fromOffset(12, y + 12), Size = UDim2.fromOffset(8, 8), Visible = false }, board),
		name = make("TextLabel", { BackgroundTransparency = 1, Position = UDim2.fromOffset(28, y), Size = UDim2.fromOffset(74, 32), Font = Enum.Font.GothamBold, TextSize = 16, TextColor3 = Ui.text, TextXAlignment = Enum.TextXAlignment.Left, Text = "" }, board),
		games = make("TextLabel", { BackgroundTransparency = 1, Position = UDim2.fromOffset(98, y), Size = UDim2.fromOffset(74, 32), Font = Enum.Font.GothamBold, TextSize = 18, TextColor3 = Ui.soft, TextXAlignment = Enum.TextXAlignment.Right, Text = "" }, board),
		points = make("TextLabel", { BackgroundTransparency = 1, Position = UDim2.fromOffset(174, y), Size = UDim2.fromOffset(46, 32), Font = Enum.Font.GothamBlack, TextSize = 22, TextColor3 = Ui.lime, TextXAlignment = Enum.TextXAlignment.Right, Text = "" }, board),
	}
	Ui.round(rows[i].dot, 4)
end
local drill = make("TextLabel", { Name = "Drill", BackgroundColor3 = Ui.ink, BackgroundTransparency = 0.18, Position = UDim2.fromOffset(12, 6), Size = UDim2.fromOffset(0, 44), AutomaticSize = Enum.AutomaticSize.X, Font = Enum.Font.GothamBold, TextSize = 17, TextColor3 = Ui.text, RichText = true, Text = "", Visible = false }, gui)
Ui.round(drill, 10)
Ui.pad(drill, 16, 0)

local menu = make("TextButton", { Name = "Pause", Text = "≡", TextSize = 28, Font = Enum.Font.GothamBold, TextColor3 = Ui.text, BackgroundColor3 = Ui.ink, BackgroundTransparency = 0.18, AnchorPoint = Vector2.new(1, 0), Position = UDim2.new(1, -12, 0, 6), Size = UDim2.fromOffset(48, 48) }, gui)
Ui.round(menu, 10)
menu.Activated:Connect(function() Hud.menu() end)

-- news and cue
local news = make("TextLabel", { Name = "News", BackgroundTransparency = 1, AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, 0, 0.06, 52), Size = UDim2.new(1, -24, 0, 44), TextWrapped = true, Font = Enum.Font.GothamBlack, TextSize = 34, TextColor3 = Ui.text, TextStrokeTransparency = 0.45, TextStrokeColor3 = Ui.ink, Text = "" }, gui)
local note = make("TextLabel", { Name = "Note", BackgroundTransparency = 1, AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, 0, 0.06, 98), Size = UDim2.new(1, -60, 0, 48), TextWrapped = true, TextYAlignment = Enum.TextYAlignment.Top, Font = Enum.Font.GothamMedium, TextSize = 18, TextColor3 = Ui.text, TextStrokeTransparency = 0.45, TextStrokeColor3 = Ui.ink, Text = "" }, gui)
local cue = make("TextLabel", { Name = "Cue", BackgroundTransparency = 1, AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.fromScale(0.5, 0.64), Size = UDim2.fromOffset(420, 30), Font = Enum.Font.GothamBold, TextSize = 22, TextStrokeTransparency = 0.45, TextStrokeColor3 = Ui.ink, Text = "" }, gui)
local detail = make("TextLabel", { Name = "Detail", BackgroundTransparency = 1, AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.new(0.5, 0, 0.64, 29), Size = UDim2.fromOffset(420, 22), Font = Enum.Font.GothamMedium, TextSize = 16, TextColor3 = Ui.text, TextStrokeTransparency = 0.45, TextStrokeColor3 = Ui.ink, Text = "" }, gui)
local power = make("Frame", { Name = "Power", BackgroundColor3 = Ui.ink, BackgroundTransparency = 0.4, AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.fromScale(0.5, 0.6), Size = UDim2.fromOffset(130, 8), Visible = false }, gui)
Ui.round(power, 4)
local fill = make("Frame", { BackgroundColor3 = Ui.lime, Size = UDim2.fromScale(0, 1) }, power)
Ui.round(fill, 4)
local dot = make("Frame", { Name = "Dot", BackgroundColor3 = Ui.text, BackgroundTransparency = 0.25, AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.5), Size = UDim2.fromOffset(5, 5), Visible = false }, gui)
Ui.round(dot, 3)
local arrows: any = {}
for _, a in { { "l", 0.03, "‹" }, { "r", 0.97, "›" } } do
	arrows[a[1]] = make("TextLabel", { Name = "Where", BackgroundTransparency = 1, AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(a[2] :: any, 0.45), Size = UDim2.fromOffset(60, 90), Font = Enum.Font.GothamBlack, TextSize = 90, TextColor3 = Ui.lime, TextStrokeTransparency = 0.4, Text = a[3], Visible = false }, gui)
end
-- darker edges while the view turns fast, for people who get motion sick
local shade = make("ScreenGui", { Name = "Shade", ResetOnSpawn = false, IgnoreGuiInset = true, DisplayOrder = 0, Enabled = false }, Players.LocalPlayer:WaitForChild("PlayerGui"))
local edges = {}
for i, turn in { 0, 90, 180, 270 } do
	local f = make("Frame", { BackgroundColor3 = Color3.new(), Size = if i % 2 == 1 then UDim2.fromScale(0.3, 1) else UDim2.fromScale(1, 0.3), Position = if i == 2 or i == 1 then UDim2.new() elseif i == 3 then UDim2.fromScale(0.7, 0) else UDim2.fromScale(0, 0.7) }, shade)
	make("UIGradient", { Rotation = turn, Transparency = NumberSequence.new(0, 1) }, f)
	edges[i] = f
end

-- ---- touch keys
local keys = make("Frame", { Name = "Keys", BackgroundTransparency = 1, Size = UDim2.fromScale(1, 1), Visible = false }, gui)
local function circle(name: string, size: number, at: UDim2): Frame
	local f = make("Frame", { Name = name, BackgroundColor3 = Ui.ink, BackgroundTransparency = 0.55, AnchorPoint = Vector2.new(0.5, 0.5), Size = UDim2.fromOffset(size, size), Position = at }, keys)
	make("UICorner", { CornerRadius = UDim.new(0.5, 0) }, f)
	make("UIStroke", { Color = Ui.text, Transparency = 0.45, Thickness = 2 }, f)
	return f
end
local base = circle("Stick", 112, UDim2.new(0, 100, 1, -110))
local nub = make("Frame", { BackgroundColor3 = Ui.text, BackgroundTransparency = 0.25, AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.5), Size = UDim2.fromOffset(50, 50) }, base)
make("UICorner", { CornerRadius = UDim.new(0.5, 0) }, nub)
Controls.stick = function(on: boolean, at: Vector2, knob: Vector2)
	local k = scale.Scale
	local top = gui.AbsolutePosition.Y
	if on then
		base.Position = UDim2.fromOffset(at.X / k, (at.Y - top) / k)
		nub.Position = UDim2.new(0.5, (knob.X - at.X) / k, 0.5, (knob.Y - at.Y) / k)
	else base.Position, nub.Position = UDim2.new(0, 100, 1, -110), UDim2.fromScale(0.5, 0.5) end
end
local labels: any = {}
local function key(id: string, size: number, at: UDim2, down: (InputObject) -> (), up: () -> ())
	local b = make("TextButton", { Name = id, Text = "", TextSize = 16, Font = Enum.Font.GothamBold, TextColor3 = Ui.text, BackgroundColor3 = Ui.ink, BackgroundTransparency = 0.4, AutoButtonColor = false, TextWrapped = true, Active = true, AnchorPoint = Vector2.new(0.5, 0.5), Size = UDim2.fromOffset(size, size), Position = at }, keys)
	make("UICorner", { CornerRadius = UDim.new(0.5, 0) }, b)
	make("UIStroke", { Color = Ui.text, Transparency = 0.45, Thickness = 2, ApplyStrokeMode = Enum.ApplyStrokeMode.Border }, b)
	local function pressing(i: InputObject): boolean return i.UserInputType == Enum.UserInputType.Touch or i.UserInputType == Enum.UserInputType.MouseButton1 end
	b.InputBegan:Connect(function(i: InputObject) if pressing(i) then b.BackgroundColor3 = Ui.clay; down(i) end end)
	b.InputEnded:Connect(function(i: InputObject) if pressing(i) then b.BackgroundColor3 = Ui.ink; up() end end)
	labels[id] = b
end
local function none() end -- the shot itself ends in Controls, when that finger lifts
key("lobKey", 84, UDim2.new(1, -76, 1, -196), function(i) Controls.key("lob", i) end, none)
key("touchKey", 84, UDim2.new(1, -76, 1, -98), function(i) Controls.key("touch", i) end, none)
key("lookKey", 66, UDim2.new(1, -48, 0, 104), function(_) Controls.lookBack = true end, function() Controls.lookBack = false end)

-- ---- questions: the coach's scenes, and choosing the side at a deciding point
local ask = make("Frame", { Name = "Ask", BackgroundColor3 = Ui.ink, BackgroundTransparency = 0.08, AnchorPoint = Vector2.new(0.5, 1), Position = UDim2.new(0.5, 0, 1, -14), Size = UDim2.new(1, -24, 0, 0), AutomaticSize = Enum.AutomaticSize.Y, Visible = false }, gui)
make("UISizeConstraint", { MaxSize = Vector2.new(520, 2000) }, ask)
Ui.round(ask, 14)
Ui.pad(ask, 14, 14)
Ui.list(ask, 10)
local answers: { TextButton } = {}
local function clearAsk() answers = {}; if GuiService.SelectedObject and GuiService.SelectedObject:IsDescendantOf(ask) then GuiService.SelectedObject = nil end; for _, o in ask:GetChildren() do if o:IsA("GuiObject") then o:Destroy() end end end
function Hud.hideAsk() ask.Visible = false end
function Hud.asking(): boolean
	local first = answers[1]
	return if first and gui.Enabled and ask.Visible then first.Active else false
end
-- a small map of the court seen from above
local function map(parent: Instance)
	local m = Play.m
	local f = Ui.make("Frame", { BackgroundColor3 = Color3.fromRGB(28, 111, 178), Size = UDim2.fromOffset(260, 130), LayoutOrder = 0 }, parent)
	make("UIStroke", { Color = Ui.text, Thickness = 2 }, f)
	local function at(x: number, z: number): UDim2 return UDim2.fromScale(0.5 - z / 20, 0.5 + x / 10) end
	for _, l in { { 0, 3 }, { 6.95, 1 }, { -6.95, 1 } } do make("Frame", { BackgroundColor3 = Ui.text, AnchorPoint = Vector2.new(0.5, 0), Position = UDim2.fromScale(0.5 - l[1] / 20, 0), Size = UDim2.new(0, l[2], 1, 0) }, f) end
	local function mark(x: number, z: number, d: number, c: Color3)
		local o = make("Frame", { BackgroundColor3 = c, AnchorPoint = Vector2.new(0.5, 0.5), Position = at(x, z), Size = UDim2.fromOffset(d, d) }, f)
		Ui.round(o, d // 2)
	end
	for _, s in m.seats do mark(s.pos.x, s.pos.z, 15, if s == Play.me then Ui.text elseif s.pair == Play.me.pair then Color3.fromRGB(143, 220, 255) else Color3.fromRGB(255, 138, 102)) end
	if m.ball then mark(m.ball.pos.x, m.ball.pos.z, 9, Ui.lime) end
end
function Hud.answer(i: number)
	local c = Play.coach
	if c and c.question then
		local best = table.find(c.question.options, c.question.scene.best)
		for n, b in answers do
			b.Active, b.AutoButtonColor = false, false
			if n == best then b.BackgroundColor3, b.TextColor3 = Ui.good, Ui.ink elseif n == i then b.BackgroundColor3 = Ui.bad end
		end
		Coach.answer(c, i)
	elseif Play.m and Play.m.stage == "choose" and answers[i] then
		ask.Visible = false
		if Play.m.mirror then Play.send({ k = "choose", right = i == 2 }) end
	end
end
local function options(list: { string })
	local row = Ui.box(ask)
	make("UIGridLayout", { CellSize = UDim2.new(0.5, -5, 0, 50), CellPadding = UDim2.fromOffset(10, 10), SortOrder = Enum.SortOrder.LayoutOrder }, row)
	for i, o in list do answers[i] = Ui.button(row, o, "plain", function() Hud.answer(i) end, { TextSize = 16 }) end
	ask.Visible = true
end
function Hud.question()
	local q = Play.coach and Play.coach.question
	if not q then return end
	clearAsk()
	map(ask)
	local list = {}
	for i, o in q.options do list[i] = W(o) end
	options(list)
end

-- ---- words over the court
local newsFor, cueFor = 0, 0
local pips = {}
function Hud.say(a: string, b: string?, time: number?) news.Text, note.Text, newsFor = a, b or "", time or 1.5 end
function Hud.cue(a: string, b: string, color: Color3, time: number?) cue.Text, cue.TextColor3, detail.Text, cueFor = a, color, b, time or 1.1 end
local function whole(x: number): string return tostring(math.floor(x + 0.5)) end

function Hud.score()
	local m = Play.m
	if not m then return end
	local s = m.score
	local mine = if Play.me then Play.me.pair else 1
	local a, b = Score.call(s)
	local points = { a, b }
	World.score(string.format('<font color="#8fd0ff">%s</font>  <font color="#ff8a66">%s</font>\n%d - %d', tostring(points[mine]), tostring(points[3 - mine]), s.games[mine], s.games[3 - mine]))
	local server = if Score.server(s) <= 2 then 1 else 2
	for i, pair in { mine, 3 - mine } do
		local r, games = rows[i], ""
		for _, h in s.history do games ..= h[pair] .. "  " end
		if not (s.format == "tiebreak" or (s.tie and s.games[1] == 0 and s.games[2] == 0)) then games ..= tostring(s.games[pair]) end
		r.name.Text, r.points.Text, r.games.Text, r.dot.Visible = W(if i == 1 then "us" else "them"), points[pair], games, server == pair
	end
end
local function bar()
	local c = Play.coach
	if not c then return end
	local d, text = c.drill, ""
	if d.balls > 0 then
		for i = 1, d.balls do
			local n = pips[i]
			text ..= string.format('<font color="#%s">●</font>', if not n then "5a7a9a" elseif n >= 3 then "d8ff3e" elseif n == 2 then "8fdcff" elseif n == 1 then "ffb03a" else "e4572e")
		end
	else
		local n = if d.kind == "rally" then c.count or 0 else c.good
		text = n .. "   " .. W("best") .. " " .. math.max(Hud.best[d.id] or 0, if d.kind == "rally" then c.best else c.good)
	end
	drill.Text = W("d_" .. d.id) .. "   " .. text .. (if c.streak > 2 then "   " .. c.streak .. " " .. W("streak") else "")
end

local kindNow: string? = nil
function Hud.show(kind: string?)
	kindNow = kind
	Film.title.Text, Film.hint.Text = W("replay"), W("skip")
	gui.Enabled = kind ~= nil
	shade.Enabled = kind ~= nil and Play.settings.vignette == "on"
	board.Visible, drill.Visible, ask.Visible = kind == "match" or kind == "watch", kind == "drill", false
	keys.Visible = Controls.touch and kind ~= "watch"
	dot.Visible = Play.settings.dot == "on" and kind ~= "watch"
	for id, b in labels do b.Text = W(id) end
	news.Text, note.Text, cue.Text, detail.Text = "", "", "", ""
	if kind == "drill" then pips = {}; bar() elseif kind then Hud.score() end
end
function Hud.resume() if Play.coach and Play.coach.state == "ask" then Hud.question() end end

function Hud.frame(dt: number)
	gui.Enabled = kindNow ~= nil and Film.scene == nil
	if newsFor > 0 then newsFor -= dt; if newsFor <= 0 then news.Text, note.Text = "", "" end end
	if cueFor > 0 then cueFor -= dt; if cueFor <= 0 then cue.Text, detail.Text = "", "" end end
	keys.Visible = Controls.touch and gui.Enabled and Play.kind ~= "watch"
	local charge = Play.charge or 0
	power.Visible, fill.Size = charge > 0, UDim2.fromScale(charge, 1)
	arrows.l.Visible, arrows.r.Visible = Play.where == "l", Play.where == "r"
	if shade.Enabled then
		local t = 1 - math.clamp((Play.rate - 1.5) / 4, 0, 0.78)
		for _, f in edges do f.BackgroundTransparency = t end
	end
	local c = Play.coach
	if c and c.drill.kind == "place" and c.state == "walk" then Hud.cue(string.format("%.1f", math.max(0, 4 - c.clock)), "", Ui.text, 0.2) end
end

-- ---- what the match and the coach tell us
local on = Play.on
on.place = function(e: any)
	if Play.kind == "drill" then
		Hud.say(W("d_place"), "", 1)
		clearAsk()
		map(ask)
		ask.Visible = true
		return
	end
	Hud.score()
	ask.Visible = false
	local s = Play.m.score
	local mine = if Play.me then Play.me.id else 0
	if Score.matchPoint(s) ~= 0 then Hud.say(W("matchPoint"), "", 1.4) elseif Score.deciding(s) then Hud.say(W("deciding"), "", 1.4) end
	if e.server == mine then Hud.say(W("yourServe"), if Hud.matches < 3 then W("serveHow") else W(if e.attempt == 2 then "second" else "first"), 3)
	elseif e.receiver == mine and Hud.matches < 3 then Hud.say(W("youReceive"), "", 1.8) end
end
on.again = function(e: any) Hud.say(W("yourServe"), W(e.reason), 2.2) end
on.serve = function() bar(); Hud.say(W("yourServe"), W("serveHow"), 2) end
on.hit = function(e: any)
	if Play.settings.cue == "off" then return end
	local t = e.timing
	local word = if math.abs(t) < 0.3 then "perfect" elseif t < 0 then "late" else "early"
	Hud.cue(W(e.name), W(word) .. " · " .. whole(e.speed * 3.6) .. " km/h", if word == "perfect" then Ui.good elseif math.abs(t) > 0.7 then Color3.fromRGB(255, 176, 58) else Ui.text)
end
on.whiff = function() Hud.cue(W("missed"), "", Color3.fromRGB(255, 176, 58), 1.4) end
on.fault = function(e: any) Hud.say(W("fault"), W(e.reason), 1.2); if World.id == "arena" then Audio.play("ooh", 0.25) end end
on.let = function() Hud.say(W("let"), "", 1.2) end
on.point = function(e: any)
	local mine = if Play.me then Play.me.pair else 1
	local us = e.pair == mine
	Hud.points[if us then 1 else 2] += 1
	Hud.score()
	Hud.say(W(if us then "pointUs" else "pointThem"), W(e.reason) .. (if e.shots > 5 then " · " .. e.shots .. " " .. string.lower(W("shots")) else ""), 1.8)
	Audio.play(if us then "good" else "wrong", 0.4)
end
on.game = function(e: any) Hud.score(); Hud.say(W("game"), W(if Play.me and e.pair == Play.me.pair then "us" else "them"), 2); Audio.play("game", 0.5) end
on.set = function(e: any) Hud.score(); Hud.say(W("setWon"), W(if Play.me and e.pair == Play.me.pair then "us" else "them"), 2.2); World.cheer(1) end
on.ends = function() Hud.say(W("ends"), "", 2) end
on.left = function(e: any) Hud.say(e.name .. " " .. W("left_"), "", 2.4) end
on.seat = function(e: any) if e.seat.human and Play.me and e.seat.id ~= Play.me.id then Hud.say(e.seat.name .. " " .. W("newFriend"), "", 1.8) end end
on.choose = function(e: any)
	if not Play.me or e.pair ~= Play.me.pair then return end
	clearAsk()
	Ui.label(ask, W("chooseSide"), 18, { TextXAlignment = Enum.TextXAlignment.Center })
	options({ W("toLeft"), W("toRight") })
end
on.drill = function() pips = {}; bar() end
on.feed = function() bar(); ask.Visible = false end
on.count = function() bar() end
on.ask = function() Hud.question() end
on.judge = function(e: any)
	pips[e.ball] = e.points
	bar()
	local good = e.points >= 2
	Hud.cue(W(e.word), if e.off then string.format("%.1f m", e.off) elseif e.name then W(e.name) else "", if good then Ui.good elseif e.points > 0 then Ui.text else Color3.fromRGB(255, 176, 58), 1.3)
	Audio.play(if e.points == 3 then "perfect" elseif good then "good" elseif e.points > 0 then "tap" else "wrong", 0.5)
	if e.why then
		if #answers == 0 then clearAsk(); map(ask) end
		Ui.label(ask, W(e.why), 16, { LayoutOrder = -1 })
		ask.Visible = true
	end
end

return Hud
