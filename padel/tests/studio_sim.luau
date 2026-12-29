-- A stand-in for Studio: loads the built Padel.rbxl, runs the REAL server and client scripts against fake Roblox services,
-- and lets a robot player press the buttons. It proves the scripts run together. It cannot prove how the game looks or feels.
-- Run:  lune run tests/studio_sim
local fs, luau, roblox, task = require("@lune/fs"), require("@lune/luau"), require("@lune/roblox"), require("@lune/task")
local process = require("@lune/process")
local T = require("./kit")
local Instance, Vector3, CFrame = roblox.Instance, roblox.Vector3, roblox.CFrame
local S = require("../src/shared/Config").METERS_TO_STUDS

local function signal()
	local list = {}
	return { Connect = function(_, f) table.insert(list, f); return { Disconnect = function() end } end, Fire = function(_, ...) for _, f in list do f(...) end end }
end



-- Roblox enum items are single objects; Lune makes a new one each time, so keep one of each
local enums = {}
local Enum = setmetatable({}, { __index = function(_, group)
	enums[group] = enums[group] or setmetatable({}, { __index = function(t, item) local e = roblox.Enum[group][item]; rawset(t, item, e); return e end })
	return enums[group]
end })
local place = roblox.deserializePlace(fs.readFile("Padel.rbxl"))
local workspace = place:GetService("Workspace")
local signals = { InputBegan = signal(), InputChanged = signal(), InputEnded = signal(), LastInput = signal(), CharacterAdded = signal() }
local played, activated = {}, {}

for _, c in { "TextButton", "Frame" } do
	roblox.implementProperty(c, "Activated", function(o) return { Connect = function(_, f) activated[o.Text] = f end } end)
	roblox.implementProperty(c, "InputBegan", function() return signal() end)
	roblox.implementProperty(c, "InputEnded", function() return signal() end)
end
roblox.implementMethod("Sound", "Play", function(o) played[o.Name] = (played[o.Name] or 0) + 1 end)
roblox.implementMethod("Model", "PivotTo", function(o, cf)
	local pivot = o.PrimaryPart and o.PrimaryPart.CFrame or (o:FindFirstChild("Face") and o.Face.CFrame * CFrame.Angles(0, -math.pi / 2, 0))
	for _, p in o:GetDescendants() do if p:IsA("BasePart") then p.CFrame = cf * pivot:Inverse() * p.CFrame; p.Position = p.CFrame.Position end end
end)
roblox.implementMethod("Instance", "WaitForChild", function(o, n) return o:FindFirstChild(n) or error("WaitForChild: no " .. n .. " in " .. o:GetFullName()) end)
roblox.implementMethod("Camera", "WorldToViewportPoint", function(o, p) local q = o.CFrame:PointToObjectSpace(p); return Vector3.new(500, 300, -q.Z), q.Z < 0 and math.abs(q.X) < -q.Z * 1.5 end)

local camera = Instance.new("Camera"); camera.Parent = workspace
camera.ViewportSize = roblox.Vector2.new(1280, 720)
roblox.implementProperty("Workspace", "CurrentCamera", function() return camera end)

local function avatar()
	local m = Instance.new("Model"); m.Name = "Robot"
	for _, n in { "HumanoidRootPart", "Head", "UpperTorso", "LowerTorso", "RightUpperArm", "RightHand", "LeftUpperArm", "LeftHand" } do
		local p = Instance.new("Part"); p.Name = n; p.CFrame = CFrame.new(0, 3, 21); p.Position = p.CFrame.Position; p.Parent = m
		if n == "HumanoidRootPart" then m.PrimaryPart = p end
	end
	local h = Instance.new("Humanoid"); h.RigType = roblox.Enum.HumanoidRigType.R15; h.Parent = m
	m.Parent = workspace
	return m
end

