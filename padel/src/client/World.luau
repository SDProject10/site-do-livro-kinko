--!strict
-- The court, the venue around it, light, ball, marks on the floor and small effects. All of it is built on the player's own device
-- from the shared data, so nothing has to be streamed, and only one venue exists at a time.
local Lighting = game:GetService("Lighting")
local Space = require("./Space")
local Models = require("./Models")
local Config, Court, Venues = Space.lib("Config"), Space.lib("Court"), Space.lib("Venues")
local S, C = Space.S, Config.Court
local v = Vector3.new
local M = Enum.Material
local SMOOTH = M.SmoothPlastic

local World = {}
World.id = ""
World.low = false

local function holder(name: string): Folder
	local f = Instance.new("Folder")
	f.Name = name
	f.Parent = workspace
	return f
end
local court, props = holder("Court"), nil :: Folder?

local function box(name: string, lo: Vector3, hi: Vector3, color: Color3, material: Enum.Material, parent: Instance, clear: number?): Part
	local p = Models.part("Part", name, hi - lo, color, material, parent) :: Part
	p.CFrame = CFrame.new((lo + hi) / 2 * S)
	p.Transparency = clear or 0
	return p
end

-- ---- court
local tinted: { [string]: { BasePart } } = { frame = {}, wire = {}, turf = {}, floor = {}, glass = {} }
World.fine = false -- is the court the Blender one?
local function buildCourt()
	court:ClearAllChildren()
	for _, list in tinted do table.clear(list) end
	local pack = Models.pack("court")
	World.fine = pack ~= nil
	if pack then
		local look: any = { frame = { M.Metal, Color3.fromRGB(58, 64, 72) }, clamp = { M.Metal, Color3.fromRGB(196, 204, 212) }, tape = { M.Fabric, Color3.new(1, 1, 1) }, fence = { SMOOTH, Color3.fromRGB(96, 104, 114) }, cord = { SMOOTH, Color3.fromRGB(16, 24, 31) } }
		for _, x in pack:GetChildren() do
			local mat = x:GetAttribute("mat") :: string
			local p = (x :: BasePart):Clone()
			p.Name, p.Material, p.Color, p.CFrame, p.Parent = mat, look[mat][1], look[mat][2], CFrame.new(x:GetAttribute("mid") :: Vector3), court
			p.Anchored, p.CanCollide, p.CanTouch, p.CanQuery, p.CastShadow = true, false, false, false, mat == "frame" or mat == "tape"
			if mat == "clamp" then p.Reflectance = 0.25 end
			if mat == "frame" then table.insert(tinted.frame, p) elseif mat == "fence" then table.insert(tinted.wire, p) end
		end
	end
	local W, L: number = C.halfWidth, C.halfLength
	local steel, wire = Color3.fromRGB(58, 64, 72), Color3.fromRGB(96, 104, 114)
	local out = 30
	table.insert(tinted.floor, box("Floor", v(-out, -0.5, -out), v(out, -0.03, out), wire, M.Concrete, court))
	local turf = box("Turf", v(-W, -0.2, -L), v(W, 0, L), Color3.fromRGB(44, 104, 168), M.Fabric, court)
	table.insert(tinted.turf, turf)
	for _, r in Court.lines do box("Line", v(r[1], -0.01, r[2]), v(r[3], 0.004, r[4]), Color3.new(1, 1, 1), SMOOTH, court) end
	local f, t = 0.03, 0.006
	for _, p in Court.panels do
		local lo, hi = v(p.min.x, p.min.y, p.min.z), v(p.max.x, p.max.y, p.max.z)
		local across = hi.X - lo.X > 1 -- a back wall; otherwise a side wall
		local s = if across then math.sign(lo.Z + hi.Z) else math.sign(lo.X + hi.X)
		local off = if across then v(0, 0, s * 0.03) else v(s * 0.03, 0, 0) -- the frame stands outside
		local a, b = lo + off, hi + off
		local function rod(x0: Vector3, x1: Vector3, thick: number, name: string, list: string, color: Color3)
			if pack then return end
			local half = v(if x1.X == x0.X then thick else 0, if x1.Y == x0.Y then thick else 0, if x1.Z == x0.Z then thick else 0)
			local q = box(name, x0 - half, x1 + half, color, if list == "frame" then M.Metal else SMOOTH, court)
			table.insert(tinted[list], q)
		end
		local mid = if across then v(0, 0, (a.Z + b.Z) / 2) else v((a.X + b.X) / 2, 0, 0)
		local function on(u: number, y: number): Vector3 return if across then v(u, y, mid.Z) else v(mid.X, y, u) end
		local from, to: number = if across then -W else lo.Z, if across then W else hi.Z
		if hi.Y - lo.Y > 0.05 and to - from > 0.2 then rod(on(from, hi.Y), on(to, hi.Y), f, "Rail", "frame", steel) end
		for u = from, to + 0.01, 2 do rod(on(u, lo.Y), on(u, hi.Y), f, "Post", "frame", steel) end
		if (to - from) % 2 > 0.05 then rod(on(to, lo.Y), on(to, hi.Y), f, "Post", "frame", steel) end
		if p.surface == "glass" then
			for u = from, to - 0.1, 2 do
				local n = if across then v(0, 0, s * 0.006) else v(s * 0.006, 0, 0)
				local w = if across then v(0.988, 0, 0.005) else v(0.005, 0, 0.988)
				local c = on(u + 1, 0) * (if across then v(1, 1, 0) else v(0, 1, 1)) + (if across then v(0, 0, s * L) else v(s * W, 0, 0)) + n
				local pane = box("Glass", c - w + v(0, lo.Y + 0.01, 0), c + w + v(0, hi.Y - 0.01, 0), Color3.fromRGB(196, 232, 240), SMOOTH, court, 0.82) -- not the Glass material: it can hide the ball's trail behind it
				pane.Reflectance = 0.1
				table.insert(tinted.glass, pane)
				-- glass has to be seen on every device: a bright edge and one soft streak of light on each pane
				local edge = Color3.fromRGB(226, 250, 255)
				local function strip(x0: number, y0: number, x1: number, y1: number)
					local p0, p1 = if across then v(c.X + x0, y0, c.Z) else v(c.X, y0, c.Z + x0), if across then v(c.X + x1, y1, c.Z) else v(c.X, y1, c.Z + x1)
					local thin = if across then v(0, 0, 0.007) else v(0.007, 0, 0)
					box("Edge", p0 - thin, p1 + thin, edge, SMOOTH, court, 0.45)
				end
				local y0, y1 = lo.Y + 0.01, hi.Y - 0.05
				strip(-0.985, y0, -0.965, y1); strip(0.965, y0, 0.985, y1); strip(-0.985, y1 - 0.02, 0.985, y1); strip(-0.985, y0, 0.985, y0 + 0.02)
				local tall = (y1 - y0) * 0.72
				local streak = Models.part("Part", "Streak", if across then v(0.13, tall, 0.004) else v(0.004, tall, 0.13), Color3.new(1, 1, 1), SMOOTH, court)
				streak.CFrame = CFrame.new((c + v(0, (y0 + y1) / 2, 0)) * S) * (if across then CFrame.Angles(0, 0, -0.38) else CFrame.Angles(0.38, 0, 0))
				streak.Transparency = 0.88
			end
		else
			local net = box("Mesh", lo, hi, wire, SMOOTH, court, if pack then 0.95 else 0.93)
			table.insert(tinted.wire, net)
			for y = math.ceil((lo.Y + 0.05) / 0.25) * 0.25, hi.Y - 0.05, 0.25 do rod(on(from, y), on(to, y), t, "Wire", "wire", wire) end
			for u = from + 0.25, to - 0.05, 0.25 do rod(on(u, lo.Y), on(u, hi.Y), t, "Wire", "wire", wire) end
		end
	end
	-- the net sags from the posts to the middle, so each half is one slightly tilted panel
	for _, s in { -1, 1 } do
		local drop = C.netEnd - C.netCentre
		local mid = (C.netEnd + C.netCentre) / 2
		local tilt = CFrame.Angles(0, 0, math.atan2(drop, W) * s)
		local function half(name: string, height: number, y: number, thick: number, color: Color3, clear: number)
			local p = Models.part("Part", name, v(W, height, thick), color, SMOOTH, court)
			p.CFrame, p.Transparency = CFrame.new(s * W / 2 * S, y * S, 0) * tilt, clear
		end
		half("Net", mid - 0.05, (mid - 0.05) / 2, 0.01, Color3.fromRGB(16, 24, 31), 0.62)
		if pack then continue end
		half("Tape", 0.05, mid - 0.025, 0.02, Color3.new(1, 1, 1), 0)
		for i = 1, 24 do
			local x = i * W / 24.5
			box("NetCord", v(s * x - 0.003, 0, -0.004), v(s * x + 0.003, mid - 0.05, 0.004), Color3.fromRGB(16, 24, 31), SMOOTH, court, 0.15)
		end
		for y = 0.1, 0.8, 0.1 do half("NetCord", 0.006, y, 0.008, Color3.fromRGB(16, 24, 31), 0.15) end
	end
	if not pack then box("NetStrap", v(-0.025, 0, -0.012), v(0.025, C.netCentre, 0.012), Color3.new(1, 1, 1), SMOOTH, court) end
