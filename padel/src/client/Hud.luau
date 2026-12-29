--!strict
-- A quiet screen: one line of news, a timing cue, an arrow when the ball is out of sight, a few buttons and one options panel.
local Players = game:GetService("Players")
local UserInputService = game:GetService("UserInputService")
local Settings = require(script.Parent:WaitForChild("Settings") :: ModuleScript) :: any
local Controls = require(script.Parent:WaitForChild("Controls") :: ModuleScript) :: any

local Hud = {}
local INK, PAPER, GOOD, WARN = Color3.fromRGB(18, 24, 32), Color3.fromRGB(245, 247, 250), Color3.fromRGB(122, 226, 160), Color3.fromRGB(255, 184, 92)
local gui: ScreenGui, news: TextLabel, shot: TextLabel, tick: Frame, bar: Frame, arrow: TextLabel, panel: Frame, dot: Frame, keys: TextLabel
local shade: { Frame } = {}
local newsFor, shotFor = 0, 0

local function make(class: string, parent: Instance, props: { [string]: any }): any
	local o: any = Instance.new(class :: any)
	for k, v in props do o[k] = v end
	o.Parent = parent
	return o
end
local function text(parent: Instance, size: number, props: { [string]: any }): TextLabel
	local t = make("TextLabel", parent, { BackgroundTransparency = 1, TextColor3 = PAPER, TextSize = size, Font = Enum.Font.GothamMedium, TextStrokeTransparency = 0.6, TextWrapped = true })
	for k, v in props do t[k] = v end
	return t
end
local function round(o: Instance, px: number) make("UICorner", o, { CornerRadius = UDim.new(0, px) }) end

local function button(parent: Instance, label: string, props: { [string]: any }, tap: () -> ()): TextButton
	local b = make("TextButton", parent, { BackgroundColor3 = INK, BackgroundTransparency = 0.3, TextColor3 = PAPER, TextSize = 16, Font = Enum.Font.GothamMedium, Text = label, AutoButtonColor = true })
	for k, v in props do b[k] = v end
	round(b, 10)
	b.Activated:Connect(tap)
	return b
end

local refresh: { () -> () } = {}
function Hud.refresh() for _, f in refresh do f() end end

function Hud.start()
	gui = make("ScreenGui", Players.LocalPlayer:WaitForChild("PlayerGui"), { Name = "Padel", ResetOnSpawn = false, IgnoreGuiInset = false })
	for i, side in { 0, 1 } do
		local f = make("Frame", gui, { Size = UDim2.fromScale(0.3, 1), Position = UDim2.fromScale(side, 0), AnchorPoint = Vector2.new(side, 0), BackgroundColor3 = Color3.new(), BorderSizePixel = 0, BackgroundTransparency = 1, ZIndex = 0 })
		make("UIGradient", f, { Rotation = side * 180, Transparency = NumberSequence.new(0, 1) })
		shade[i] = f
	end
	news = text(gui, 20, { Size = UDim2.new(0.7, 0, 0, 30), Position = UDim2.new(0.5, 0, 0, 10), AnchorPoint = Vector2.new(0.5, 0), Text = "" })
	shot = text(gui, 18, { Size = UDim2.new(0, 260, 0, 24), Position = UDim2.new(0.5, 0, 0.74, 0), AnchorPoint = Vector2.new(0.5, 0), Text = "" })
	bar = make("Frame", gui, { Size = UDim2.new(0, 150, 0, 4), Position = UDim2.new(0.5, 0, 0.74, 30), AnchorPoint = Vector2.new(0.5, 0), BackgroundColor3 = PAPER, BackgroundTransparency = 0.6, BorderSizePixel = 0, Visible = false })
	make("Frame", bar, { Size = UDim2.new(0.24, 0, 1, 0), Position = UDim2.fromScale(0.5, 0), AnchorPoint = Vector2.new(0.5, 0), BackgroundColor3 = GOOD, BorderSizePixel = 0 })
	tick = make("Frame", bar, { Size = UDim2.new(0, 3, 0, 14), Position = UDim2.fromScale(0.5, 0.5), AnchorPoint = Vector2.new(0.5, 0.5), BackgroundColor3 = PAPER, BorderSizePixel = 0 })
	arrow = text(gui, 40, { Size = UDim2.fromOffset(48, 48), AnchorPoint = Vector2.new(0.5, 0.5), Text = ">", TextColor3 = WARN, Visible = false, Font = Enum.Font.GothamBold })
	dot = make("Frame", gui, { Size = UDim2.fromOffset(6, 6), Position = UDim2.fromScale(0.5, 0.5), AnchorPoint = Vector2.new(0.5, 0.5), BackgroundColor3 = PAPER, BackgroundTransparency = 0.3, BorderSizePixel = 0, Visible = false })
	round(dot, 3)
	keys = text(gui, 14, { Size = UDim2.new(0.9, 0, 0, 36), Position = UDim2.new(0.5, 0, 1, -8), AnchorPoint = Vector2.new(0.5, 1), Text = "" })

	local row = make("Frame", gui, { Size = UDim2.fromOffset(96, 190), Position = UDim2.new(1, -10, 0, 8), AnchorPoint = Vector2.new(1, 0), BackgroundTransparency = 1 })
	make("UIListLayout", row, { Padding = UDim.new(0, 6), HorizontalAlignment = Enum.HorizontalAlignment.Right })
	button(row, "New ball", { Size = UDim2.fromOffset(96, 40) }, function() Controls.act("ball") end)
	button(row, "Serve", { Size = UDim2.fromOffset(96, 40) }, function() Controls.act("serve") end)
	button(row, "Options", { Size = UDim2.fromOffset(96, 40) }, function() Controls.act("menu") end)
	local back = button(row, "Look back", { Size = UDim2.fromOffset(96, 40) }, function() end)
	back.InputBegan:Connect(function(i: InputObject) if i.UserInputType == Enum.UserInputType.Touch then Controls.lookBack = true end end)
	back.InputEnded:Connect(function(i: InputObject) if i.UserInputType == Enum.UserInputType.Touch then Controls.lookBack = false end end)
	back.Visible = UserInputService.TouchEnabled

	panel = make("Frame", gui, { Size = UDim2.new(0, 330, 0, 0), AutomaticSize = Enum.AutomaticSize.Y, Position = UDim2.fromScale(0.5, 0.5), AnchorPoint = Vector2.new(0.5, 0.5), BackgroundColor3 = INK, BackgroundTransparency = 0.08, Visible = false, ZIndex = 5 })
	round(panel, 14)
	make("UIPadding", panel, { PaddingTop = UDim.new(0, 10), PaddingBottom = UDim.new(0, 10), PaddingLeft = UDim.new(0, 10), PaddingRight = UDim.new(0, 10) })
	make("UIListLayout", panel, { Padding = UDim.new(0, 5), SortOrder = Enum.SortOrder.LayoutOrder })
	-- on a phone held sideways the panel must still fit
	local fit = make("UIScale", panel, { Scale = 1 })
	table.insert(refresh, function()
		local camera = workspace.CurrentCamera
		if camera then fit.Scale = math.clamp((camera.ViewportSize.Y - 60) / 360, 0.6, 1) end
	end)
	for i, r in Settings.rows do
		local b: TextButton = nil :: any
		b = button(panel, "", { Size = UDim2.new(1, 0, 0, 38), LayoutOrder = i, BackgroundColor3 = Color3.fromRGB(40, 50, 64), BackgroundTransparency = 0, ZIndex = 6 }, function()
			Settings.next(r.key); Controls.act("changed:" .. r.key); Hud.refresh()
		end)
		table.insert(refresh, function() b.Text = r.label .. ":  " .. r.options[r.at] end)
	end
	button(panel, "Done", { Size = UDim2.new(1, 0, 0, 38), LayoutOrder = 99, BackgroundColor3 = GOOD, BackgroundTransparency = 0, TextColor3 = INK, ZIndex = 6 }, function() Controls.act("menu") end)
	Hud.refresh()
	Hud.help()
	UserInputService.LastInputTypeChanged:Connect(Hud.help)
