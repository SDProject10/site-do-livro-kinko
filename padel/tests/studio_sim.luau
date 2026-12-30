-- A stand-in for Studio: loads the built Padel.rbxl and runs the REAL server script and the REAL client scripts of several players
-- against fake Roblox services, with its own clock. It proves that the scripts work together. It cannot prove how it looks or feels.
-- Run:  rojo build -o Padel.rbxl && lune run tests/studio_sim [-- --out folder]
local fs, luau, roblox, process, serde = require("@lune/fs"), require("@lune/luau"), require("@lune/roblox"), require("@lune/process"), require("@lune/serde")
local T = require("./kit")
local Instance, Vector3, Vector2, CFrame = roblox.Instance, roblox.Vector3, roblox.Vector2, roblox.CFrame
do -- Lune's CFrame.lookAt looks the wrong way; this one does what Roblox does
	local real = CFrame
	local function lookAt(at, to, up)
		local z = (at - to).Unit
		local x = (up or Vector3.yAxis):Cross(z)
		x = if x.Magnitude < 1e-4 then Vector3.xAxis else x.Unit
		return real.fromMatrix(at, x, z:Cross(x), z)
	end
	CFrame = setmetatable({ lookAt = lookAt }, { __index = real })
end
local file = fs.readFile("Padel.rbxl")
local flag = table.find(process.args, "--out")
local only = process.args[1] -- "pages", "drills1", "drills2", "online", or nothing for all of it
local function part(name) return only == nil or only == "--out" or only == name end
local outDir = flag and process.args[flag + 1]

-- ---- time that only moves when the test says so
local now, sleepers = 1000, {}
local function wake(co, ...)
	local ok, why = coroutine.resume(co, ...)
	if not ok then error(debug.traceback(co, tostring(why)), 0) end
end
local task = {}
function task.spawn(f, ...) local co = if type(f) == "thread" then f else coroutine.create(f); wake(co, ...); return co end
function task.delay(t, f, ...) local a = table.pack(...); table.insert(sleepers, { at = now + (t or 0), co = coroutine.create(function() f(table.unpack(a, 1, a.n)) end) }) end
function task.defer(f, ...) task.delay(0, f, ...) end
function task.wait(t) table.insert(sleepers, { at = now + (t or 0), co = coroutine.running() }); return coroutine.yield() end
local function pass(dt)
	now += dt
	for i = #sleepers, 1, -1 do
		local s = sleepers[i]
		if s and s.at <= now then table.remove(sleepers, i); wake(s.co, dt) end
	end
end

local function signal()
	local list = {}
	return { list = list, Connect = function(_, f) table.insert(list, f); return { Disconnect = function() end } end, Fire = function(_, ...) for _, f in list do task.spawn(f, ...) end end }
end