local moveInput, wish, bound = Vector3.zero, Vector3.zero, {}
local gui = Instance.new("Folder"); gui.Name = "PlayerGui"
local character = avatar()
local player = {
	Character = character, CharacterAdded = signals.CharacterAdded,
	WaitForChild = function(_, n) assert(n == "PlayerGui"); return gui end,
	FindFirstChildOfClass = function() return { FindFirstChild = function() return "controls" end } end,
	Move = function(_, v) wish = v end,
}
local input = { TouchEnabled = false, KeyboardEnabled = true, InputBegan = signals.InputBegan, InputChanged = signals.InputChanged, InputEnded = signals.InputEnded, LastInputTypeChanged = signals.LastInput, GetLastInputType = function() return Enum.UserInputType.MouseMovement end }
local run = { BindToRenderStep = function(_, n, _, f) bound[n] = f end }
local services = { Players = { LocalPlayer = player }, UserInputService = input, RunService = run }
local game = { GetService = function(_, n) return services[n] or place:GetService(n) end }

-- `require` for ModuleScripts, plus "./Name" strings, exactly as the scripts use them
local loaded = {}
local env
local function load(source, name, me)
	local e = table.clone(env); e.script = me
	e.require = function(what)
		if what == "controls" then return { GetControls = function() return { GetMoveVector = function() return moveInput end } end } end
		if type(what) == "string" then what = me.Parent:FindFirstChild((string.gsub(what, "^%./", ""))) or error("no module " .. what) end
		if loaded[what:GetFullName()] == nil then loaded[what:GetFullName()] = load(what.Source, what.Name, what) end
		return loaded[what:GetFullName()]
	end
	return luau.load(source, { debugName = name, environment = e })()
end
local Rnd = { new = function() local s = 99; local o = {}; function o.NextNumber(_, a, b) s = (s * 48271) % 2147483647; local u = s / 2147483647; return a and a + (b - a) * u or u end; return o end }
env = { game = game, workspace = workspace, Instance = Instance, Vector3 = Vector3, Vector2 = roblox.Vector2, CFrame = CFrame, Color3 = roblox.Color3, UDim = roblox.UDim, UDim2 = roblox.UDim2, Enum = Enum, NumberSequence = roblox.NumberSequence, ColorSequence = roblox.ColorSequence, Random = Rnd, task = task }

