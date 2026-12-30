--!strict
-- The racket as a 3D object. Best first: 1. an imported mesh in ReplicatedStorage.Models (docs/STUDIO.md, step 4), 2. the Blender
-- mesh that the server has built (server/Workshop), or the same rebuilt here from data (needs "Allow Mesh / Image APIs" in the game settings), 3. the same shape from parts.
-- Racket space: origin at the centre of the face, +Y towards the tip, -Z is the hitting side. Metres.
local AssetService = game:GetService("AssetService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Space = require("./Space")
local Racket = Space.lib("Racket")
local S = Space.S
local Models = {}
Models.how = "parts"

function Models.part(class: string, name: string, size: Vector3, color: Color3, material: Enum.Material, parent: Instance?): BasePart
	local p = Instance.new(class :: any) :: BasePart
	p.Name, p.Size, p.Color, p.Material = name, size * S, color, material
	p.Anchored, p.CanCollide, p.CanTouch, p.CanQuery, p.CastShadow = true, false, false, false, false
	p.TopSurface, p.BottomSurface = Enum.SurfaceType.Smooth, Enum.SurfaceType.Smooth
	p.Parent = parent
	return p
end

-- a set of Blender meshes that the server has built (server/Workshop), once all of it has arrived; otherwise nil
function Models.pack(name: string): Folder?
	local all = ReplicatedStorage:FindFirstChild("Models")
	local f = all and all:FindFirstChild(name)
	local n = f and f:GetAttribute("Count") :: number?
	return if n and #(f :: Instance):GetChildren() >= n then f :: Folder else nil
end

local function color(id: string): Color3 return Space.color(Racket.colours[id] or Racket.colours.ink) end

local meshes: { [string]: any } = {}
local denied = false
local LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"
local function bytes(text: string): buffer -- base64
	local value = {}
	for i = 1, 64 do value[string.byte(LETTERS, i)] = i - 1 end
	local out, n, at = buffer.create(#text // 4 * 3), 0, 0
	for i = 1, #text, 4 do
		local a, b, c, d = string.byte(text, i, i + 3)
		n = value[a] * 262144 + value[b] * 4096 + (value[c] or 0) * 64 + (value[d] or 0)
		buffer.writeu8(out, at, n // 65536)
		buffer.writeu8(out, at + 1, n // 256 % 256)
		buffer.writeu8(out, at + 2, n % 256)
		at += 3
	end
	return out
end

-- makes { [material] = MeshPart } for a shape. This waits for Roblox, so it runs once at the start and never while drawing
local function build(shape: string)
	if denied or meshes[shape] then return end
	local out: any = {}
	local ok = pcall(function()
		local module = script.Parent:FindFirstChild("Racket" .. string.upper(string.sub(shape, 1, 1)) .. string.sub(shape, 2))
		local data = (require :: any)(module)
		for _, m in data do
			local mesh = AssetService:CreateEditableMesh()
			local pos, ind, id = bytes(m.pos), bytes(m.index), {}
			local lo: Vector3, hi: Vector3 = Vector3.one * 1e9, Vector3.one * -1e9
			for i = 0, m.points - 1 do
				local v: Vector3 = Vector3.new(buffer.readi16(pos, i * 6), buffer.readi16(pos, i * 6 + 2), buffer.readi16(pos, i * 6 + 4)) * (m.scale * S)
				lo, hi = lo:Min(v), hi:Max(v)
				id[i] = mesh:AddVertex(v)
			end
			for t = 0, m.faces - 1 do mesh:AddTriangle(id[buffer.readu16(ind, t * 6)], id[buffer.readu16(ind, t * 6 + 2)], id[buffer.readu16(ind, t * 6 + 4)]) end
			local part = AssetService:CreateMeshPartAsync(Content.fromObject(mesh), { CollisionFidelity = Enum.CollisionFidelity.Box })
			-- a MeshPart is centred on its own box: remember where the racket's origin is
			out[m.material] = { part = part, at = (lo + hi) / 2 }
		end
	end)
	if not ok then denied = true; return end
	meshes[shape] = out
	Models.how = "built"
end
function Models.prepare(ready: () -> ())
	task.wait(6) -- the server's own meshes are better and cost this device nothing: give them a moment
	if Models.pack("racket_diamond") then ready(); return end
	for _, shape in { "teardrop", "round", "diamond" } do build(shape) end
	if not denied then ready() end
end

-- pattern and sticker, drawn as simple shapes on both sides of the face
local function print2D(b: any, parent: Instance, w: number, h: number): BasePart
	local plate = Models.part("Part", "Print", Vector3.new(w, h, 0.0394), Color3.new(1, 1, 1), Enum.Material.SmoothPlastic, parent)
	plate.Transparency = 1
	local two = color(b.second)
	for _, side in { Enum.NormalId.Front, Enum.NormalId.Back } do
		local g = Instance.new("SurfaceGui")
		g.Face, g.SizingMode, g.PixelsPerStud, g.LightInfluence, g.Adornee, g.Parent = side, Enum.SurfaceGuiSizingMode.PixelsPerStud, 220, 1, plate, plate
		local round = Instance.new("CanvasGroup") -- cuts everything to the shape of the face
		round.Size, round.BackgroundTransparency, round.Parent = UDim2.fromScale(1, 1), 1, g
		local corner = Instance.new("UICorner")
		corner.CornerRadius, corner.Parent = UDim.new(0.5, 0), round
		local function bar(x: number, y: number, sx: number, sy: number, turn: number, c: Color3): Frame
			local f = Instance.new("Frame")
			f.AnchorPoint, f.Position, f.Size, f.Rotation, f.BackgroundColor3, f.BorderSizePixel, f.Parent = Vector2.new(0.5, 0.5), UDim2.fromScale(x, y), UDim2.fromScale(sx, sy), turn, c, 0, round
			return f
		end
		local function ring(x: number, y: number, d: number, thick: number, c: Color3)
			local f = bar(x, y, d, d * w / h, 0, c)
			f.BackgroundTransparency = 1
			local r, u = Instance.new("UICorner"), Instance.new("UIStroke")
			r.CornerRadius, r.Parent = UDim.new(0.5, 0), f
			u.Thickness, u.Color, u.Parent = thick, c, f
		end
		if b.pattern == "stripe" then bar(0.55, 0.6, 1.8, 0.12, -35, two); bar(0.62, 0.73, 1.8, 0.03, -35, two)
		elseif b.pattern == "split" then bar(1.02, 0.5, 1, 1.6, 10, two)
		elseif b.pattern == "rings" then for _, d in { 0.27, 0.49, 0.7, 0.92 } do ring(0.5, 0.55, d, 6, two) end
		elseif b.pattern == "wave" then for k = 0, 3 do for i = 0, 7 do bar(i / 7, 0.58 + k * 0.1 + (if i % 2 == 0 then 0.018 else -0.018), 0.17, 0.035, if i % 2 == 0 then -14 else 14, two) end end
		elseif b.pattern == "glassLines" then for k = 0, 4 do bar(0.2 + k * 0.17, 0.75, 0.018, 0.6, 24, two); bar(0.24 + k * 0.17, 0.25, 0.018, 0.6, -14, two) end end
		local gold, white = Color3.fromRGB(255, 210, 62), Color3.new(1, 1, 1)
		local st, y = b.sticker, 0.3
		if st == "ball" then ring(0.5, y, 0.1, 9, Color3.fromRGB(216, 255, 62)); ring(0.5, y, 0.17, 2, white)
		elseif st == "bolt" then bar(0.53, y - 0.05, 0.05, 0.13, 25, gold); bar(0.5, y, 0.12, 0.03, 0, gold); bar(0.47, y + 0.05, 0.05, 0.13, 25, gold)
		elseif st == "star" then for i = 0, 4 do bar(0.5, y, 0.035, 0.2, i * 36, gold) end
		elseif st == "crown" then bar(0.5, y + 0.05, 0.2, 0.05, 0, gold); for i = -1, 1 do bar(0.5 + i * 0.08, y - 0.02, 0.05, 0.1, 45, gold) end
		elseif st == "crab" then
			local red = Color3.fromRGB(255, 106, 77)
			ring(0.5, y, 0.1, 10, red)
			for _, s in { -1, 1 } do bar(0.5 + s * 0.12, y - 0.05, 0.05, 0.05, 45, red); for k = 0, 2 do bar(0.5 + s * 0.1, y + 0.02 + k * 0.03, 0.08, 0.012, s * 20, red) end end
		end
	end
	return plate
end

local MESH: any = { round = { 0.6123, -0.1562 }, teardrop = { 0.6267, -0.156 }, diamond = { 0.639, -0.1559 } } -- the Blender models: length, and height of their middle
local SHAPES: any = { round = { 0.26, 0.258, 0 }, teardrop = { 0.256, 0.272, 0.006 }, diamond = { 0.262, 0.262, 0.016 } } -- width, height, height of the widest point
local FINISH: any = { matt = { Enum.Material.SmoothPlastic, 0 }, gloss = { Enum.Material.SmoothPlastic, 0.12 }, metal = { Enum.Material.Metal, 0.18 } }

-- returns { { part, offset } }: the caller moves them all with the hand
function Models.racket(b: any, parent: Instance): { { any } }
	local out: { { any } } = {}
	local finish = FINISH[b.finish] or FINISH.matt
	local main = color(b.colour)
	local tint: any = { face = main, core = Color3.fromRGB(239, 238, 232), frame = main:Lerp(Color3.new(), 0.2), guard = if b.guard == "same" then main else color(b.guard), grip = color(b.overgrip), cord = color(b.cord) }
	local shape = SHAPES[b.shape] or SHAPES.teardrop
	local thick = if b.weight == "heavy" then 1.1 elseif b.weight == "light" then 0.92 else 1
	local function add(p: BasePart, at: CFrame, shine: boolean)
		if shine then p.Material, p.Reflectance = finish[1], finish[2] end
		table.insert(out, { p, at })
	end
	local folder = ReplicatedStorage:FindFirstChild("Models")
	local own = folder and folder:FindFirstChild("racket_" .. b.shape)
	if own and own:IsA("Model") then
		Models.how = "imported"
		local copy, fit = own:Clone(), MESH[b.shape] or MESH.teardrop
		local _, box = copy:GetBoundingBox()
		copy:ScaleTo(copy:GetScale() * fit[1] * S / math.max(box.X, box.Y, box.Z)) -- whatever unit it was imported in
		local middle = copy:GetBoundingBox()
		local pivot = CFrame.new(middle.Position) * CFrame.new(0, -fit[2] * S, 0)
		for _, p in copy:GetDescendants() do
			if p:IsA("BasePart") then
				p.Anchored, p.CanCollide, p.CanQuery, p.CanTouch, p.CastShadow = true, false, false, false, false
				for material, c in tint do if string.find(string.lower(p.Name), material) then p.Color = c end end
				local at = pivot:ToObjectSpace(p.CFrame)
				p.Parent = parent
				add(p, at, false)
			end
		end
		copy:Destroy()
	else
		local set = meshes[b.shape]
		local pack = Models.pack("racket_" .. b.shape)
		if pack then
			set = {}
			for _, p in pack:GetChildren() do set[p:GetAttribute("material")] = { part = p, at = p:GetAttribute("mid") } end
			Models.how = "blender"
		end
		if set then
			for material, m in set do
				local p = m.part:Clone() :: BasePart
				p.Color, p.Material = tint[material], if material == "grip" or material == "cord" then Enum.Material.Fabric else Enum.Material.SmoothPlastic
				p.Anchored, p.CanCollide, p.CanTouch, p.CanQuery, p.CastShadow, p.Parent = true, false, false, false, false, parent
				p.Size = p.Size * Vector3.new(1, 1, thick)
				add(p, CFrame.new(m.at), material == "face" or material == "frame" or material == "guard")
			end
		else
			local w, h, widest = shape[1], shape[2], shape[3]
			local flat = CFrame.Angles(0, math.pi / 2, 0)
			local function disc(name: string, d: number, t: number, c: Color3, y: number)
				local p = Models.part("Part", name, Vector3.new(t * thick, d, d), c, Enum.Material.SmoothPlastic, parent) :: Part
				p.Shape = Enum.PartType.Cylinder
				add(p, CFrame.new(0, y * S, 0) * flat, true)
			end
			disc("Frame", w, 0.036, tint.frame, widest); disc("Face", w - 0.02, 0.0384, tint.face, widest); disc("Core", w - 0.008, 0.026, tint.core, widest)
			if b.shape ~= "round" then disc("FrameTop", w * 0.8, 0.0358, tint.frame, widest + h * 0.13); disc("FaceTop", w * 0.8 - 0.018, 0.0382, tint.face, widest + h * 0.13) end
			local guard = Models.part("Part", "Guard", Vector3.new(w * 0.5, 0.014, 0.039 * thick), tint.guard, Enum.Material.SmoothPlastic, parent)
			add(guard, CFrame.new(0, (widest + w * 0.5 - 0.005 + (if b.shape ~= "round" then h * 0.03 else 0)) * S, 0), true)
			for _, s in { -1, 1 } do
				add(Models.part("Part", "Throat", Vector3.new(0.022, 0.115, 0.032 * thick), tint.frame, Enum.Material.SmoothPlastic, parent), CFrame.new(s * 0.04 * S, -0.155 * S, 0) * CFrame.Angles(0, 0, s * -0.5), true)
			end
			local grip = Models.part("Part", "Grip", Vector3.new(0.135, 0.034, 0.03), tint.grip, Enum.Material.Fabric, parent) :: Part
			grip.Shape = Enum.PartType.Cylinder
			add(grip, CFrame.new(0, -0.262 * S, 0) * CFrame.Angles(0, 0, math.pi / 2), false)
			local cap = Models.part("Part", "Cord", Vector3.new(0.014, 0.04, 0.038), tint.cord, Enum.Material.SmoothPlastic, parent) :: Part
			cap.Shape = Enum.PartType.Cylinder
			add(cap, CFrame.new(0, -0.335 * S, 0) * CFrame.Angles(0, 0, math.pi / 2), false)
		end
	end
	if b.pattern ~= "plain" or b.sticker ~= "none" then add(print2D(b, parent, shape[1] - 0.03, shape[2] - 0.03), CFrame.new(0, shape[3] * S, 0), false) end
	return out
end

return Models
