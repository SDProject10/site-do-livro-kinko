--!strict
-- Turns the Blender models (packed by tools/models2roblox.mjs) into real MeshParts when a server starts. They land in
-- ReplicatedStorage.Models and Roblox sends them to every player like any other mesh, so nobody has to import files by hand.
-- Needs "Allow Mesh / Image APIs" in the game settings (docs/STUDIO.md). If Roblox says no, the game plays on with simple parts.
local AssetService = game:GetService("AssetService") :: any
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local ServerStorage = game:GetService("ServerStorage")
local S = ((require :: any)(ReplicatedStorage:WaitForChild("Shared"):WaitForChild("Config"))).METERS_TO_STUDS :: number
local Workshop = { how = "waiting", meshes = 0, triangles = 0 }
Workshop.order = { "court", "racket_teardrop", "racket_round", "racket_diamond", "player", "props", "fans", "world_club", "world_sunset", "world_rooftop", "world_arena" }

local value = table.create(256, 0)
for i = 1, 64 do value[string.byte("ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/", i) + 1] = i - 1 end
-- the base64 texts of a pack, one after the other, as one buffer
local function unpackTexts(texts: { string }): buffer
	local size = 0
	for _, t in texts do size += #t // 4 * 3 end
	local out, at = buffer.create(size), 0
	for _, text in texts do
		for i = 1, #text, 4 do
			local a, b, c, d = string.byte(text, i, i + 3)
			local n = value[a + 1] * 262144 + value[b + 1] * 4096 + value[c + 1] * 64 + value[d + 1]
			buffer.writeu8(out, at, n // 65536)
			buffer.writeu8(out, at + 1, n // 256 % 256)
			buffer.writeu8(out, at + 2, n % 256)
			at += 3
		end
		task.wait()
	end
	return out
end

-- one mesh. at: where its bytes start
local function build(data: buffer, at: number, o: any): MeshPart
	local mesh = AssetService:CreateEditableMesh()
	if not mesh then error("no room for another mesh") end
	local n, scale = o.n, o.scale * S
	local start = os.clock()
	local function breathe(i: number) if i % 256 == 0 and os.clock() - start > 0.006 then task.wait(); start = os.clock() end end
	local corner, normal, paint = table.create(n), table.create(n), table.create(n)
	local seen: { [number]: number } = {}
	for i = 0, n - 1 do
		corner[i + 1] = mesh:AddVertex(Vector3.new(buffer.readi16(data, at + i * 6), buffer.readi16(data, at + i * 6 + 2), buffer.readi16(data, at + i * 6 + 4)) * scale)
		local q = at + n * 6 + i * 3
		local v = Vector3.new(buffer.readi8(data, q), buffer.readi8(data, q + 1), buffer.readi8(data, q + 2))
		normal[i + 1] = mesh:AddNormal(if v.Magnitude > 0 then v.Unit else Vector3.yAxis)
		q = at + n * 9 + i * 3
		local r, g, b = buffer.readu8(data, q), buffer.readu8(data, q + 1), buffer.readu8(data, q + 2)
		local key = r * 65536 + g * 256 + b
		if not seen[key] then seen[key] = mesh:AddColor(Color3.fromRGB(r, g, b), 1) end
		paint[i + 1] = seen[key]
		breathe(i)
	end
	local f = at + n * 12
	for i = 0, o.faces - 1 do
		local a, b, c = buffer.readu16(data, f + i * 6) + 1, buffer.readu16(data, f + i * 6 + 2) + 1, buffer.readu16(data, f + i * 6 + 4) + 1
		local face = mesh:AddTriangle(corner[a], corner[b], corner[c])
		mesh:SetFaceNormals(face, { normal[a], normal[b], normal[c] })
		mesh:SetFaceColors(face, { paint[a], paint[b], paint[c] })
		breathe(i)
	end
	-- "baked" content is a normal mesh: it reaches the players and does not count as editable memory
	local content = AssetService:CreateDataModelContentAsync(Content.fromObject(mesh))
	mesh:Destroy()
	local part = AssetService:CreateMeshPartAsync(content, { CollisionFidelity = Enum.CollisionFidelity.Box, RenderFidelity = Enum.RenderFidelity.Precise }) :: MeshPart
	part.Anchored, part.CanCollide, part.CanTouch, part.CanQuery = true, false, false, false
	return part
end

function Workshop.pack(name: string, from: Instance, into: Instance)
	local source = from:FindFirstChild(name)
	if not source then return end
	local info = (require :: any)(source:FindFirstChild("Info"))
	local texts = {}
	for i = 1, info.parts do texts[i] = (require :: any)(source:FindFirstChild("Data" .. i)) end
	local data, at = unpackTexts(texts), 0
	local folder = Instance.new("Folder")
	folder.Name = name
	folder.Parent = into
	for i, o in info.list do
		local part = build(data, at, o)
		at += o.n * 12 + o.faces * 6
		part.Name = (o.bone or o.prop or o.mat or o.material or "Fan") .. i
		for k, x in o do
			if k == "mid" then part:SetAttribute("mid", Vector3.new(x[1], x[2], x[3]) * S)
			elseif k ~= "n" and k ~= "faces" and k ~= "scale" then part:SetAttribute(k, x) end
		end
		part.Parent = folder
		Workshop.meshes += 1
		Workshop.triangles += o.faces
		task.wait() -- the courts keep running while the workshop works
	end
	local place = source:FindFirstChild("Place")
	if place then place:Clone().Parent = folder end
	folder:SetAttribute("Count", #info.list) -- the devices use a pack when all of it has arrived
end

function Workshop.run()
	local from = ServerStorage:FindFirstChild("Workshop")
	if not from then Workshop.how = "no models in ServerStorage.Workshop"; return end
	local into = ReplicatedStorage:FindFirstChild("Models")
	if not into then
		into = Instance.new("Folder")
		into.Name = "Models"
		into.Parent = ReplicatedStorage
	end
	local ok, why = pcall(function() for _, name in Workshop.order do Workshop.pack(name, from, into :: Instance) end end)
	Workshop.how = if ok then "ready" else tostring(why)
	if ok then print(string.format("Padel: %d Blender meshes ready, %d triangles", Workshop.meshes, Workshop.triangles))
	else warn("Padel: the Blender models could not be built, simple shapes are used. Turn on Game Settings > Security > Allow Mesh / Image APIs. Reason: " .. Workshop.how) end
end

return Workshop
