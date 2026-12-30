--!strict
-- The film scenes on the player's screen: the walk-in, slow-motion replays and the winners. The cameras themselves are in
-- Shared/Cinema, so this file only points the Roblox camera, keeps the tape, and draws the black bars, the fade and the focus.
local Lighting = game:GetService("Lighting")
local Players = game:GetService("Players")
local Space = require("./Space")
local Ui = require("./Ui")
local Cinema, Match, CameraMath = Space.lib("Cinema"), Space.lib("Match"), Space.lib("CameraMath")
local S = Space.S
local make = Ui.make

local Film: any = { scene = nil, tape = nil, again = 0, mood = nil, on = true, ended = function(_: string) end, light = false }

local gui = make("ScreenGui", { Name = "Film", ResetOnSpawn = false, IgnoreGuiInset = true, DisplayOrder = 3 }, Players.LocalPlayer:WaitForChild("PlayerGui"))
local dark = make("Frame", { Name = "Dark", BackgroundColor3 = Color3.new(), BackgroundTransparency = 1, BorderSizePixel = 0, Size = UDim2.fromScale(1, 1) }, gui)
local top = make("Frame", { Name = "Top", BackgroundColor3 = Color3.new(), BorderSizePixel = 0, Size = UDim2.fromScale(1, 0) }, gui)
local low = make("Frame", { Name = "Low", BackgroundColor3 = Color3.new(), BorderSizePixel = 0, AnchorPoint = Vector2.new(0, 1), Position = UDim2.fromScale(0, 1), Size = UDim2.fromScale(1, 0) }, gui)
Film.title = make("TextLabel", { Name = "Title", BackgroundTransparency = 1, Position = UDim2.new(0, 24, 0.09, 14), Size = UDim2.fromOffset(300, 34), Font = Enum.Font.GothamBlack, TextSize = 26, TextColor3 = Ui.text, TextXAlignment = Enum.TextXAlignment.Left, Text = "", Visible = false }, gui)
Film.hint = make("TextLabel", { Name = "Hint", BackgroundTransparency = 1, AnchorPoint = Vector2.new(1, 1), Position = UDim2.new(1, -24, 0.91, -12), Size = UDim2.fromOffset(300, 22), Font = Enum.Font.GothamMedium, TextSize = 15, TextColor3 = Ui.text, TextXAlignment = Enum.TextXAlignment.Right, Text = "", Visible = false }, gui)
local focus: any = nil
pcall(function()
	focus = Lighting:FindFirstChildOfClass("DepthOfFieldEffect") or Instance.new("DepthOfFieldEffect")
	focus.Name, focus.Enabled, focus.Parent = "Focus", false, Lighting
end)

local bars, fade = 0, 0
local function curtain()
	top.Size, low.Size = UDim2.fromScale(1, 0.09 * bars), UDim2.fromScale(1, 0.09 * bars)
	dark.BackgroundTransparency = 1 - fade
end

function Film.reset()
	Film.scene, Film.tape, Film.again, Film.mood = nil, nil, 0, nil
	bars, fade = 0, 0
	Film.title.Visible, Film.hint.Visible = false, false
	if focus then focus.Enabled = false end
	curtain()
end
function Film.begin(kind: string, more: any?)
	local s: any = more or {}
	s.kind, s.t = kind, s.t or 0
	Film.scene = s
	Film.title.Visible, Film.hint.Visible = kind == "replay", kind ~= "win"
end
function Film.finish()
	local s = Film.scene
	if not s then return end
	Film.scene, bars, fade = nil, 0, 1
	Film.title.Visible, Film.hint.Visible = false, false
	if focus then focus.Enabled = false end
	Film.ended(s.kind)
end
-- a tap or the swing button: on with the game. Returns true when there was something to skip
function Film.skip(): boolean
	local s = Film.scene
	if not s then return false end
	if s.t > 0.4 then Film.finish() end
	return true
end

-- the camera, from a shot in metres. aside: moves the picture to the right, to leave room for the menu
function Film.aim(shot: any, aside: boolean?)
	local camera = workspace.CurrentCamera
	local wide = camera.ViewportSize.X > camera.ViewportSize.Y * 1.1
	local cf = CFrame.lookAt(Vector3.new(shot.eye.x, shot.eye.y, shot.eye.z) * S, Vector3.new(shot.at.x, shot.at.y, shot.at.z) * S)
	camera.FieldOfView = if wide then shot.fov else math.min(75, shot.fov * 1.45)
	camera.CFrame = if aside and wide then cf * CFrame.new(-shot.focus * 0.21 * S, 0, 0) else cf
	if focus then
		focus.Enabled = shot.open > 0.05 and not Film.light
		focus.FocusDistance, focus.InFocusRadius, focus.FarIntensity, focus.NearIntensity = shot.focus * S, 1.4 * S, shot.open * 0.55, shot.open * 0.35
	end
