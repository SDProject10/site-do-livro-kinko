--!strict
-- Milestone 1: builds the grey-box court when the game starts. The Blender models of Milestone 4 replace this file's parts,
-- not the measurements: those stay in Shared/Config and Shared/Court.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Workspace = game:GetService("Workspace")
local Shared = ReplicatedStorage:WaitForChild("Shared")
local Config = require(Shared:WaitForChild("Config") :: ModuleScript) :: any
local Court = require(Shared:WaitForChild("Court") :: ModuleScript) :: any
local S: number, C = Config.METERS_TO_STUDS, Config.Court

local model = Instance.new("Model")
model.Name = "Court"

local function part(name: string, lo: Vector3, hi: Vector3, color: Color3, props: { [string]: any }?): Part
	local p = Instance.new("Part")
	p.Name = name
	p.Anchored = true
	p.TopSurface, p.BottomSurface = Enum.SurfaceType.Smooth, Enum.SurfaceType.Smooth
	p.Size = (hi - lo) * S
	p.CFrame = CFrame.new((lo + hi) * 0.5 * S)
	p.Color = color
	p.Material = Enum.Material.SmoothPlastic
	for k, v in props or {} do (p :: any)[k] = v end
	p.Parent = model
	return p
end
local v = Vector3.new
local W, L: number = C.halfWidth, C.halfLength
local STEEL, WIRE = Color3.fromRGB(58, 64, 72), Color3.fromRGB(96, 104, 114)
local SOFT = { CanCollide = false, CanTouch = false, CanQuery = false, CastShadow = false }

part("Floor", v(-W - C.outArea, -0.5, -L - C.outArea), v(W + C.outArea, -0.01, L + C.outArea), Color3.fromRGB(150, 155, 160))
part("Turf", v(-W, -0.2, -L), v(W, 0, L), Color3.fromRGB(44, 104, 168))
for i, r in Court.lines do part("Line" .. i, v(r[1], -0.01, r[2]), v(r[3], 0.004, r[4]), Color3.new(1, 1, 1), SOFT) end

for _, p in Court.panels do
	local lo, hi = v(p.min.x, p.min.y, p.min.z), v(p.max.x, p.max.y, p.max.z)
	local across = hi.X - lo.X > 1 -- a back wall; otherwise a side wall
	if p.surface == "glass" then
		part(p.name, lo, hi, Color3.fromRGB(176, 216, 232), { Transparency = 0.74, Reflectance = 0.12, Material = Enum.Material.Glass, CastShadow = false })
	else
		part(p.name, lo, hi, WIRE, { Transparency = 0.86, CastShadow = false })
	end
	-- a dark frame around every panel keeps glass easy to see on any graphics setting
	local f = 0.03
	local out = if across then v(0, 0, if lo.Z > 0 then f else -f) else v(if lo.X > 0 then f else -f, 0, 0)
	local a, b = lo + out, hi + out
	part("Rail", v(a.X, b.Y - f, a.Z), v(b.X, b.Y + f, b.Z), STEEL, SOFT)
	if across then
		for x = -W, W, 2 do part("Post", v(x - f, lo.Y, a.Z), v(x + f, hi.Y, b.Z), STEEL, SOFT) end
	else
		part("Post", v(a.X, lo.Y, lo.Z - f), v(b.X, hi.Y, lo.Z + f), STEEL, SOFT)
		part("Post", v(a.X, lo.Y, hi.Z - f), v(b.X, hi.Y, hi.Z + f), STEEL, SOFT)
	end
	if p.surface == "mesh" then
		local w = 0.006
		for y = math.ceil(lo.Y / 0.5) * 0.5 + 0.25, hi.Y, 0.5 do part("Wire", v(lo.X, y - w, lo.Z), v(hi.X, y + w, hi.Z), WIRE, SOFT) end
		if across then
			for x = -W + 0.5, W - 0.5, 0.5 do part("Wire", v(x - w, lo.Y, lo.Z), v(x + w, hi.Y, hi.Z), WIRE, SOFT) end
		else
			for z = lo.Z + 0.5, hi.Z - 0.1, 0.5 do part("Wire", v(lo.X, lo.Y, z - w), v(hi.X, hi.Y, z + w), WIRE, SOFT) end
		end
	end
end

-- the net sags from the posts to the centre, so each half is one slightly tilted panel
for _, s in { -1, 1 } do
	local run, drop = W, C.netEnd - C.netCentre
	local tilt = math.atan2(drop, run) * s
	local mid = (C.netEnd + C.netCentre) / 2
	local function half(name: string, height: number, y: number, thick: number, color: Color3, transparency: number)
		local p = part(name, v(-run / 2, -height / 2, -thick / 2), v(run / 2, height / 2, thick / 2), color, SOFT)
		p.Transparency = transparency
		p.CFrame = CFrame.new(s * run / 2 * S, y * S, 0) * CFrame.Angles(0, 0, tilt)
	end
	half("Net", mid - 0.05, (mid - 0.05) / 2, 0.012, Color3.fromRGB(24, 28, 34), 0.4)
	half("NetTape", 0.05, mid - 0.025, 0.02, Color3.new(1, 1, 1), 0)
end
part("NetBlocker", v(-W, 0, -0.05), v(W, 3, 0.05), STEEL, { Transparency = 1, CastShadow = false, CanQuery = false }) -- players cannot climb over
model.Parent = Workspace

local spawnPad = Instance.new("SpawnLocation")
spawnPad.Name = "Spawn"
spawnPad.Anchored, spawnPad.CanCollide, spawnPad.Transparency, spawnPad.Neutral, spawnPad.Duration = true, false, 1, true, 0
spawnPad.Size = Vector3.new(4, 0.2, 4)
spawnPad.CFrame = CFrame.new(0.6 * S, 0.1, 7.2 * S)
spawnPad.Parent = Workspace
