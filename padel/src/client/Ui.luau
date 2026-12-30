--!strict
-- Small helpers for the screen: one look for every button, card and bar.
local Ui = {}
local BOLD, TEXT = Font.fromEnum(Enum.Font.GothamBold), Font.fromEnum(Enum.Font.GothamMedium)
Ui.ink, Ui.panel, Ui.line, Ui.lime, Ui.clay, Ui.text, Ui.soft = Color3.fromRGB(11, 30, 51), Color3.fromRGB(18, 45, 74), Color3.fromRGB(52, 88, 125), Color3.fromRGB(216, 255, 62), Color3.fromRGB(228, 87, 46), Color3.fromRGB(246, 247, 248), Color3.fromRGB(176, 198, 219)
Ui.good, Ui.bad = Ui.lime, Ui.clay

function Ui.make(class: string, props: { [string]: any }, parent: Instance?): any
	local o: any = Instance.new(class :: any)
	if o:IsA("GuiObject") then o.BorderSizePixel = 0; if class ~= "ScrollingFrame" and class ~= "Frame" then o.AutoLocalize = false end end
	for k, x in props do o[k] = x end
	o.Parent = parent
	return o
end
local make = Ui.make

function Ui.round(o: Instance, r: number) make("UICorner", { CornerRadius = UDim.new(0, r) }, o) end
function Ui.pad(o: Instance, x: number, y: number) make("UIPadding", { PaddingLeft = UDim.new(0, x), PaddingRight = UDim.new(0, x), PaddingTop = UDim.new(0, y), PaddingBottom = UDim.new(0, y) }, o) end
function Ui.list(o: Instance, gap: number, across: boolean?, wraps: boolean?): UIListLayout
	return make("UIListLayout", { Padding = UDim.new(0, gap), SortOrder = Enum.SortOrder.LayoutOrder, FillDirection = if across then Enum.FillDirection.Horizontal else Enum.FillDirection.Vertical, Wraps = wraps == true, VerticalAlignment = if across and not wraps then Enum.VerticalAlignment.Center else Enum.VerticalAlignment.Top }, o)
end
local count = 0
local function order(): number count += 1; return count end

function Ui.box(parent: Instance, props: { [string]: any }?): Frame
	local f = make("Frame", { BackgroundTransparency = 1, Size = UDim2.fromScale(1, 0), AutomaticSize = Enum.AutomaticSize.Y, LayoutOrder = order() }, parent)
	for k, x in props or {} do f[k] = x end
	return f
end
function Ui.label(parent: Instance, text: string, size: number, props: { [string]: any }?): TextLabel
	local t = make("TextLabel", { BackgroundTransparency = 1, Text = text, TextSize = size, FontFace = if size >= 18 then BOLD else TEXT, TextColor3 = Ui.text, TextWrapped = true, TextXAlignment = Enum.TextXAlignment.Left, Size = UDim2.fromScale(1, 0), AutomaticSize = Enum.AutomaticSize.Y, LayoutOrder = order() }, parent)
	for k, x in props or {} do t[k] = x end
	return t
end
-- kind: "main" (the one thing to do), "plain", "chip", "picked"
function Ui.button(parent: Instance, text: string, kind: string, click: () -> (), props: { [string]: any }?): TextButton
	local main, picked, chip = kind == "main", kind == "picked", kind == "chip" or kind == "picked"
	local b = make("TextButton", {
		Text = text, TextSize = if main then 22 elseif chip then 16 else 18, FontFace = BOLD, TextColor3 = if main or picked then Ui.ink else Ui.text, BackgroundColor3 = if main or picked then Ui.lime else Ui.panel,
		AutoButtonColor = true, TextWrapped = not chip, Size = if chip then UDim2.fromOffset(0, 44) else UDim2.new(1, 0, 0, if main then 60 else 52), AutomaticSize = if chip then Enum.AutomaticSize.X else Enum.AutomaticSize.None, LayoutOrder = order(),
	}, parent)
	Ui.round(b, if chip then 22 else 12)
	if chip then Ui.pad(b, 18, 0) end
	if not main and not picked then make("UIStroke", { Color = Ui.line, Thickness = 1, ApplyStrokeMode = Enum.ApplyStrokeMode.Border }, b) end
	for k, x in props or {} do (b :: any)[k] = x end
	b.Activated:Connect(click)
	return b
end
-- a button with a title and a line of explanation
function Ui.tile(parent: Instance, title: string, note: string, hot: boolean, click: () -> (), props: { [string]: any }?): TextButton
	local b = Ui.button(parent, "", "plain", click, props)
	if hot then b.BackgroundColor3 = Ui.clay end
	Ui.pad(b, 16, 10)
	Ui.list(b, 2).VerticalAlignment = Enum.VerticalAlignment.Center
	Ui.label(b, title, 19)
	if note ~= "" then Ui.label(b, note, 13, { TextColor3 = if hot then Ui.text else Ui.soft }) end
	return b
end
function Ui.bar(parent: Instance, part: number, props: { [string]: any }?): Frame
	local f = make("Frame", { BackgroundColor3 = Ui.line, Size = UDim2.new(1, 0, 0, 7), LayoutOrder = order() }, parent)
	Ui.round(f, 4)
	local i = make("Frame", { Name = "Fill", BackgroundColor3 = Ui.lime, Size = UDim2.fromScale(math.clamp(part, 0, 1), 1) }, f)
	Ui.round(i, 4)
	for k, x in props or {} do (f :: any)[k] = x end
	return f
end
function Ui.stars(n: number): string return string.rep("★", n) .. string.rep("☆", 3 - n) end

return Ui