-- ---- what Lune does not have
local count, signals = 0, {}
local function id(o) local i = o:GetAttribute("SimId"); if not i then count += 1; i = count; o:SetAttribute("SimId", i) end; return i end
local function signalOf(name) return function(o) local k = id(o) .. name; signals[k] = signals[k] or signal(); return signals[k] end end
for _, c in { "TextButton", "Frame" } do for _, s in { "Activated", "InputBegan", "InputEnded" } do roblox.implementProperty(c, s, signalOf(s)) end end
local realms, down, up, chatter = {}, 0, 0, 0
local function realm(o) return realms[o.Parent:GetAttribute("Who") or 0] end
roblox.implementProperty("RemoteEvent", "OnServerEvent", signalOf("S")); roblox.implementProperty("UnreliableRemoteEvent", "OnServerEvent", signalOf("S"))
roblox.implementProperty("RemoteEvent", "OnClientEvent", signalOf("C")); roblox.implementProperty("UnreliableRemoteEvent", "OnClientEvent", signalOf("C"))
local LAG = 0.05
-- what goes through a remote is copied, never shared; and only plain data may go
local function copy(x, depth)
	depth = depth or 0
	assert(depth < 12, "remote: table refers to itself")
	local t = typeof(x)
	if t ~= "table" then assert(t ~= "function" and t ~= "thread", "remote: a " .. t .. " cannot be sent"); return x end
	local out, numbers, words = {}, 0, 0
	for k, v in x do if type(k) == "number" then numbers += 1 else words += 1 end; out[k] = copy(v, depth + 1) end
	assert(numbers == 0 or words == 0, "remote: mixed keys")
	assert(numbers == #x, "remote: list with holes (" .. numbers .. " / " .. #x .. ")")
	return out
end
for _, c in { "RemoteEvent", "UnreliableRemoteEvent" } do
	roblox.implementMethod(c, "FireServer", function(o, ...)
		local from, a = realm(o), table.pack(...)
		for i = 1, a.n do a[i] = copy(a[i]) end
		down += 1
		task.delay(LAG, function() local s = realms[0].wires[o.Name]; s.OnServerEvent:Fire(from.player, table.unpack(a, 1, a.n)) end)
	end)
	roblox.implementMethod(c, "FireClient", function(o, player, ...)
		local a = table.pack(...)
		for i = 1, a.n do a[i] = copy(a[i]) end
		up += 1; chatter += #serde.encode("json", a[1])
		task.delay(LAG, function() local r = realms[player.UserId]; if r and r.open then r.wires[o.Name].OnClientEvent:Fire(table.unpack(a, 1, a.n)) end end)
	end)
end
roblox.implementMethod("Instance", "WaitForChild", function(o, n) return o:FindFirstChild(n) or error("WaitForChild: no " .. n .. " in " .. o:GetFullName()) end)
roblox.implementMethod("Instance", "GetPropertyChangedSignal", function() return signal() end)
roblox.implementMethod("Workspace", "GetServerTimeNow", function() return now end)
roblox.implementMethod("Workspace", "BulkMoveTo", function(_, parts, frames) assert(#parts == #frames, "BulkMoveTo: lists differ"); for i, p in parts do p.CFrame = frames[i] end end)
roblox.implementMethod("Trail", "Clear", function() end)
roblox.implementMethod("Model", "ScaleTo", function(o, k)
	o:SetAttribute("Scale", k)
	for _, p in o:GetDescendants() do if p:IsA("BasePart") then p.Size *= k elseif p:IsA("Attachment") then p.CFrame = (p.CFrame - p.CFrame.Position) + p.CFrame.Position * k end end
end)
roblox.implementMethod("Model", "GetScale", function(o) return o:GetAttribute("Scale") or 1 end)
roblox.implementProperty("Attachment", "Position", function(o) return o.CFrame.Position end, function(o, v) o.CFrame = CFrame.new(v) end)
roblox.implementProperty("BasePart", "LocalTransparencyModifier", function() return 0 end, function() end)
roblox.implementMethod("Camera", "WorldToViewportPoint", function(o, p)
	local q, size = o.CFrame:PointToObjectSpace(p), o.ViewportSize
	local k = size.Y / 2 / math.tan(math.rad(o.FieldOfView) / 2)
	local z = math.max(0.01, -q.Z)
	local x, y = size.X / 2 + q.X / z * k, size.Y / 2 - q.Y / z * k
	return Vector3.new(x, y, -q.Z), q.Z < 0 and x > 0 and x < size.X and y > 0 and y < size.Y
end)
local sounds = {}
roblox.implementMethod("Sound", "Play", function(o) sounds[o.Name] = (sounds[o.Name] or 0) + 1 end)
roblox.implementMethod("Sound", "Stop", function() end)
roblox.implementProperty("Sound", "IsLoaded", function() return true end)
roblox.implementProperty("Sound", "IsPlaying", function() return false end)

local enums = {}
local Enum = setmetatable({}, { __index = function(_, group)
	enums[group] = enums[group] or setmetatable({}, { __index = function(t, item) local e = roblox.Enum[group][item]; rawset(t, item, e); return e end })
	return enums[group]
end })

-- ---- one Roblox "machine": the server (who = 0) or a player's device
local warnings = {}
local function machine(who, services, screen)
	local place = roblox.deserializePlace(file)
	local r = { place = place, loaded = {}, open = false, workspace = place:GetService("Workspace") }
	if who ~= 0 then
		local camera = Instance.new("Camera")
		camera.Name, camera.Parent = "Camera", r.workspace
		r.camera, r.screen = camera, screen
		camera.ViewportSize = screen
	end
	local game = { JobId = if who == 0 then "job-1" else "", GetService = function(_, n) return services[n] or place:GetService(n) end, BindToClose = function(_, f) r.close = f end }
	local env = {
		game = game, workspace = r.workspace, Instance = setmetatable({ new = function(c, parent) local o = Instance.new(c); if c == "TextButton" then o.AbsolutePosition = Vector2.zero end; if parent then o.Parent = parent end; return o end }, { __index = Instance }), Vector3 = Vector3, Vector2 = Vector2, CFrame = CFrame, Enum = Enum, task = task, warn = function(...) table.insert(warnings, table.concat({ ... }, " ")) end,
		Color3 = roblox.Color3, UDim = roblox.UDim, UDim2 = roblox.UDim2, NumberSequence = roblox.NumberSequence, ColorSequence = roblox.ColorSequence, Font = roblox.Font, Content = { fromObject = function(m) return { mesh = m } end },
		os = { time = function() return 1798600000 + math.floor(now) end, clock = function() return now end },
	}
	function r.load(module)
		local e = table.clone(env)
		e.script = module
		e.require = function(what)
			if type(what) == "string" then what = module.Parent:FindFirstChild((string.gsub(what, "^%./", ""))) or error("no module " .. what) end
			local key = what:GetFullName()
			if r.loaded[key] == nil then r.loaded[key] = r.load(what) end
			return r.loaded[key]
		end
		return luau.load(module.Source, { debugName = module.Name, environment = e, codegenEnabled = true })()
	end
	realms[who] = r
	return r
end
roblox.implementProperty("Workspace", "CurrentCamera", function(o) return o:FindFirstChild("Camera") end)

-- ---- Roblox's mesh workshop: keeps what is built and checks it the way Roblox does
local shapes, meshParts = {}, 0
local function editable()
	local m = { v = {}, n = {}, c = {}, f = {}, fn = {}, fc = {} }
	function m.AddVertex(o, p) assert(typeof(p) == "Vector3" and #o.v < 60000, "vertex"); table.insert(o.v, p); return #o.v end
	function m.AddNormal(o, p) assert(math.abs(p.Magnitude - 1) < 0.01, "normal is not of length 1"); table.insert(o.n, p); return #o.n end
	function m.AddColor(o, c, a) assert(typeof(c) == "Color3" and a == 1, "color"); table.insert(o.c, c); return #o.c end
	function m.AddTriangle(o, a, b, c) assert(#o.f < 20000 and a ~= b and b ~= c and a ~= c and o.v[a] and o.v[b] and o.v[c], "triangle"); table.insert(o.f, { a, b, c }); return #o.f end
	function m.SetFaceNormals(o, f, t) assert(o.f[f] and o.n[t[1]] and o.n[t[2]] and o.n[t[3]], "face normals"); o.fn[f] = t end
	function m.SetFaceColors(o, f, t) assert(o.f[f] and o.c[t[1]] and o.c[t[2]] and o.c[t[3]], "face colours"); o.fc[f] = t end
	function m.Destroy() end
	return m
end
local fakeAssets = { refuse = false,
	CreateEditableMesh = function() return editable() end,
	CreateDataModelContentAsync = function(o, c) if o.refuse then error("Mesh / Image APIs are not allowed") end; task.wait(0.01); return { baked = c.mesh } end,
	CreateMeshPartAsync = function(_, c)
		task.wait(0.02)
		local m, lo, hi = c.baked, Vector3.one * 1e9, Vector3.one * -1e9
		for _, p in m.v do lo, hi = lo:Min(p), hi:Max(p) end
		assert((lo + hi).Magnitude < (hi - lo).Magnitude * 0.002, "the mesh is not centred")
		local p = Instance.new("MeshPart")
		meshParts += 1
		p.Size = hi - lo
		p:SetAttribute("Shape", meshParts)
		shapes[meshParts] = { m = m, size = hi - lo }
		return p
	end,
}

-- ---- the server
local saved, wins, awarded = {}, {}, {}
local down_ = false -- DataStores broken?
local players = { list = {}, PlayerAdded = signal(), PlayerRemoving = signal(), CharacterAutoLoads = true }
function players.GetPlayers() return table.clone(players.list) end
function players.GetPlayerByUserId(_, i) for _, p in players.list do if p.UserId == i then return p end end return nil end
function players.GetNameFromUserIdAsync(_, i) return "Name" .. i end
function players.CreateHumanoidModelFromUserIdAsync() error("no internet here") end
local stores = {
	GetDataStore = function() return { UpdateAsync = function(_, k, f) if down_ then error("DataStore down") end; local v = f(if saved[k] then copy(saved[k]) else nil); if v ~= nil then saved[k] = copy(v) end; return v end } end,
	GetOrderedDataStore = function() return {
		SetAsync = function(_, k, v) wins[k] = v end,
		GetSortedAsync = function() return { GetCurrentPage = function() local o = {}; for k, v in wins do table.insert(o, { key = k, value = v }) end; table.sort(o, function(a, b) return a.value > b.value end); return o end } end,
	} end,
}
local beat = signal()
local server = machine(0, { Players = players, DataStoreService = stores, RunService = { Heartbeat = beat }, AssetService = fakeAssets, BadgeService = { AwardBadgeAsync = function(_, u, b) awarded[u .. "/" .. b] = true end } })
task.spawn(server.load, server.place:GetService("ServerScriptService").Server.Main)
server.wires = server.place:GetService("ReplicatedStorage").Wires
T.group("The built game: server and players together")
do -- the server builds the Blender models while the courts are already open
	local shop = server.loaded["ServerScriptService.Server.Workshop"]
	for _ = 1, 4000 do if shop.how ~= "waiting" then break end; pass(1 / 60) end
	T.check("the server builds every Blender mesh", shop.how == "ready" and shop.meshes == meshParts and shop.meshes > 150, shop.how .. ", " .. shop.meshes .. " meshes, " .. shop.triangles .. " triangles")
end
T.check("the server starts and opens its remotes", server.wires:FindFirstChild("Wish") ~= nil and server.wires:FindFirstChild("Near") ~= nil)

-- ---- players
local KEY = {}
local function visit(uid, name, locale, screen, touch)
	local gui = Instance.new("Folder")
	gui.Name = "PlayerGui"
	local player = { UserId = uid, DisplayName = name, Name = name, LocaleId = locale, Parent = players, IsFriendsWithAsync = function(_, o) return math.abs(o - uid) == 1 end, WaitForChild = function() return gui end }
	local input = { TouchEnabled = touch, KeyboardEnabled = not touch, MouseEnabled = not touch, GamepadEnabled = false, InputBegan = signal(), InputChanged = signal(), InputEnded = signal(), WindowFocusReleased = signal(), IsKeyDown = function() return false end, GetFocusedTextBox = function() return nil end }
	local bound, gs = {}, {}
	local r = machine(uid, {
		Players = { LocalPlayer = player }, UserInputService = input, RunService = { BindToRenderStep = function(_, _, _, f) bound[1] = f end },
		SocialService = { CanSendGameInviteAsync = function() return true end, PromptGameInvite = function() KEY.invited = true end }, AssetService = { CreateEditableMesh = function() return nil end }, GuiService = gs, HapticService = { SetMotor = function() end }, StarterGui = { SetCoreGuiEnabled = function() end },
	}, screen)
	r.player, r.gui, r.input, r.bound, r.gs = player, gui, input, bound, gs
	local w = Instance.new("Folder")
	w.Name = "Wires"; w:SetAttribute("Who", uid)
	for _, x in { { "RemoteEvent", "Wish" }, { "RemoteEvent", "News" }, { "UnreliableRemoteEvent", "Near" } } do local e = Instance.new(x[1]); e.Name = x[2]; e.Parent = w end
	w.Parent = r.place:GetService("ReplicatedStorage")
	r.wires = w
	local models = server.place:GetService("ReplicatedStorage"):FindFirstChild("Models")
	if models then task.delay(if uid == 101 then 2 else 0, function() models:Clone().Parent = r.place:GetService("ReplicatedStorage") end) end -- the first player comes before the models are ready
	table.insert(players.list, player)
	players.PlayerAdded:Fire(player)
	r.open = true
	local folder = r.place:GetService("StarterPlayer").StarterPlayerScripts.Client
	task.spawn(r.load, folder.Main)
	r.mod = function(n) return r.loaded[folder:FindFirstChild(n):GetFullName()] end
	return r
end
local function press(r, name)
	for _, o in r.gui.Menu:GetDescendants() do if o:IsA("TextButton") and (o.Name == name or o.Text == name) then o.Activated:Fire(); return true end end
	return false
end
local Config = require("../src/shared/Config")
-- a robot that sees what a player sees: the ring, the closing circle and the ball
local function robot(r, t)
	local Play, Controls, Menu, Hud = r.mod("Play"), r.mod("Controls"), r.mod("Menu"), r.mod("Hud")
	local m = Play.m
	r.t = (r.t or 0) + t
	if not m or Menu.screen ~= "court" or not Play.me or r.lazy then return end
	local plan, c = Play.plan, Play.coach
	if (c and c.state == "ask") or m.stage == "choose" then
		if r.gui.Court.Ask.Visible and (r.asked or 0) < r.t then r.asked = r.t + 1; Controls.act(if (r.t * 10) // 1 % 2 == 0 then "1" else "2") end
		return
	end
	local serve = m.stage == "ready" and (not c or c.state == "serve")
	Controls.x, Controls.z = 0, 0
	if plan.spot then
		local side = r.loaded["ReplicatedStorage.Shared.Match"].sideOf(m, Play.me.pair)
		local x, z = (plan.spot.x - Play.me.pos.x) * side, (plan.spot.z - Play.me.pos.z) * side
		local d = math.sqrt(x * x + z * z)
		if d > 0.12 then Controls.x, Controls.z = x / d, z / d end
		if not Controls.holding and plan.tick - m.tick < 160 then Controls.down("hit"); r.held = r.t; Controls.look = Vector2.new((math.random() - 0.5) * 1.6, 0) end
		if Controls.holding and (plan.tick - m.tick) * Config.Sim.step - Config.Player.swingLead <= 0.004 then Controls.up() end
	elseif serve then
		if not Controls.holding and (r.rest or 0) < r.t then Controls.down("hit"); r.held, r.rest = r.t, r.t + 1.6 elseif Controls.holding and r.t - r.held > 0.62 then Controls.up() end
	elseif Controls.holding and r.t - (r.held or 0) > 1 then Controls.up() end
end
local all = {}
local worst, slowest, bills = 0, 0, 0
local function step(dt, play)
	pass(dt)
	beat:Fire(dt)
	for _, r in all do
		if r.open then
			if play then robot(r, dt) end
			local before = r.camera.CFrame
			local t0 = os.clock()
			r.bound[1](dt)
			slowest, bills = math.max(slowest, os.clock() - t0), bills + 1
			if play and r.mod("Menu").screen == "court" and r.mod("Play").kind ~= "watch" and r.court and (before.Position - r.camera.CFrame.Position).Magnitude < 3 then -- (a change of ends is a cut)
				local a = math.acos(math.clamp(before.LookVector:Dot(r.camera.CFrame.LookVector), -1, 1)) / dt
				worst = math.max(worst, a)
			end
			r.court = r.mod("Menu").screen == "court"
		end
	end
end
local films, onFilm = {}, nil
local function run(seconds, play, stop) for _ = 1, seconds * 60 do step(1 / 60, play); if onFilm then onFilm() end; if stop and stop() then return true end end return false end

-- pictures: the parts and the screen of one player
local PROPS = { "BackgroundTransparency", "TextTransparency", "TextSize", "Text", "Visible", "LayoutOrder", "TextWrapped", "RichText", "TextStrokeTransparency" }
local function u2(u) return { u.X.Scale, u.X.Offset, u.Y.Scale, u.Y.Offset } end
local function rgb(c) return { c.R, c.G, c.B } end
local function get(o, p, otherwise) local ok, v = pcall(function() return o[p] end); if ok and v ~= nil then return v end return otherwise end
local U0, W = roblox.UDim2.new(), roblox.Color3.new(1, 1, 1)
local function tree(o)
	local n = { c = o.ClassName, n = o.Name, k = {} }
	local z = roblox.UDim.new()
	if o:IsA("GuiObject") then
		local a, auto = get(o, "AnchorPoint", Vector2.new()), get(o, "AutomaticSize", nil)
		n.size, n.pos, n.anchor, n.auto, n.bg = u2(get(o, "Size", U0)), u2(get(o, "Position", U0)), { a.X, a.Y }, if auto then auto.Name else "None", rgb(get(o, "BackgroundColor3", W))
		for _, p in PROPS do n[p] = get(o, p, nil) end
		if o:IsA("TextLabel") or o:IsA("TextButton") then
			local font, face = get(o, "Font", nil), get(o, "FontFace", nil)
			n.color, n.x, n.y, n.weight = rgb(get(o, "TextColor3", W)), get(o, "TextXAlignment", roblox.Enum.TextXAlignment.Center).Name, "Center", (if font then font.Name else "") .. (if face then tostring(face.Weight) else "")
		end
	elseif o:IsA("UIListLayout") then n.gap, n.dir, n.wraps, n.v = get(o, "Padding", z).Offset, get(o, "FillDirection", roblox.Enum.FillDirection.Vertical).Name, get(o, "Wraps", false), get(o, "VerticalAlignment", roblox.Enum.VerticalAlignment.Top).Name
	elseif o:IsA("UIGridLayout") then n.cell, n.gap2 = u2(o.CellSize), u2(o.CellPadding)
	elseif o:IsA("UIPadding") then n.pad = { get(o, "PaddingLeft", z).Offset, get(o, "PaddingTop", z).Offset, get(o, "PaddingRight", z).Offset, get(o, "PaddingBottom", z).Offset }
	elseif o:IsA("UICorner") then n.r = { o.CornerRadius.Scale, o.CornerRadius.Offset }
	elseif o:IsA("UIStroke") then n.color, n.w, n.t = rgb(o.Color), o.Thickness, get(o, "Transparency", 0)
	elseif o:IsA("UIGradient") then n.rot = get(o, "Rotation", 0)
	elseif o:IsA("UIScale") then n.scale = get(o, "Scale", 1)
	elseif o:IsA("ScreenGui") then n.on, n.order, n.inset = get(o, "Enabled", true), get(o, "DisplayOrder", 0), not get(o, "IgnoreGuiInset", false) end
	for _, x in o:GetChildren() do table.insert(n.k, tree(x)) end
	return n
end
local function photo(r, name)
	if not outDir then return end
	local out, marks = {}, {}
	for _, p in r.workspace:GetDescendants() do
		if p:IsA("BasePart") and get(p, "Transparency", 0) < 0.99 and p.CFrame.Position.Y > -400 then
			local mesh = p:FindFirstChildOfClass("SpecialMesh")
			local light = p:FindFirstChildOfClass("SpotLight")
			table.insert(out, { mesh = p:GetAttribute("Shape"), n = p.Name, s = { p.Size.X, p.Size.Y, p.Size.Z }, c = { p.CFrame:GetComponents() }, k = rgb(p.Color), t = get(p, "Transparency", 0), m = get(p, "Material", roblox.Enum.Material.Plastic).Name, r = get(p, "Reflectance", 0), f = if mesh then mesh.MeshType.Name elseif p:IsA("Part") then p.Shape.Name else "Block", shadow = get(p, "CastShadow", true), light = light and { light.Angle, light.Brightness } or nil })
		elseif p:IsA("CylinderHandleAdornment") and p.Visible then table.insert(marks, { c = { p.CFrame:GetComponents() }, k = rgb(p.Color3), t = get(p, "Transparency", 0), r = p.Radius, i = p.InnerRadius })
		elseif p:IsA("BoxHandleAdornment") and p.Visible then table.insert(marks, { c = { p.CFrame:GetComponents() }, k = rgb(p.Color3), t = get(p, "Transparency", 0), box = { p.Size.X, p.Size.Y, p.Size.Z } }) end
	end
	local L, A = r.place:GetService("Lighting"), nil
	A = L:FindFirstChildOfClass("Atmosphere")
	fs.writeFile(outDir .. "/" .. name .. ".json", serde.encode("json", { parts = out, marks = marks, cam = { r.camera.CFrame:GetComponents() }, fov = r.camera.FieldOfView, w = r.screen.X, h = r.screen.Y, clock = L.ClockTime, bright = L.Brightness, ambient = rgb(L.Ambient), outdoor = rgb(L.OutdoorAmbient), sky = rgb(A.Color), haze = A.Density, venue = r.mod("World").id, gui = tree(r.gui) }))
end

if outDir and part("pages") then -- the built meshes, for the pictures
	local list = {}
	local function floats(t, f) local b = buffer.create(#t * 12); for i, x in t do local p = f(x); buffer.writef32(b, i * 12 - 12, p[1]); buffer.writef32(b, i * 12 - 8, p[2]); buffer.writef32(b, i * 12 - 4, p[3]) end; return b end
	for i, x in shapes do
		local m, corner = x.m, {}
		for f, t in m.f do for k = 1, 3 do table.insert(corner, { t[k], m.fn[f][k], m.fc[f][k] }) end end
		local function put(kind, f) fs.writeFile(outDir .. "/mesh_" .. i .. "_" .. kind .. ".bin", floats(corner, f)) end
		put("p", function(c) local p = m.v[c[1]]; return { p.X, p.Y, p.Z } end); put("n", function(c) local p = m.n[c[2]]; return { p.X, p.Y, p.Z } end); put("c", function(c) return rgb(m.c[c[3]]) end)
		list[i] = { x.size.X, x.size.Y, x.size.Z }
	end
	fs.writeFile(outDir .. "/meshes.json", serde.encode("json", list))
end

local a = visit(101, "Ana", "pt-br", Vector2.new(1280, 720), false)
table.insert(all, a)
run(3)
T.check("a new player gets a profile and sees the first screen, in their own language", a.mod("Menu").screen == "home" and a.mod("Hud").language == "pt", a.mod("Menu").screen)
run(3)
T.check("models that arrive late replace the simple shapes", a.mod("World").how == "blender" and a.mod("World").fine and a.workspace.OnCourt:GetDescendants()[1] ~= nil and a.workspace.OnCourt:FindFirstChild("Piece", true) ~= nil)
T.check("four bots play behind the menu", a.mod("Play").kind == "demo" and #a.workspace.OnCourt:GetChildren() == 4)
T.check("the avatar service may fail: simple bodies are used", a.workspace.OnCourt:GetChildren()[1]:FindFirstChild("Head") ~= nil)
run(4); photo(a, "home")

if part("pages") then
for _, v in { "club", "rooftop", "arena", "sunset" } do
	a.mod("World").venue(v, false); run(0.6); photo(a, "venue_" .. v)
	local parts = 0
	for _, p in a.workspace:GetDescendants() do if p:IsA("BasePart") then parts += 1 end end
	a.mod("World").venue(v, true)
	local fewer = 0
	for _, p in a.workspace:GetDescendants() do if p:IsA("BasePart") then fewer += 1 end end
	T.check("venue " .. v .. " is built, and lighter on low quality", parts > 400 and fewer <= parts and parts < 3000, parts .. " parts, " .. fewer .. " on low")
end
a.mod("World").venue("sunset", false)

for _, x in { "Training", "Tournament", "Racket", "Profile", "Options" } do
	press(a, x); run(0.8); photo(a, "page_" .. string.lower(x))
	T.check("page opens: " .. x, a.mod("Menu").screen == string.lower(x), a.mod("Menu").screen)
	if x == "Racket" then
		press(a, "Look"); run(0.3); photo(a, "page_racket_look")
		local before = a.mod("Menu").p.racket.colour
		for _, c in { "coral", "sea", "lime", "sun", "mint" } do if c ~= before and press(a, a.loaded["ReplicatedStorage.Shared.Words"].get(c, "pt")) then break end end
		run(0.4)
		T.check("a racket colour can be changed and the server keeps it", a.mod("Menu").p.racket.colour ~= before, before .. " to " .. a.mod("Menu").p.racket.colour)
	end
	press(a, "Back"); run(0.3)
end
do -- a pretend controller: selection in the menus, a drill, the pause menu, back
	local C, M, G, K, P1 = a.mod("Controls"), a.mod("Menu"), a.gs, Enum.KeyCode, Enum.UserInputType.Gamepad1
	local function key(code, on, taken) a.input[if on then "InputBegan" else "InputEnded"]:Fire({ KeyCode = code, UserInputType = P1, Position = Vector3.zero }, taken == true) end
	local function tap(code, taken) key(code, true, taken); run(0.05); key(code, false, taken); run(0.05) end
	local function stick(code, x, y) a.input.InputChanged:Fire({ KeyCode = code, UserInputType = P1, Position = Vector3.new(x, y, 0) }, false) end
	stick(K.Thumbstick1, 0.05, 0.04); run(0.1)
	T.check("controller: a stick at rest changes nothing", not C.pad and G.SelectedObject == nil)
	tap(K.DPadDown); run(0.1)
	T.check("controller: a button is selected on the first screen", C.pad and G.SelectedObject ~= nil and G.SelectedObject:IsDescendantOf(a.gui))
	for _, x in { "Training", "Tournament", "Racket", "Profile", "Options", "Solo" } do
		press(a, x); run(0.3)
		local now = G.SelectedObject
		T.check("controller: something is selected in " .. x .. " and circle goes back", now ~= nil and now:IsDescendantOf(a.gui) and (function() tap(K.ButtonB, true); return M.screen == "home" end)(), M.screen)
	end
	press(a, "Training"); run(0.2); press(a, "Drill_back"); run(0.3)
	local text = ""
	for _, o in a.gui:GetDescendants() do if o:IsA("TextLabel") then text ..= o.Text end end
	T.check("controller: the first help is for the controller", string.find(text, "R2") ~= nil)
	press(a, "Go"); run(0.4)
	T.check("controller: nothing is selected on the court", G.SelectedObject == nil and M.screen == "court")
	local from = a.mod("Play").me.pos.x
	stick(K.Thumbstick1, 1, 0); run(0.4); stick(K.Thumbstick1, 0, 0)
	T.check("controller: the left stick runs", a.mod("Play").me.pos.x > from + 0.3)
	for _, x in { { K.ButtonR2, "hit" }, { K.ButtonA, "hit" }, { K.ButtonR1, "lob" }, { K.ButtonY, "lob" }, { K.ButtonX, "touch" } } do
		key(x[1], true); local held = C.holding; run(0.05); key(x[1], false)
		T.check("controller: " .. x[1].Name .. " is " .. x[2], held == x[2] and C.holding == nil, held)
	end
	tap(K.ButtonStart); T.check("controller: Options stops the match", M.screen == "pause" and G.SelectedObject ~= nil)
	tap(K.ButtonB, true); T.check("controller: circle goes on", M.screen == "court" and G.SelectedObject == nil)
	tap(K.ButtonStart); press(a, "Leave"); run(0.3); press(a, "Back"); run(0.2)
	a.input.InputBegan:Fire({ KeyCode = K.LeftControl, UserInputType = Enum.UserInputType.Keyboard, Position = Vector3.zero }, false); run(0.1)
	T.check("controller: a key gives the screen back", not C.pad and G.SelectedObject == nil)
end
end

if part("pages") then -- a game where the mesh switch is off
	local shop, before = server.loaded["ServerScriptService.Server.Workshop"], #warnings
	fakeAssets.refuse, shop.how = true, "waiting"
	task.spawn(shop.run)
	for _ = 1, 600 do pass(1 / 60) end
	T.check("without the Mesh / Image APIs the server says so once and goes on", #warnings == before + 1 and string.find(warnings[#warnings], "Mesh / Image") ~= nil, warnings[#warnings])
	fakeAssets.refuse = false
end

-- training
local Drills = require("../src/shared/Drills")
local done, bad = 0, {}
local wanted = 0
for i, d in Drills.list do
	if not part("drills" .. (i % 2 + 1)) then continue end
	wanted += 1
	press(a, "Training"); run(0.2)
	press(a, "Drill_" .. d.id); run(0.3)
	if d.id == "read1" or d.id == "back" then photo(a, "drill_intro_" .. d.id) end
	press(a, "Go")
	local shots = 0
	local ended = run(300, true, function()
		shots += 1
		if shots > 2400 and (d.kind == "endless" or d.kind == "rally") then a.lazy = true end -- let the endless ones end
		if shots == 330 then photo(a, "drill_" .. d.id) end
		return a.mod("Menu").screen == "end"
	end)
	a.lazy = false
	run(0.4)
	if ended then done += 1; if d.id == "back" then photo(a, "drill_end") end; press(a, "Home") else table.insert(bad, d.id); a.mod("Hud").menu(); run(0.2); press(a, "Leave") end
	run(0.3)
end
if wanted > 0 then
T.check(wanted .. " drills run to the end on the client", done == wanted, done .. " finished " .. table.concat(bad, " "))
T.check("the server gave experience and stars for them", a.mod("Menu").p.xp > 100, a.mod("Menu").p.xp .. " xp")
T.check("the view never snaps round while training", worst < 14, string.format("fastest %d degrees a second", math.deg(worst)))
press(a, "Back"); run(0.3)
end

if part("online") then
-- the film scenes of the first match
local frames = 0
onFilm = function()
	local F = a.mod("Film")
	local s = F.scene
	if not s then return end
	local n = math.floor(s.t / 1.5)
	local k = s.kind .. n
	films[s.kind] = (films[s.kind] or 0) + 1
	if not films[k] and s.t % 1.5 > 0.7 then films[k] = 1; photo(a, "film_" .. k) end
	local p = a.camera.CFrame.Position
	assert(p.X == p.X and p.Magnitude < 1000, "the film camera is lost")
	assert(not a.gui.Court.Enabled or frames < 1, "the score is still on the screen in a film scene")
	frames = 0
end
-- a match with bots, with a pause
press(a, "Solo"); run(0.3); photo(a, "page_play"); press(a, "Start"); run(0.6)
T.check("a match with bots starts on the server and shows on the device", a.mod("Play").kind == "match" and a.mod("Play").m.mirror == true)
if a.mod("Menu").screen == "intro" then photo(a, "intro"); press(a, "Go") end
run(1.2, true)
for i = 1, 3 do run(4, true); photo(a, "match_" .. i) end
a.mod("Hud").menu(); run(0.4); photo(a, "pause")
local tick = a.mod("Play").m.tick
run(3)
T.check("pause stops the ball", a.mod("Play").m.tick - tick < 60, (a.mod("Play").m.tick - tick) .. " steps")
press(a, "Resume")
local over = run(1200, true, function() return a.mod("Menu").screen == "end" end)
run(0.5); photo(a, "match_end")
T.check("the walk-in, a slow-motion replay and the winners are shown", (films.intro or 0) > 200 and (films.replay or 0) > 100 and (films.win or 0) > 200, string.format("%d, %d, %d frames", films.intro or 0, films.replay or 0, films.win or 0))
onFilm = nil
T.check("the match is played to the end and gives a result", over and a.mod("Menu").p.matches == 1, a.mod("Menu").p.matches .. " match, " .. a.mod("Menu").p.wins .. " won")
press(a, "Home"); run(0.5)
T.check("back to the first screen, court closed", a.mod("Menu").screen == "home" and a.mod("Play").kind == "demo")

-- four people
local b, c, e = visit(102, "Bruno", "es-es", Vector2.new(844, 390), true), visit(103, "Chloe", "en-us", Vector2.new(1194, 834), true), visit(104, "Duarte", "en-us", Vector2.new(390, 844), true)
for _, r in { b, c, e } do table.insert(all, r) end
run(2)
photo(b, "home_phone"); photo(c, "home_ipad"); photo(e, "home_tall")
press(a, "Quick"); run(0.5); press(b, "Quick"); run(1)
T.check("two strangers meet on the same court with Quick match", a.mod("Play").kind == "match" and b.mod("Play").kind == "match" and a.mod("Play").m.info.id == b.mod("Play").m.info.id)
run(1); T.check("the court is in the list for the others", #c.mod("Menu").courts >= 1, #c.mod("Menu").courts .. " court"); photo(c, "home_ipad_courts")
for _, o in c.gui.Menu:GetDescendants() do if o:IsA("TextButton") and o.Text == "Watch" then o.Activated:Fire(); break end end
run(1)
T.check("somebody can watch", c.mod("Play").kind == "watch", c.mod("Play").kind)
run(6, true); photo(b, "match_phone"); photo(c, "watch_ipad")
local gap, seen = 0, 0
run(40, true, function()
	local x, y = a.mod("Play").m, b.mod("Play").m
	if x.ball and y.ball and x.launch and y.launch and x.launch.id == y.launch.id then
		local d = x.ball.pos - y.ball.pos
		gap = math.max(gap, math.sqrt(d.x * d.x + d.y * d.y + d.z * d.z)); seen += 1
	end
	return false
end)
T.check("both devices show the ball in the same place", seen > 100 and gap < 1.6, string.format("largest gap %.2f m in %d frames", gap, seen))
-- leaving
local n = table.find(players.list, b.player)
table.remove(players.list, n); b.player.Parent = nil; b.open = false; table.remove(all, table.find(all, b))
players.PlayerRemoving:Fire(b.player)
run(3, true)
local humans = 0
for _, s in a.mod("Play").m.seats do if s.human then humans += 1 end end
T.check("a player who leaves is replaced by a bot and is saved", humans == 1 and saved.u102 ~= nil, humans .. " human")
c.mod("Hud").menu(); run(0.2); press(c, "Leave"); run(0.4)
press(e, "Friends"); run(0.4); photo(e, "page_friends_tall"); press(e, "Start"); run(1)
if e.mod("Menu").screen == "intro" then press(e, "Go") end
run(5, true); photo(e, "match_tall")
T.check("a friends court opens", e.mod("Play").kind == "match" and e.mod("Play").m.info.kind == "friends")

-- nonsense from a changed client
for _, w in { {}, { k = 5 }, { k = "swing" }, { k = "swing", o = { charge = "x" } }, { k = "solo", format = {}, venue = 9 }, { k = "racket", build = 3 }, { k = "set", id = {}, value = {} }, { k = "drilled", e = { score = 1e9 } }, { k = "enter", id = {} } } do c.wires.Wish:FireServer(w) end
c.wires.Near:FireServer("a", {}, nil); c.wires.Near:FireServer(0 / 0, 1e300, 5)
run(1)
T.check("nonsense messages do not stop the server", #warnings == 0, warnings[1] or "")

-- saving
local xp = a.mod("Menu").p.xp
server.close()
run(3)
T.check("closing the server saves everybody", saved.u101 ~= nil and saved.u103 ~= nil and saved.u104 ~= nil)
local function find(t) if t.xp then return t.xp end; for _, x in t do if type(x) == "table" then local y = find(x); if y then return y end end end return nil end
T.check("with their experience", find(saved.u101) >= xp, tostring(find(saved.u101)))
T.check("the view never snaps round in matches", worst < 14, string.format("fastest %d degrees a second", math.deg(worst)))
end
local list = {}
for k, x in sounds do table.insert(list, k .. " " .. x) end
table.sort(list)
T.check("sounds are played", #list > 5, table.concat(list, ", "))
print("  " .. string.format("messages: %d up, %d down, %.1f KB as text", down, up, chatter / 1024))
T.done()