end

function Film.menu(clock: number)
	local shot, cut = Cinema.menu(clock)
	Film.aim(shot, true)
	bars, fade = 0, cut
	curtain()
end

-- for the walk-in and the winners. Returns true while a scene fills the picture. venue: where. side: our half
function Film.step(dt: number, venue: string, m: any, me: any): boolean
	local s = Film.scene
	if not s then
		if fade > 0 or bars > 0 then
			bars, fade = 0, math.max(0, fade - dt * 3)
			curtain()
		end
		return false
	end
	if not m.paused then s.t += dt end
	bars = math.min(1, s.t * 2.5)
	if s.kind == "intro" then
		if s.t >= Cinema.INTRO then Film.finish(); curtain(); return false end
		fade = math.clamp(1 - math.min(math.abs(s.t - 2.6), math.abs(s.t - 4.6), s.t, Cinema.INTRO - s.t) / 0.22, 0, 1)
		local pair, who = if me then me.pair else 1, nil
		for _, x in m.seats do if x.pair ~= pair and not who then who = vector.create(x.pos.x, 0, x.pos.z) end end
		Film.aim(Cinema.intro(venue, s.t, Match.sideOf(m, pair), who))
	elseif s.kind == "win" then
		if s.t >= Cinema.WIN then Film.finish(); curtain(); return false end
		fade = math.clamp(1 - s.t / 0.3, 0, 1)
		Film.aim(Cinema.win(s.t, s.mid, Match.sideOf(m, s.pair)))
	end
	curtain()
	return true
end

-- the winners walk to the middle of their half and celebrate; returns where a player stands, looks and what they do
function Film.stand(m: any, p: any, yaw: number): (any, number, any, any)
	local s = Film.scene
	local down = { x = p.pos.x, y = 0, z = p.pos.z - Match.sideOf(m, p.pair) }
	if s and s.kind == "win" then
		if p.pair ~= s.pair then return p.pos, yaw, { mood = "sad" }, down end
		local k = math.clamp(s.t / 1.5, 0, 1)
		local goal = vector.create(s.mid.x + (if p.id % 2 == 1 then 0.62 else -0.62), 0, s.mid.z)
		local at, eye = p.pos + (goal - p.pos) * k, workspace.CurrentCamera.CFrame.Position / S
		return at, math.atan2(at.x - eye.X, at.z - eye.Z), if k > 0.75 then { mood = "joy" } else nil, { x = eye.X, y = eye.Y, z = eye.Z }
	end
	if Film.mood and m.stage ~= "live" and m.stage ~= "drop" then
		if p.pair == Film.mood then return p.pos, yaw, { mood = "joy" }, nil end
		return p.pos, yaw, { mood = "sad" }, down
	end
	return p.pos, yaw, nil, nil
end

-- one frame of a replay. people: the bodies by seat. Returns the ball and what happened on the tape
function Film.replay(dt: number, m: any, people: any): (any, { any })
	local s = Film.scene
	local r = s.r
	local d = if m.paused then 0 else dt
	s.t += d
	local slow = d * Cinema.pace(r)
	local a, b, k, passed = Cinema.play(r, d)
	local ball, news = a.ball, {}
	if a.ball and b.ball and vector.magnitude(a.ball - b.ball) < 1.5 then ball = a.ball + (b.ball - a.ball) * k end
	for _, row in passed do for _, e in row.ev or {} do
		if e.kind == "swing" and people[e.by] then people[e.by]:swing(e.name, e.time / m.pace, e.pos, e.side) end
		table.insert(news, e)
	end end
	for id, x in a.who do
		local y, p = b.who[id], people[id]
		if y and p then p:update(slow, x.pos + (y.pos - x.pos) * k, x.yaw + CameraMath.wrap(y.yaw - x.yaw) * k, p.seat.hand, x.prep, ball) end
	end
	bars, fade = math.min(1, s.t * 2.5), math.clamp(1 - s.t / 0.18, 0, 1)
	curtain()
	Film.aim(Cinema.watch(r, d, ball))
	if r.done then Film.finish() end
	return ball, news
end

return Film