end
buildCourt()

-- ---- venues
local MATERIAL: { [string]: Enum.Material } = { matte = SMOOTH, metal = M.Metal, wood = M.WoodPlanks, glow = M.Neon, concrete = M.Concrete, fabric = M.Fabric, leaf = M.LeafyGrass, city = SMOOTH, board = SMOOTH, disc = SMOOTH, crowd = SMOOTH }
local fans: { any } = {}
local turn = 0
local joy, beat = 0, 0

local function light(name: string, class: string): any
	local x = Lighting:FindFirstChildOfClass(class)
	if not x then
		x = Instance.new(class :: any)
		x.Name = name
		x.Parent = Lighting
	end
	return x
end
local air, bloom, grade, rays = light("Air", "Atmosphere"), light("Bloom", "BloomEffect"), light("Grade", "ColorCorrectionEffect"), light("Rays", "SunRaysEffect")

local seed = 5
local function dice(): number seed = (seed * 48271) % 2147483647; return seed / 2147483647 end

local function sign(p: BasePart)
	for _, face in { Enum.NormalId.Front, Enum.NormalId.Back, Enum.NormalId.Left, Enum.NormalId.Right } do
		local wide = if face == Enum.NormalId.Front or face == Enum.NormalId.Back then p.Size.X else p.Size.Z
		if wide > 4 then
			local g = Instance.new("SurfaceGui")
			g.Face, g.SizingMode, g.PixelsPerStud, g.LightInfluence, g.Parent = face, Enum.SurfaceGuiSizingMode.PixelsPerStud, 24, 0.2, p
			local n = math.max(1, wide // (4.2 * S))
			for i = 1, n do
				local text = Instance.new("TextLabel")
				text.Size, text.Position, text.BackgroundTransparency = UDim2.fromScale(0.8 / n, 0.8), UDim2.fromScale((i - 0.9) / n, 0.1), 1
				text.Font, text.TextScaled, text.TextColor3, text.Text = Enum.Font.GothamBlack, true, Color3.fromRGB(246, 239, 226), if i % 2 == 1 then "FOUR WALLS PADEL" else "READ THE GLASS"
				text.Parent = g
			end
		end
	end
end

-- the Blender arena: shell, furniture and people in the stands (models/worlds.py, props.py, people.py)
local STUFF: any = { plaster = M.Plaster, concrete = M.Concrete, wood = M.Wood, metal = M.Metal, fabric = M.Fabric, sand = M.Sand, rock = M.Rock, tile = M.Concrete, glow = M.Neon, gloss = SMOOTH, leaf = SMOOTH, city = SMOOTH, board = SMOOTH }
local SMALL = { bottle = true, glassware = true, coffee = true, cable = true, wallracket = true, vent = true } -- left out on light devices
local TRUE = Color3.new(1, 1, 1)
local function place(x: BasePart, at: CFrame, size: number, color: Color3, into: Instance): BasePart
	local p = x:Clone()
	p.Size, p.Color, p.CFrame, p.Parent = x.Size * size, color, at * CFrame.new((x:GetAttribute("mid") :: Vector3) * size), into
	p.Anchored, p.CanCollide, p.CanTouch, p.CanQuery, p.CastShadow = true, false, false, false, false
	return p
end
local function arena(pack: Folder, spec: any, low: boolean, into: Folder)
	for _, x in pack:GetChildren() do
		if x:IsA("MeshPart") then
			local p = place(x, CFrame.identity, 1, TRUE, into)
			p.Material = STUFF[x:GetAttribute("mat")] or SMOOTH
			p.CastShadow = not low and spec.id == "sunset"
			if p.Material == SMOOTH and not low then p.Reflectance = 0.04 end
		end
	end
	local file = pack:FindFirstChild("Place")
	if not file then return end
	local list = (require :: any)(file)
	local props_, people = Models.pack("props"), Models.pack("fans")
	if props_ then
		local kinds: { [string]: { BasePart } } = {}
		for _, x in props_:GetChildren() do
			local name = x:GetAttribute("prop") :: string
			kinds[name] = kinds[name] or {}
			table.insert(kinds[name], x :: BasePart)
		end
		for name, spots in list.props do
			if not ((low or World.medium) and SMALL[name]) then
				for _, q in spots do
					local at = CFrame.new(q[1] * S, q[2] * S, q[3] * S) * CFrame.Angles(0, math.rad(q[4]), 0)
					for _, x in kinds[name] or {} do
						if not (low and name == "seat" and not x:GetAttribute("dyed")) then
							local p = place(x, at, q[5], if x:GetAttribute("dyed") then Color3.new(q[6], q[7], q[8]) else TRUE, into)
							p.Material = STUFF[x:GetAttribute("mat")] or SMOOTH
							p.CastShadow = not low and name ~= "seat" and name ~= "cable" and p.Material ~= M.Neon
						end
					end
				end
			end
		end
	end
	if people then
		local moods: { { any } } = { {}, {}, {} }
		for _, x in people:GetChildren() do moods[(x:GetAttribute("mood") :: number) + 1][(x:GetAttribute("mix") :: number) + 1] = x end
		for n, q in list.crowd do
			local i = n - 1
			if (not low and not World.medium) or i % 2 == 0 then
				local mood = moods[(i * 7 + i // 5) % 7 % 3 + 1]
				local at = CFrame.new(q[1] * S, q[2] * S, q[3] * S) * CFrame.Angles(0, math.rad(q[4]), 0)
				local size = 0.92 + (q[5] - 0.95) * 0.7
				local body, rest = mood[1], mood[2 + i * 5 % 4]
				if body and rest then
					local a, b = place(body, at, size, Color3.new(q[6], q[7], q[8]), into), place(rest, at, size, TRUE, into)
					a.Material, b.Material = SMOOTH, SMOOTH
					if dice() > 0.25 then table.insert(fans, { a, b, a.CFrame, b.CFrame, dice() * 6 }) end
				end
			end
		end
	end
end

-- real moving water for the beach; a flat blue floor where the terrain cannot be used
local wet = false
local function sea(on: boolean): boolean
	return (pcall(function()
		local ground = workspace.Terrain
		if on then
			ground.WaterColor, ground.WaterReflectance, ground.WaterTransparency, ground.WaterWaveSize, ground.WaterWaveSpeed = Color3.fromRGB(24, 104, 128), 0.6, 0.35, 0.16, 9
			ground:FillBlock(CFrame.new(0, -0.55 * S - 6, -184 * S), v(1800, 12, 900), M.Water)
			wet = true
		elseif wet then
			ground:FillBlock(CFrame.new(0, -0.55 * S - 6, -184 * S), v(1808, 16, 908), M.Air)
			wet = false
		end
	end))
end
-- shafts of light under the floodlights at night
local function shaft(lamp: BasePart, into: Folder, l: any)
	local a, b = Instance.new("Attachment"), Instance.new("Attachment")
	a.Parent, b.Parent = lamp, lamp
	b.Position = lamp.CFrame:PointToObjectSpace(v(l[1] * 0.35, 0.4, l[3] * 0.55) * S)
	local x = Instance.new("Beam")
	x.Attachment0, x.Attachment1, x.FaceCamera, x.Width0, x.Width1 = a, b, true, 0.7 * S, 5.5 * S
	x.LightEmission, x.LightInfluence, x.Segments, x.Color = 1, 0, 1, ColorSequence.new(Color3.fromRGB(196, 214, 255))
	x.Transparency = NumberSequence.new(0.86, 1)
	x.Parent = lamp
end

World.how = "parts"
World.board = "FOUR WALLS\nPADEL"
local cube: { TextLabel } = {}
function World.score(text: string)
	World.board = text
	for _, t in cube do t.Text = text end
end
World.medium = false
local built = false -- how much was left out of the venue that stands there now
local function build(spec: any, low: boolean, into: Folder)
	table.clear(fans)
	local crowd = 0
	local pack = Models.pack("world_" .. spec.id)
	World.how = if pack then "blender" else "parts"
	if pack then arena(pack, spec, low, into) end
	-- until the Blender arena has arrived: the same list of shapes that models/build.py turns into the Blender venues
	for _, s in if pack then {} else spec.shapes do
		local kind, material = s[1], s[10]
		local at = CFrame.new(v(s[2], s[3], s[4]) * S) * CFrame.Angles(0, math.rad(s[8]), 0)
		local size, color = v(s[5], s[6], s[7]), Space.color(s[9])
		if kind == "person" then
			crowd += 1
			if not low or crowd % 3 == 0 then
				local body = Models.part("Part", "Fan", v(0.44, 0.62, 0.28), color, SMOOTH, into)
				local head = Models.part("Part", "Fan", v(0.24, 0.24, 0.24), Color3.fromHex(string.format("%06x", ({ 0xf0c4a0, 0xd9a07a, 0xa86f4c, 0x7a4a30, 0xe8b48c })[crowd % 5 + 1])), SMOOTH, into) :: Part
				head.Shape = Enum.PartType.Ball
				local a, b = at * CFrame.new(0, 0.33 * S, 0), at * CFrame.new(0, 0.79 * S, 0)
				body.CFrame, head.CFrame = a, b
				if dice() > 0.35 then table.insert(fans, { body, head, a, b, dice() * 6 }) end
			end
		else
			if kind == "cone" then
				for i = 0, 3 do
					local k = 1 - i * 0.24
					local p = Models.part("Part", "Cone", v(size.Y / 4, size.X * k, size.Z * k), color, MATERIAL[material] or SMOOTH, into) :: Part
					p.Shape = Enum.PartType.Cylinder
					p.CFrame = at * CFrame.new(0, (i - 1.5) * size.Y / 4 * S, 0) * CFrame.Angles(0, 0, math.pi / 2)
				end
			else
				local round = kind == "cyl"
				local p = Models.part("Part", material, if round then v(size.Y, size.X, size.Z) else size, color, MATERIAL[material] or SMOOTH, into) :: Part
				if round then p.Shape = Enum.PartType.Cylinder; at *= CFrame.Angles(0, 0, math.pi / 2)
				elseif kind == "ball" then
					local mesh = Instance.new("SpecialMesh")
					mesh.MeshType, mesh.Parent = Enum.MeshType.Sphere, p
				end
				p.CFrame = at
				p.CastShadow = not low and spec.id == "sunset" and (material == "metal" or material == "wood" or material == "leaf")
				if material == "board" then sign(p)
				elseif material == "city" and size.Y > 4 then -- lit windows on the walls that face the court
					local toZ = math.abs(s[4]) > math.abs(s[2])
					local face, wide = if toZ then size.Z / 2 else size.X / 2, if toZ then size.X else size.Z
					local way = if toZ then -math.sign(s[4]) else -math.sign(s[2])
					for _ = 1, if low then 3 else 8 do
						local w = Models.part("Part", "Window", if toZ then v(wide * (0.12 + dice() * 0.3), 0.5, 0.1) else v(0.1, 0.5, wide * (0.12 + dice() * 0.3)), ({ Color3.fromRGB(255, 212, 138), Color3.fromRGB(255, 190, 107), Color3.fromRGB(185, 215, 255) })[math.floor(dice() * 3) + 1], M.Neon, into)
						local side, y = (dice() - 0.5) * wide * 0.6, (dice() - 0.45) * size.Y * 0.9
						w.CFrame = at * CFrame.new((if toZ then v(side, y, way * face) else v(way * face, y, side)) * S)
					end
				end
			end
		end
	end
	for _, l in spec.lamps do
		local p = Models.part("Part", "Lamp", v(0.9, 0.08, 0.5), Color3.fromRGB(255, 246, 221), M.Neon, into)
		p.CFrame = CFrame.lookAt(v(l[1], l[2], l[3]) * S, v(0, 0, l[3] * 0.4) * S)
		local lamp = Instance.new("SpotLight")
		lamp.Face, lamp.Angle, lamp.Range, lamp.Brightness, lamp.Color = Enum.NormalId.Front, 115, 60, if spec.indoor then 1.6 else 2.6, Color3.fromRGB(255, 246, 225)
		lamp.Shadows = not low and l[1] > 0 and l[3] > 0 -- one lamp throws shadows, that is enough for the eye
		lamp.Parent = p
		if pack then p.Transparency = 1 end -- the arena has its own lamps
		if not low and not World.medium and (spec.id == "rooftop" or spec.id == "arena") then shaft(p, into, l) end
	end
	if not spec.sea or low then sea(false) end
	if spec.sea and (low or not sea(true)) then
		local flat = Models.part("Part", "Sea", v(600, 0.4, 300), Color3.fromRGB(38, 120, 150), SMOOTH, into)
		flat.CFrame, flat.Reflectance = CFrame.new(0, -0.75 * S, -184 * S), 0.35
	end
end

function World.venue(id: string, low: boolean)
	if World.id == id and World.low == low and built == World.medium and (World.how == "blender" or not Models.pack("world_" .. id)) and (World.fine or not Models.pack("court")) then return end
	built = World.medium
	if not World.fine and Models.pack("court") then buildCourt() end
	local spec = Venues.get(id)
	World.id, World.low = spec.id, low
	if props then props:Destroy() end
	props = holder("Venue")
	build(spec, low, props :: Folder)
	table.clear(cube)
	if id == "arena" and World.how == "blender" then -- the live score on the four sides of the cube over the court
		for i = 0, 3 do
			local p = Models.part("Part", "Cube", v(4, 1.6, 0.02), Color3.new(), SMOOTH, props)
			p.CFrame, p.Transparency = CFrame.Angles(0, i * math.pi / 2, 0) * CFrame.new(0, 10.9 * S, 2.27 * S), 1
			local g, t = Instance.new("SurfaceGui"), Instance.new("TextLabel")
			g.Face, g.SizingMode, g.PixelsPerStud, g.LightInfluence, g.Brightness, g.Parent = Enum.NormalId.Back, Enum.SurfaceGuiSizingMode.PixelsPerStud, 40, 0, 1.6, p
			t.Size, t.BackgroundTransparency, t.Font, t.TextScaled, t.RichText, t.TextColor3, t.Text, t.Parent = UDim2.fromScale(1, 1), 1, Enum.Font.GothamBlack, true, true, Color3.fromRGB(238, 246, 255), World.board, g
			table.insert(cube, t)
		end
	end
	local sky, horizon, sun = Space.color(spec.sky), Space.color(spec.horizon), Space.color(spec.sun)
	local night = spec.id == "rooftop" or spec.id == "arena"
	Lighting.ClockTime, Lighting.GeographicLatitude = spec.clock, if spec.id == "sunset" then 12 else 35
	Lighting.Brightness = if spec.indoor then 1.2 else spec.sunPower
	Lighting.Ambient = Color3.fromRGB(70, 74, 82):Lerp(Color3.new(1, 1, 1), if spec.indoor then 0.42 elseif night then 0.3 else 0.2)
	Lighting.OutdoorAmbient = sky:Lerp(Color3.new(1, 1, 1), 0.35):Lerp(Color3.new(), if night then 0.25 else 0.1)
	Lighting.ColorShift_Top, Lighting.EnvironmentDiffuseScale, Lighting.EnvironmentSpecularScale = sun:Lerp(Color3.new(), 0.75), 0.6, 1
	Lighting.GlobalShadows, Lighting.ExposureCompensation = not low, if spec.indoor then 0.15 else 0.05
	air.Density, air.Offset, air.Color, air.Decay, air.Haze, air.Glare = if spec.indoor then 0 else 0.26, 0.1, horizon, sun, if spec.indoor then 0 else 1.1, if spec.sea then 0.35 else 0
	bloom.Enabled, bloom.Intensity, bloom.Size, bloom.Threshold = not low, 0.35, 20, 1.6
	grade.Contrast, grade.Saturation, grade.TintColor = 0.06, 0.08, Color3.new(1, 1, 1):Lerp(sun, 0.06)
	pcall(function() -- soft clouds over the outdoor courts
		local sheet = workspace.Terrain:FindFirstChildOfClass("Clouds") or Instance.new("Clouds")
		sheet.Enabled, sheet.Cover, sheet.Density = not spec.indoor and not low, if night then 0.42 else 0.55, if night then 0.25 else 0.4
		sheet.Color, sheet.Parent = horizon:Lerp(Color3.new(1, 1, 1), if night then 0.1 else 0.55), workspace.Terrain
	end)
	rays.Enabled, rays.Intensity = not low and spec.sea, 0.06
	local turf, frame, floor = Space.color(spec.turf), Space.color(spec.frame), Space.color(spec.floor)
	for _, p in tinted.turf do p.Color = turf end
	for _, p in tinted.frame do p.Color = frame end
	for _, p in tinted.wire do p.Color = frame:Lerp(Color3.fromRGB(170, 180, 190), 0.25) end
	for _, p in tinted.floor do p.Color = floor; p.Size = if spec.id == "rooftop" then v(30, 0.47, 32) * S else v(60, 0.47, 60) * S end
	for _, p in tinted.glass do p.Reflectance = if low then 0 else 0.1; p.Transparency = if low then 0.78 else 0.82 end
end

function World.cheer(power: number) joy = math.max(joy, power) end

-- ---- marks: flat shapes drawn on the floor. They ignore light, so they read the same at noon and at night
local marker = Models.part("Part", "Marks", v(0.02, 0.02, 0.02), Color3.new(), SMOOTH, holder("Marks"))
marker.CFrame, marker.Transparency = CFrame.identity, 1
local FLAT = CFrame.Angles(math.pi / 2, 0, 0)
local function ring(inner: number, outer: number, color: Color3, clear: number): CylinderHandleAdornment
	local a = Instance.new("CylinderHandleAdornment")
	a.Adornee, a.InnerRadius, a.Radius, a.Height, a.Color3, a.Transparency, a.Visible, a.AlwaysOnTop, a.ZIndex = marker, inner * S, outer * S, 0.012 * S, color, clear, false, false, 1
	a.Parent = marker
	return a
end
local LIME, WHITE = Color3.fromRGB(216, 255, 62), Color3.new(1, 1, 1)
World.marks = {
	stand = ring(0.3, 0.37, LIME, 0.05), stand2 = ring(0.97, 1, WHITE, 0.2), aim = ring(0.24, 0.32, Color3.fromRGB(255, 122, 77), 0.05), dot = ring(0, 0.07, Color3.fromRGB(255, 122, 77), 0.05), ghost = ring(0.33, 0.42, WHITE, 0.05),
}
World.zones = {} :: { BoxHandleAdornment }
for i = 1, 2 do
	local a = Instance.new("BoxHandleAdornment")
	a.Adornee, a.Color3, a.Transparency, a.Visible, a.AlwaysOnTop, a.Parent = marker, LIME, 0.8, false, false, marker
	World.zones[i] = a
end
function World.mark(name: string, x: number, z: number, radius: number?, color: Color3?)
	local a = World.marks[name] :: any
	a.CFrame, a.Visible = CFrame.new(x * S, 0.014 * S, z * S) * FLAT, true
	if radius then a.InnerRadius, a.Radius = math.max(0, radius - 0.035) * S, radius * S end
	if color then a.Color3 = color end
end
function World.zone(i: number, x: number, z: number, w: number, d: number)
	local a = World.zones[i]
	a.CFrame, a.Size, a.Visible = CFrame.new(x * S, 0.006 * S, z * S), v(w * S, 0.02, d * S), true
end
function World.clear()
	for _, a in World.marks do a.Visible = false end
	for _, a in World.zones do a.Visible = false end
end
function World.colours(target: Color3, aim: Color3)
	World.marks.aim.Color3, World.marks.dot.Color3 = aim, aim
	for _, a in World.zones do a.Color3 = target end
end

-- ---- ball
local things = holder("Ball")
local ball = Models.part("Part", "Ball", Vector3.one * Config.Ball.radius * 2 * Config.Ball.visualScale, LIME, M.Neon, things) :: Part
ball.Shape = Enum.PartType.Ball
local shade = Models.part("Part", "Shadow", v(0.006, 0.17, 0.17), Color3.fromRGB(3, 7, 12), SMOOTH, things) :: Part
shade.Shape = Enum.PartType.Cylinder
local up, down = Instance.new("Attachment"), Instance.new("Attachment")
up.Position, down.Position, up.Parent, down.Parent = v(0, 0.045 * S, 0), v(0, -0.045 * S, 0), ball, ball
local trail = Instance.new("Trail")
trail.Attachment0, trail.Attachment1, trail.FaceCamera, trail.Lifetime, trail.LightEmission, trail.LightInfluence, trail.MinLength = up, down, true, 0.26, 0.7, 0, 0.04
trail.Transparency, trail.WidthScale = NumberSequence.new(0.45, 1), NumberSequence.new(1, 0)
trail.Parent = ball
local TRAIL: any = { classic = { 244, 255, 176 }, sea = { 89, 211, 255 }, ember = { 255, 138, 61 }, ribbon = { 255, 111, 176 }, stars = { 255, 226, 122 } }
local sparkle, tail = false, LIME
function World.trail(id: string?)
	local c = TRAIL[id or "classic"] or TRAIL.classic
	tail, sparkle = Color3.fromRGB(c[1], c[2], c[3]), id == "stars"
	trail.Color = ColorSequence.new(tail)
end
World.trail("classic")
function World.cut() trail:Clear() end

local AWAY = CFrame.new(0, -500, 0)
local shown = false
function World.ball(at: any?, hidden: boolean)
	if not at or hidden then
		if shown then ball.CFrame, shade.CFrame, trail.Enabled, shown = AWAY, AWAY, false, false end
		return
	end
	ball.CFrame = CFrame.new(Space.toWorld(at))
	if not shown then trail:Clear(); trail.Enabled, shown = true, true end
	local k = 1 + at.y * 0.12
	shade.Size = v(0.006, 0.17 * k, 0.17 * k) * S
	shade.CFrame = CFrame.new(at.x * S, 0.012 * S, at.z * S) * CFrame.Angles(0, 0, math.pi / 2)
	shade.Transparency = 1 - math.clamp(0.66 - at.y * 0.1, 0.2, 0.62)
	if sparkle and math.random() < 0.4 then World.puff(at, tail, 1, 0.3, 0.02) end
end
World.ball(nil, true)
shade.CFrame, ball.CFrame = AWAY, AWAY

-- ---- effects from fixed pools: nothing is created while playing
local rings, bits = {}, {}
for i = 1, 8 do
	local a = ring(0.8, 1, WHITE, 1)
	rings[i] = { a = a, life = 0, span = 1, size = 1, at = CFrame.identity }
end
local BITS = 40
for i = 1, BITS do
	local p = Models.part("Part", "Bit", Vector3.one * 0.02, WHITE, SMOOTH, things)
	p.CFrame = AWAY
	bits[i] = { p = p, life = 0, at = Vector3.zero, vel = Vector3.zero }
end
local nextRing, nextBit = 0, 0
function World.ring(at: any, normal: any, color: Color3, size: number, life: number)
	nextRing = nextRing % #rings + 1
	local r, n = rings[nextRing], v(normal.x, normal.y, normal.z)
	n = if n.Magnitude < 0.01 then Vector3.yAxis else n.Unit
	local p = Space.toWorld(at) + n * 0.02 * S
	r.at = CFrame.lookAt(p, p + n, if math.abs(n.Y) > 0.9 then Vector3.xAxis else Vector3.yAxis)
	r.a.Color3, r.size, r.life, r.span, r.a.Visible = color, size, life, life, true
end
function World.puff(at: any, color: Color3, count: number, speed: number, size: number)
	for _ = 1, if World.low then math.ceil(count / 2) else count do
		nextBit = nextBit % BITS + 1
		local b, a = bits[nextBit], math.random() * 6.3
		b.at, b.life = Space.toWorld(at), 0.5
		b.vel = v(math.cos(a) * math.random(), 0.4 + math.random() * 0.9, math.sin(a) * math.random()) * speed * S
		b.p.Size, b.p.Color = Vector3.one * size * (0.6 + math.random()) * S, color
	end
end

local moving, frames = {}, {}
function World.step(dt: number)
	beat += dt
	table.clear(moving); table.clear(frames)
	for _, r in rings do
		if r.life > 0 then
			r.life -= dt
			local k = math.clamp(1 - r.life / r.span, 0, 1)
			local size = r.size * (0.25 + 0.75 * math.sqrt(k)) * S
			r.a.CFrame, r.a.Radius, r.a.InnerRadius, r.a.Transparency, r.a.Visible = r.at, size, size * 0.8, 0.15 + 0.85 * k, r.life > 0
		end
	end
	for _, b in bits do
		if b.life > 0 then
			b.life -= dt
			b.vel -= v(0, 5 * S * dt, 0)
			b.at += b.vel * dt
			table.insert(moving, b.p)
			table.insert(frames, if b.life > 0 then CFrame.new(b.at.X, math.max(b.at.Y, 0.01 * S), b.at.Z) else AWAY)
		end
	end
	if joy > 0 and #fans > 0 then
		joy = math.max(0, joy - dt * 0.45)
		turn = (turn + 1) % 3 -- a third of the crowd in each frame: they still look alive, for a third of the work
		for i, f in fans do
			if i % 3 ~= turn then continue end
			local y = (if joy > 0.3 then 0.14 else 0) + joy * math.abs(math.sin(beat * 7 + f[5])) * 0.24
			table.insert(moving, f[1]); table.insert(frames, f[3] + v(0, y * S, 0))
			table.insert(moving, f[2]); table.insert(frames, f[4] + v(0, y * S, 0))
		end
	end
	if #moving > 0 then workspace:BulkMoveTo(moving, frames, Enum.BulkMoveMode.FireCFrameChanged) end
end

return World