end

function Hud.help()
	local last = UserInputService:GetLastInputType()
	if last == Enum.UserInputType.Touch or (UserInputService.TouchEnabled and not UserInputService.KeyboardEnabled) then
		keys.Text = "Hold the right side to prepare, slide to aim, let go to hit. Flick up for a lob."
	elseif string.find(last.Name, "Gamepad") then
		keys.Text = "RT hit   RB lob   LT slice   LB look back   Right stick aim   Y new ball   X practice   B serve   D-pad up options"
	else
		keys.Text = "Hold and release: left click hit, right click lob   Shift slice   Q look back   F new ball   R practice   B serve   M options"
	end
end

function Hud.say(message: string, seconds: number?) news.Text = message; newsFor = seconds or 3 end
function Hud.timing(label: string, timing: number)
	local word = if math.abs(timing) < 0.24 then "Perfect" elseif timing > 0 then "Early" else "Late"
	shot.Text = label .. "  -  " .. word
	shot.TextColor3 = if word == "Perfect" then GOOD else WARN
	tick.Position = UDim2.fromScale(0.5 - math.clamp(timing, -1, 1) * 0.5, 0.5)
	bar.Visible, shotFor = true, 1.4
end
function Hud.menu(open: boolean) panel.Visible = open end

function Hud.update(dt: number, ball: Vector3?, turning: number)
	newsFor -= dt; shotFor -= dt
	if newsFor < 0 then news.Text = "" end
	if shotFor < 0 then shot.Text = ""; bar.Visible = false end
	dot.Visible = Settings.get("dot") == "On"
	local dark = if Settings.get("comfort") == "On" then math.clamp((turning - 1.5) / 4, 0, 0.75) else 0
	for _, f in shade do f.BackgroundTransparency += ((1 - dark) - f.BackgroundTransparency) * math.min(1, dt * 10) end
	local camera = workspace.CurrentCamera
	arrow.Visible = false
	if ball and camera then
		local p, seen = camera:WorldToViewportPoint(ball)
		if not seen then
			local at = camera.CFrame:PointToObjectSpace(ball)
			local right = at.X > 0
			arrow.Visible, arrow.Text = true, if right then ">" else "<"
			arrow.Position = UDim2.new(if right then 1 else 0, if right then -130 else 40, math.clamp(p.Y / camera.ViewportSize.Y, 0.25, 0.7), 0)
		end
	end
end

return Hud
