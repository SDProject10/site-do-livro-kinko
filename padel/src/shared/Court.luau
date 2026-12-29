--!strict
-- The court as data, in metres. The physics and the 3D model are both made from this list, so they can never disagree.
-- x: left/right, y: up, z: along the court. The net is at z = 0. The practice player stands on the +z side.
local Config = require("./Config")
local C = Config.Court

export type Panel = { name: string, surface: string, min: vector, max: vector }

local Court = {}

function Court.netHeight(x: number): number
	return C.netCentre + (C.netEnd - C.netCentre) * math.min(1, math.abs(x) / C.halfWidth)
end

function Court.inside(x: number, z: number): boolean
	return math.abs(x) <= C.halfWidth and math.abs(z) <= C.halfLength
end

local function build(): { Panel }
	local list: { Panel } = {}
	local W, L, T = C.halfWidth, C.halfLength, C.wallThickness
	local function back(name: string, surface: string, e: number, y0: number, y1: number)
		local z0, z1 = e * L, e * (L + T)
		table.insert(list, { name = name, surface = surface, min = vector.create(-W - T, y0, math.min(z0, z1)), max = vector.create(W + T, y1, math.max(z0, z1)) })
	end
	local function side(name: string, surface: string, s: number, e: number, from: number, to: number, y0: number, y1: number)
		local x0, x1, z0, z1 = s * W, s * (W + T), e * from, e * to
		table.insert(list, { name = name, surface = surface, min = vector.create(math.min(x0, x1), y0, math.min(z0, z1)), max = vector.create(math.max(x0, x1), y1, math.max(z0, z1)) })
	end
	local g0, g1 = C.gateFrom, C.gateFrom + C.gateWidth
	for _, e in { -1, 1 } do
		back("BackGlass", "glass", e, 0, C.glassHeight)
		back("BackMesh", "mesh", e, C.glassHeight, C.backHeight)
		for _, s in { -1, 1 } do
			local z = L
			for _, step in C.sideSteps do
				side("SideGlass", "glass", s, e, z - step.length, z, 0, step.glass)
				side("SideMeshHigh", "mesh", s, e, z - step.length, z, step.glass, step.top)
				z -= step.length
			end
			side("SideMesh", "mesh", s, e, g1, z, 0, C.sideMeshHeight)
			side("GateTop", "mesh", s, e, g0, g1, C.gateHeight, C.sideMeshHeight)
			side("NetPost", "mesh", s, e, 0, g0, 0, C.sideMeshHeight)
		end
	end
	return list
end

Court.panels = build()

-- White lines: x0, z0, x1, z1. Widths follow the rulebook (5 cm).
Court.lines = (function(): { { number } }
	local h, out = C.lineWidth / 2, {}
	for _, e in { -1, 1 } do
		table.insert(out, { -C.halfWidth, e * C.serviceLine - h, C.halfWidth, e * C.serviceLine + h })
		local a, b = 0, e * (C.serviceLine + C.centreLineExtra)
		table.insert(out, { -h, math.min(a, b), h, math.max(a, b) })
	end
	return out
end)()

return Court