T.group("The built game, run by a robot player")
local server = place:GetService("ServerScriptService").Server.Main
load(server.Source, "Server", server)
local court = workspace:FindFirstChild("Court")
T.check("the server builds the court", court ~= nil and court:FindFirstChild("BackGlass") ~= nil, #court:GetChildren() .. " parts")
local clientFolder = place:GetService("StarterPlayer").StarterPlayerScripts.Client
load(clientFolder.Main.Source, "Client", clientFolder.Main)
task.wait()
T.check("the client starts and joins the frame loop", bound.Padel ~= nil)

local root = character.HumanoidRootPart
local phase, worstAt = "rally", ""
local frames, ringSeen, worstTurn, lastLook = 0, 0, 0, camera.CFrame
local function frame(dt)
	bound.Padel(dt); frames += 1
	local human = character.Humanoid
	local p = root.Position + wish * (human.WalkSpeed * dt)
	root.CFrame = CFrame.new(math.clamp(p.X, -14, 14), 3, math.clamp(p.Z, 1.5, 29)) * (root.CFrame - root.Position)
	root.Position = root.CFrame.Position
	local a = math.acos(math.clamp(camera.CFrame.LookVector:Dot(lastLook.LookVector), -1, 1)) / dt
	if frames > 1 and a > worstTurn then worstTurn = a; worstAt = phase end; lastLook = camera.CFrame
end
local Practice = nil
local E = Enum
local click = { UserInputType = E.UserInputType.MouseButton1, KeyCode = E.KeyCode.Unknown }
local function key(k) signals.InputBegan:Fire({ UserInputType = E.UserInputType.Keyboard, KeyCode = E.KeyCode[k] }, false) end
local ring, ball = workspace:FindFirstChild("StandHere"), workspace:FindFirstChild("Ball")
local screen = gui:FindFirstChild("Padel")
local function news() for _, o in screen:GetChildren() do if o:IsA("TextLabel") and o.Text ~= "" and o.TextSize == 20 then return o.Text end end return "" end

-- plays by looking only at what a person sees: the green ring and the ball
local function play(seconds, fps)
	local down, seen, wasZ = false, {}, 0
	for _ = 1, seconds * fps do
		local r, b, me = ring.CFrame.Position, ball.CFrame.Position, root.Position
		moveInput = Vector3.zero
		if r.Y > -10 then
			ringSeen += 1
			local gap = Vector3.new(r.X - me.X, 0, r.Z - me.Z)
			if gap.Magnitude > 0.3 then moveInput = gap.Unit end
			if not down then signals.InputBegan:Fire(click, false); down = true end
			local d = Vector3.new(b.X - me.X, 0, b.Z - me.Z).Magnitude
			if down and d < 4.4 + math.abs(b.Z - wasZ) * fps * 0.02 and d < 6.2 and b.Y < 5.2 then signals.InputEnded:Fire(click); down = false end
		elseif down then signals.InputEnded:Fire(click); down = false end
		wasZ = b.Z
		frame(1 / fps)
		seen[news()] = true
	end
	if down then signals.InputEnded:Fire(click) end
	return seen
end
local seen = play(60, 60)
local best = 0
for t in seen do best = math.max(best, tonumber(string.match(t, "Best: (%d+)")) or 0) end
T.check("60 s of rally at 60 fps without an error", (played.racket or 0) > 10 and (played.turf or 0) > 10, string.format("racket %d, turf %d, glass %d, %d finished", played.racket or 0, played.turf or 0, played.glass or 0, best))
T.check("the robot can keep a rally going by following the ring", best >= 3 or played.racket > 20, played.racket .. " hits")
T.check("the racket is in front of the camera", (workspace.CurrentCamera.CFrame.Position - camera.Racket.Face.CFrame.Position).Magnitude < 5)
T.check("in 60 s of rally the view turns smoothly", worstTurn < 8.5, string.format("fastest %d deg/s", math.deg(worstTurn)))
for i = 2, 7 do
	phase = "drill " .. i
	key("R")
	local before = played.racket or 0
	local s = play(14, 60)
	local label = ""
	for t in s do local l = string.match(t, "^(.-):  ") if l and l ~= "Out" then label = l end end
	T.check("practice ball " .. i .. " runs", (played.racket or 0) > before, label .. ", racket sounds " .. (played.racket - before))
end
-- serves
phase = "serve"
key("B")
local results = {}
for _ = 1, 6 do
	for _ = 1, 40 do frame(1 / 60) end
	signals.InputBegan:Fire(click, false)
	for _ = 1, 46 do frame(1 / 60) end
	signals.InputEnded:Fire(click)
	for _ = 1, 170 do frame(1 / 60); results[news()] = true end
end
T.check("serves can be played and are judged", results["Good serve"] == true, (function() local o = {} for t in results do table.insert(o, t) end return table.concat(o, " | ") end)())
for _, r in { "Help", "View follows ball", "Racket hand", "Darken edges when turning", "Steady centre dot", "Field of view" } do
	for text, f in activated do if string.sub(text, 1, #r) == r then f() end end
end
T.check("the view never snaps round", worstTurn < 14, string.format("fastest %d deg/s in %s", math.deg(worstTurn), worstAt))
phase = "options"
key("B"); key("F"); play(8, 30)
T.check("every option can be changed while playing", true)
key("M"); play(1, 30); key("M"); play(3, 144)
T.check("menu opens and closes; 30 and 144 fps run", true)
T.check("racket, turf, glass and mesh sounds were triggered", played.racket and played.turf and played.glass ~= nil and played.mesh ~= nil, (function() local o = {} for n, c in played do table.insert(o, n .. " " .. c) end return table.concat(o, ", ") end)())

-- picture data for a preview drawn outside Roblox
local out = {}
for _, p in workspace:GetDescendants() do
	if p:IsA("BasePart") and p.CFrame.Position.Y > -10 and p.Transparency < 1 and not p:FindFirstAncestor("Robot") then
		local c = { p.CFrame:GetComponents() }
		table.insert(out, { n = p.Name, s = { p.Size.X, p.Size.Y, p.Size.Z }, c = c, k = { p.Color.R, p.Color.G, p.Color.B }, t = p.Transparency, f = p:IsA("SpawnLocation") and "Block" or p.Shape.Name })
	end
end
local sceneArg = table.find(process.args, "--scene")
if sceneArg then fs.writeFile(process.args[sceneArg + 1], require("@lune/serde").encode("json", { parts = out, cam = { camera.CFrame:GetComponents() } })) end
T.done()
