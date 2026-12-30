--!strict
-- A player on court: a Roblox avatar (or a simple built-in body) whose joints are moved by code. The racket goes where the shared
-- move list says and both arms follow it. No uploaded animations are needed, and the same maths runs in the browser version.
-- Inside this file lengths are studs; the move list speaks metres.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Space = require("./Space")
local Models = require("./Models")
local Moves = Space.lib("Moves")
local S = Space.S
local v = Vector3.new
local EYE = 1.62

local Person: any = {}
Person.__index = Person
Person.EYE = EYE

local folder = Instance.new("Folder")
folder.Name = "OnCourt"
folder.Parent = workspace

local SKIN = { 0xf1c7a5, 0xdba27c, 0xb97d58, 0x8a5638, 0x6b4028, 0xeab992 }
local HAIR = { 0x2a1a12, 0x5c3a22, 0xc29a55, 0x15110f, 0x8a3f24, 0x3a2a20 }
local LOOKS = { { 2, 1, 1 }, { 1, 5, 2 }, { 5, 4, 3 }, { 3, 4, 1 }, { 6, 3, 2 }, { 4, 1, 3 }, { 1, 2, 3 }, { 3, 6, 2 } } -- skin, hair, style
local TEAM = { { shirt = 0x1c8cc7, shorts = 0x14263f, trim = 0xf6f7f8 }, { shirt = 0xe4572e, shorts = 0x3a1f2b, trim = 0xfff1dc } }

-- A body with the measurements of a normal avatar, for bots and for the moment before an avatar has loaded
local function standard(look: { number }, team: number): Model
	local m = Instance.new("Model")
	local skin, hair, t = Color3.fromHex(string.format("%06x", SKIN[look[1]])), Color3.fromHex(string.format("%06x", HAIR[look[2]])), TEAM[team]
	local shirt, shorts, trim = Color3.fromHex(string.format("%06x", t.shirt)), Color3.fromHex(string.format("%06x", t.shorts)), Color3.fromHex(string.format("%06x", t.trim))
	local function part(name: string, size: Vector3, c: Color3, points: { [string]: Vector3 }, class: string?): Part
		local p = Instance.new("Part")
		p.Name, p.Size, p.Color, p.Material = name, size, c, Enum.Material.SmoothPlastic
		p.TopSurface, p.BottomSurface = Enum.SurfaceType.Smooth, Enum.SurfaceType.Smooth
		if class then
			local mesh = Instance.new("SpecialMesh") -- rounds the block: head and limbs
			mesh.MeshType, mesh.Parent = (Enum.MeshType :: any)[class], p
		end
		for k, at in points do
			local a = Instance.new("Attachment")
			a.Name, a.Position, a.Parent = k .. "RigAttachment", at, p
		end
		p.Parent = m
		return p
	end
	part("LowerTorso", v(1.7, 0.75, 0.9), shorts, { Waist = v(0, 0.3, 0), RightHip = v(0.42, -0.2, 0), LeftHip = v(-0.42, -0.2, 0) })
	part("UpperTorso", v(1.8, 1.55, 0.95), shirt, { Waist = v(0, -0.75, 0), Neck = v(0, 0.78, 0), RightShoulder = v(0.98, 0.52, 0), LeftShoulder = v(-0.98, 0.52, 0) })
	part("Head", v(1.15, 1.2, 1.15), skin, { Neck = v(0, -0.6, 0) }, "Head")
	for _, s in { "Right", "Left" } do
		part(s .. "UpperArm", v(0.62, 1.15, 0.62), shirt, { [s .. "Shoulder"] = v(0, 0.42, 0), [s .. "Elbow"] = v(0, -0.48, 0) }, "Head")
		part(s .. "LowerArm", v(0.52, 1.05, 0.52), skin, { [s .. "Elbow"] = v(0, 0.42, 0), [s .. "Wrist"] = v(0, -0.42, 0) }, "Head")
		part(s .. "Hand", v(0.46, 0.42, 0.46), skin, { [s .. "Wrist"] = v(0, 0.12, 0), [s .. "Grip"] = v(0, -0.1, 0) }, "Head")
		part(s .. "UpperLeg", v(0.78, 1.4, 0.8), shorts, { [s .. "Hip"] = v(0, 0.55, 0), [s .. "Knee"] = v(0, -0.6, 0) }, "Head")
		part(s .. "LowerLeg", v(0.6, 1.4, 0.62), skin, { [s .. "Knee"] = v(0, 0.6, 0), [s .. "Ankle"] = v(0, -0.6, 0) }, "Head")
		part(s .. "Foot", v(0.6, 0.38, 1.05), Color3.fromRGB(243, 244, 245), { [s .. "Ankle"] = v(0, 0.16, 0.18) })
	end
	local function extra(name: string, size: Vector3, c: Color3, on: string, at: CFrame, class: string?)
		local p = part(name, size, c, {}, class)
		p:SetAttribute("On", on)
		p:SetAttribute("At", at)
	end
	extra("Trim", v(1.84, 0.14, 0.99), trim, "UpperTorso", CFrame.new(0, 0.1, 0))
	for _, x in { -0.22, 0.22 } do extra("Eye", v(0.13, 0.2, 0.08), Color3.fromRGB(18, 15, 15), "Head", CFrame.new(x, 0.06, -0.55)) end
	extra("Smile", v(0.32, 0.05, 0.06), skin:Lerp(Color3.new(), 0.45), "Head", CFrame.new(0, -0.26, -0.55))
	extra("Hair", v(1.24, 0.62, 1.24), hair, "Head", CFrame.new(0, 0.42, 0.08), "Head")
	if look[3] == 2 then extra("HairBack", v(0.5, 1, 0.42), hair, "Head", CFrame.new(0, -0.1, 0.72) * CFrame.Angles(-0.25, 0, 0), "Head")
	elseif look[3] == 3 then extra("Band", v(1.26, 0.2, 1.26), trim, "Head", CFrame.new(0, 0.2, 0.02), "Head") end
	return m
end

-- the sculpted player from Blender (models/people.py), when the server has built it: invisible joints that carry stiff pieces
local FACES: { { any } } = { { 2, 1, 1, false }, { 1, 5, 2, false }, { 5, 4, 3, false }, { 3, 4, 4, false }, { 6, 3, 2, true }, { 4, 1, 1, true }, { 1, 2, 3, false }, { 3, 6, 2, false } } -- skin, hair, style, cap
local ACCENT, SOLE = { 0x1c8cc7, 0xe4572e }, { 0xd8ff3e, 0xf2b544 }
local JOINTS: { { any } } = {
	{ "LowerTorso", { Waist = v(0, 0.035, 0), RightHip = v(0.085, -0.05, 0), LeftHip = v(-0.085, -0.05, 0) } },
	{ "UpperTorso", { Waist = v(0, 0, 0), Neck = v(0, 0.565, -0.005), RightShoulder = v(0.205, 0.425, 0), LeftShoulder = v(-0.205, 0.425, 0) } },
	{ "Head", { Neck = v(0, 0, 0) } },
}
for _, s in { "Right", "Left" } do
	table.insert(JOINTS, { s .. "UpperArm", { [s .. "Shoulder"] = v(0, 0, 0), [s .. "Elbow"] = v(0, -0.28, 0) } })
	table.insert(JOINTS, { s .. "LowerArm", { [s .. "Elbow"] = v(0, 0, 0), [s .. "Wrist"] = v(0, -0.25, 0) } })
	table.insert(JOINTS, { s .. "Hand", { [s .. "Wrist"] = v(0, 0, 0), [s .. "Grip"] = v(0, -0.07, 0) } })
	table.insert(JOINTS, { s .. "UpperLeg", { [s .. "Hip"] = v(0, 0, 0), [s .. "Knee"] = v(0, -0.42, 0) } })
	table.insert(JOINTS, { s .. "LowerLeg", { [s .. "Knee"] = v(0, 0, 0), [s .. "Ankle"] = v(0, -0.42, 0) } })
	table.insert(JOINTS, { s .. "Foot", { [s .. "Ankle"] = v(0, 0, 0) } })
end
local NUMBER = { "7", "11", "23", "4" }
local function sculpted(pack: Folder, face: number, team: number, hand: number, id: number): Model
	local m = Instance.new("Model")
	local look, t = FACES[face], TEAM[team]
	local function hex(n: number): Color3 return Color3.fromHex(string.format("%06x", n)) end
	local skin = hex(SKIN[look[1]])
	local colour: any = {
		skin = skin, shirt = hex(t.shirt), trim = hex(t.trim), shorts = hex(t.shorts), sock = Color3.fromRGB(246, 247, 248), shoe = Color3.fromRGB(238, 240, 242), sole = hex(SOLE[team]), hair = hex(HAIR[look[2]]),
		eyes = Color3.new(1, 1, 1), lip = skin:Lerp(Color3.fromRGB(160, 58, 52), 0.42), accent = hex(ACCENT[team]),
	}
	local cloth = { shirt = true, shorts = true, sock = true, trim = true }
	for _, j in JOINTS do
		local p = Instance.new("Part")
		p.Name, p.Size, p.Transparency = j[1], v(0.05, 0.05, 0.05), 1
		for k, at in j[2] do
			local a = Instance.new("Attachment")
			a.Name, a.Position, a.Parent = k .. "RigAttachment", at * S, p
		end
		p.Parent = m
	end
	local hair = if look[4] and look[3] ~= 2 then "Hair4" else "Hair" .. look[3]
	for _, x in pack:GetChildren() do
		if x:IsA("MeshPart") then
			local on, extra, mirror = x:GetAttribute("bone") :: string, x:GetAttribute("extra") :: string, x:GetAttribute("mirror") :: boolean
			local isHand = string.find(on, "Hand") ~= nil
			local wanted = extra == "" or extra == hair or (extra == "Cap" and look[4])
			if isHand then wanted = mirror == (hand < 0) end
			if mirror then on = if on == "RightHand" then "LeftHand" else "RightHand" end
			if wanted then
				local p = x:Clone()
				p.Name, p.Color, p.Material = "Piece", colour[x:GetAttribute("kind")] or Color3.new(1, 1, 1), if cloth[x:GetAttribute("kind")] then Enum.Material.Fabric else Enum.Material.SmoothPlastic
				p:SetAttribute("On", on)
				p:SetAttribute("At", CFrame.new(x:GetAttribute("mid") :: Vector3))
				p.Parent = m
			end
		end
	end
	local plate = Instance.new("Part")
	plate.Name, plate.Size, plate.Transparency = "Number", v(0.19, 0.235, 0.004) * S, 1
	plate:SetAttribute("On", "UpperTorso")
	plate:SetAttribute("At", CFrame.new(v(0, 0.235, 0.13) * S))
	local g, text = Instance.new("SurfaceGui"), Instance.new("TextLabel")
	g.Face, g.SizingMode, g.PixelsPerStud, g.LightInfluence, g.Parent = Enum.NormalId.Back, Enum.SurfaceGuiSizingMode.PixelsPerStud, 90, 1, plate
	text.Size, text.BackgroundTransparency, text.Font, text.TextScaled, text.TextColor3, text.Text, text.Parent = UDim2.fromScale(1, 1), 1, Enum.Font.GothamBlack, true, hex(t.trim), NUMBER[id] or "7", g
	plate.Parent = m
	m:SetAttribute("Sole", 0.076 * S)
	return m
end

local function point(m: Model, part: string, name: string): Vector3
	local p = m:FindFirstChild(part)
	local a = p and (p:FindFirstChild(name .. "RigAttachment") or p:FindFirstChild(name .. "Attachment"))
	return if a then (a :: Attachment).Position else Vector3.zero
end

-- s: the seat. own: this is you, seen through your own eyes
function Person.new(s: any, own: boolean): any
	local avatars = ReplicatedStorage:FindFirstChild("Avatars")
	local pack = Models.pack("player")
	local source = s.user and avatars and avatars:FindFirstChild(tostring(s.user))
	local body = if source then source:Clone() :: Model elseif pack then sculpted(pack, ((s.look and s.look.face or s.id * 3) - 1) % #LOOKS + 1, s.pair, s.hand, s.id) else standard(LOOKS[((s.look and s.look.face or s.id * 3) - 1) % #LOOKS + 1], s.pair)
	body.Name = s.name or "Player"
	-- one size for everybody on court, so nobody has a longer reach than they can see
	local legs = (point(body, "RightUpperLeg", "RightHip") - point(body, "RightUpperLeg", "RightKnee")).Magnitude + (point(body, "RightLowerLeg", "RightKnee") - point(body, "RightLowerLeg", "RightAnkle")).Magnitude
	local foot = body:FindFirstChild("RightFoot") :: BasePart
	local trunk = (point(body, "LowerTorso", "Waist") - point(body, "LowerTorso", "RightHip")).Y + (point(body, "UpperTorso", "Neck") - point(body, "UpperTorso", "Waist")).Y
	local tall = legs + (if foot then point(body, "RightFoot", "RightAnkle").Y + foot.Size.Y / 2 else 0.3) + trunk - point(body, "Head", "Neck").Y
	local sole = body:GetAttribute("Sole") :: number?
	if tall > 1 and not sole then body:ScaleTo(math.clamp(EYE * S / tall, 0.5, 2)) end
	local self: any = setmetatable({
		seat = s, own = own, body = body, clock = 0, phase = 0, pace = 0, time = 9, length = 1, plan = nil, twist = 0, crouch = 0.2, lean = 0, jump = 0, yaw = 0, look = 0, turn = 0, fresh = true, stepped = 0,
		at = Vector3.zero, spin = CFrame.identity, off = v(-0.6, 3, -1.2), last = nil, parts = {}, extras = {}, racket = {}, list = {}, frames = {}, face = 0, hidden = {}, sleeves = {}, fist = sole ~= nil,
	}, Person)
	for _, p in body:GetDescendants() do
		if p:IsA("BasePart") then
			p.CanCollide, p.CanTouch, p.CanQuery, p.CastShadow = false, false, false, not own
			local on = p:GetAttribute("On")
			local inAccessory = p:FindFirstAncestorOfClass("Accessory") ~= nil
			if not inAccessory then p.Anchored = true end
			if on then
				local at = p:GetAttribute("At") :: CFrame
				table.insert(self.extras, { p, on, at - at.Position + at.Position * body:GetScale() })
				if string.find(on :: string, "UpperArm") then self.sleeves[on] = self.sleeves[on] or {}; table.insert(self.sleeves[on], p) end
			elseif not inAccessory then self.parts[p.Name] = p end
			local name = (on or p.Name) :: string
			local keeps = name:find("LowerArm") or name:find("Hand")
			if own and (inAccessory or not keeps) then table.insert(self.hidden, { p, p.Transparency }); p.Transparency = 1 end
			local g = p:FindFirstChildOfClass("SurfaceGui")
			if g and own then self.plate = g; g.Enabled = false end
		elseif p:IsA("Decal") and own then table.insert(self.hidden, { p, p.Transparency }); p.Transparency = 1 end
	end
	for _, name in { "RightShoulder", "RightElbow", "RightWrist", "RightHip", "RightKnee", "RightAnkle", "LeftShoulder", "LeftElbow", "LeftWrist", "LeftHip", "LeftKnee", "LeftAnkle", "Waist", "Neck" } do self[name] = {} end
	local function at(part: string, name: string) self[name][part] = point(body, part, name) end
	at("LowerTorso", "Waist"); at("LowerTorso", "RightHip"); at("LowerTorso", "LeftHip"); at("UpperTorso", "Waist"); at("UpperTorso", "Neck"); at("Head", "Neck")
	for _, d in { "Right", "Left" } do
		at("UpperTorso", d .. "Shoulder")
		at(d .. "UpperArm", d .. "Shoulder"); at(d .. "UpperArm", d .. "Elbow"); at(d .. "LowerArm", d .. "Elbow"); at(d .. "LowerArm", d .. "Wrist"); at(d .. "Hand", d .. "Wrist")
		at(d .. "UpperLeg", d .. "Hip"); at(d .. "UpperLeg", d .. "Knee"); at(d .. "LowerLeg", d .. "Knee"); at(d .. "LowerLeg", d .. "Ankle"); at(d .. "Foot", d .. "Ankle")
		self[d .. "Grip"] = point(body, d .. "Hand", d .. "Grip")
	end
	local f = self.parts.RightFoot
	self.sole = if sole then sole elseif f then self.RightAnkle.RightFoot.Y + f.Size.Y / 2 else 0.3
	self.thigh, self.shin = (self.RightHip.RightUpperLeg - self.RightKnee.RightUpperLeg).Magnitude, (self.RightKnee.RightLowerLeg - self.RightAnkle.RightLowerLeg).Magnitude
	self.up, self.low = (self.RightShoulder.RightUpperArm - self.RightElbow.RightUpperArm).Magnitude, (self.RightElbow.RightLowerArm - self.RightWrist.RightLowerArm).Magnitude
	self.wasOwn, self.shows = own, false
	body.Parent = folder
	self:setRacket(s.look and s.look.racket)
	return self
end

-- in film scenes the camera leaves your eyes, so your whole body shows
function Person.reveal(self: any, on: boolean)
	if self.shows == on or not self.wasOwn then return end
	self.shows, self.own = on, not on
	for _, x in self.hidden do x[1].Transparency = if on then x[2] else 1 end
	if self.plate then self.plate.Enabled = on end
end

function Person.setRacket(self: any, b: any)
	for _, r in self.racket do r[1]:Destroy() end
	self.racket = Models.racket(b or Space.lib("Racket").standard, self.body)
end

function Person.swing(self: any, name: string, time: number, at: any, side: number)
	self.time, self.length = 0, math.max(0.05, time)
	self.plan = { name = name, at = Space.toWorld(at), side = if side < 0 then -1 else 1 }
end
function Person.whiff(self: any)
	local p = CFrame.new(self.seat.pos.x * S, 0, self.seat.pos.z * S) * CFrame.Angles(0, self.yaw, 0) * v(0.7 * S, S, -0.5 * S)
	self:swing("forehand", 0.1, { x = p.X / S, y = p.Y / S, z = p.Z / S }, 1)
end

-- a frame whose Y runs from `to` up to `from` and whose Z looks towards `back`
local function hang(from: Vector3, to: Vector3, back: Vector3): CFrame
	local y = from - to
	y = if y.Magnitude < 1e-3 then Vector3.yAxis else y.Unit
	local z = back - y * y:Dot(back)
	z = if z.Magnitude < 1e-3 then y:Cross(Vector3.xAxis).Unit else z.Unit
	return CFrame.fromMatrix(Vector3.zero, y:Cross(z), y, z)
end

local function solve(from: Vector3, to: Vector3, up: number, low: number, pole: Vector3): Vector3
	local d = to - from
	local l = math.clamp(d.Magnitude, 0.05, (up + low) * 0.999)
	local n = if d.Magnitude < 1e-3 then -Vector3.yAxis else d.Unit
	local c = math.clamp((up * up + l * l - low * low) / (2 * up * l), -1, 1)
	local p = pole - n * n:Dot(pole)
	p = if p.Magnitude < 1e-3 then Vector3.zAxis else p.Unit
	return from + n * (up * c) + p * (up * math.sqrt(1 - c * c))
end

function Person.put(self: any, name: string, cf: CFrame)
	local p = self.parts[name]
	if p then
		table.insert(self.list, p)
		table.insert(self.frames, self.root * cf)
		self.now[name] = cf
	end
end

-- a limb between two joints; `a` and `b` are the joints' places inside the part
function Person.limb(self: any, name: string, a: Vector3, b: Vector3, from: Vector3, to: Vector3, back: Vector3)
	local turn = hang(from, to, back) * hang(a, b, Vector3.zAxis):Inverse()
	self:put(name, CFrame.new((from + to) / 2) * turn * CFrame.new(-(a + b) / 2))
end

-- pos: feet, metres. yaw: where the chest points. prep: { name, side, amount } while a shot is prepared. ball: what the head follows (metres)
function Person.update(self: any, dt: number, pos: any, yaw: number, hand: number, prep: any, ball: any)
	local here = v(pos.x * S, 0, pos.z * S)
	local moved = here - (self.last or here)
	self.last = here
	local far = moved.Magnitude / S
	if far > 1 then self.fresh, self.phase, far, moved = true, 0, 0, Vector3.zero end
	local speed = far / math.max(dt, 0.001)
	local function ease(k: number): number return if self.fresh then 1 else 1 - math.exp(-dt * k) end
	self.pace += (math.clamp(speed / 4.5, 0, 1) - self.pace) * math.min(1, dt * 12)
	self.yaw, self.time, self.clock = yaw, self.time + dt, self.clock + dt
	self.root = CFrame.new(here) * CFrame.Angles(0, yaw, 0)
	local go = self.root:VectorToObjectSpace(moved) / S
	local was = self.phase // math.pi
	self.phase += far * 3.9 * (if go.Z > far * 0.5 then -1 else 1)
	self.stepped = if self.phase // math.pi ~= was and speed > 1 then speed else 0

	-- the pose from the shared move list
	local p, quick, plan = nil, 16, self.plan
	local follow = if plan then Moves.list[plan.name].follow else 0
	if plan and self.time < self.length + follow + 0.3 then
		local t = self.time
		local u = if t < self.length then t / self.length elseif t < self.length + follow then 1 + (t - self.length) / follow else 2 + (t - self.length - follow) / 0.3
		local b = self.root:PointToObjectSpace(plan.at) / S
		p, quick = Moves.swing(plan.name, plan.side, u, vector.create(b.X * hand, b.Y - EYE, b.Z)), 60
	else
		self.plan = nil
		p = if prep and prep.mood then Moves.mood(prep.mood, self.clock + self.seat.id * 1.3) elseif prep and prep.amount > 0 then Moves.prepare(prep.name, prep.side, math.clamp(prep.amount * 1.7, 0, 1), self.clock) else Moves.ready(self.clock)
	end
	local at = v(p.at.x * hand, EYE + p.at.y + p.jump * 0.4, p.at.z) * S
	local back = -v(p.look.x * hand, p.look.y, p.look.z).Unit
	local tip = v(p.tip.x * hand, p.tip.y, p.tip.z)
	tip = (tip - back * tip:Dot(back)).Unit
	local goal = CFrame.fromMatrix(Vector3.zero, tip:Cross(back), tip, back)
	local k = ease(quick)
	self.at = self.at:Lerp(at, k)
	self.spin = self.spin:Lerp(goal, k)
	local racket = CFrame.new(self.at) * self.spin
	k = ease(14)
	self.twist += (-p.twist * hand - self.twist) * k
	self.crouch += (p.crouch - self.crouch) * k
	self.lean += (p.lean - self.lean) * k
	self.jump += (p.jump - self.jump) * k

	table.clear(self.list); table.clear(self.frames)
	self.now = {}
	-- hips drop until the lower foot stands on the floor
	local h1, k1, h2, k2, bob = Moves.legs(self.phase, self.pace, self.crouch)
	local function drop(h: number, n: number): number return self.thigh * math.cos(h) + self.shin * math.cos(h - n) end
	local high = math.max(drop(h1, k1), drop(h2, k2)) + self.sole + (bob * 0.5 + self.jump) * S
	local turn = if far > 0.0005 then math.atan2(-go.X, math.abs(go.Z) + 0.02) * (if go.Z > 0 then -1 else 1) else 0
	self.turn += (math.clamp(turn, -1.1, 1.1) * self.pace - self.turn) * math.min(1, dt * 9)
	local joint = (self.RightHip.LowerTorso + self.LeftHip.LowerTorso) / 2
	local hips = CFrame.new(0, high, 0.02 * S) * CFrame.Angles(0, self.turn * 0.6 + self.twist * 0.25, 0) * CFrame.new(-joint)
	self:put("LowerTorso", hips)
	-- the trunk leans towards a ball that is out of reach
	local grip = racket * v(0, -0.27 * S, 0)
	local away = v(grip.X, 0, grip.Z) / S
	local gap = math.max(0, away.Magnitude - 0.5)
	local lx, lz = away.X * gap * 0.55, away.Z * gap * 0.55
	local torso = CFrame.new(hips * self.Waist.LowerTorso + v(lx, 0, lz) * 0.35 * S) * CFrame.fromOrientation(-self.lean * 0.8 + lz * 0.55, self.twist * 0.8, -lx * 0.75) * CFrame.new(-self.Waist.UpperTorso)
	self:put("UpperTorso", torso)
	local neck = torso * self.Neck.UpperTorso
	local hy: number, hp: number = 0, 0
	if ball then
		local d = self.root:PointToObjectSpace(Space.toWorld(ball)) - neck - v(0, 0.4, 0)
		hy = math.clamp(math.atan2(-d.X, -d.Z), -1.3, 1.3) :: number
		hp = math.clamp(math.atan2(d.Y, math.sqrt(d.X * d.X + d.Z * d.Z)), -0.6, 0.8) :: number
	end
	self.look += (hy - self.look) * math.min(1, dt * 10)
	self:put("Head", CFrame.new(neck) * CFrame.fromOrientation(hp, self.look, 0) * CFrame.new(-self.Neck.Head))

	-- arms: the racket hand holds the grip, the other one the throat, the ball line or the air
	local mine, other = if hand > 0 then "Right" else "Left", if hand > 0 then "Left" else "Right"
	local throat = racket * (v(-0.03 * hand, -0.17, 0.03) * S)
	local free = throat
	if p.off ~= "throat" then
		local from = torso * self[other .. "Shoulder"].UpperTorso
		if p.off == "up" then free = from + v(-0.16 * hand, 0.46, -0.1) * S
		elseif p.off == "hang" then free = from + v(-0.09 * hand, -0.5, -0.06) * S
		elseif p.off == "point" and ball then
			local d = (self.root:PointToObjectSpace(Space.toWorld(ball)) - from).Unit
			free = from + v(d.X, math.max(0.1, d.Y), d.Z).Unit * (self.up + self.low) * 0.96
		else free = from + v(-0.34 * hand, -0.2, -0.22) * S end
	end
	self.off = self.off:Lerp(free, ease(13))
	if p.off == "throat" and (self.off - throat).Magnitude < 0.25 then self.off = throat end
	for _, arm in { { mine, grip, 1 }, { other, self.off, -1 } } do
		local n: string, target: Vector3, s = arm[1] :: any, arm[2] :: any, (arm[3] :: any) * hand
		local shoulder = torso * self[n .. "Shoulder"].UpperTorso
		local palm = self[n .. "Grip"] - self[n .. "Wrist"][n .. "Hand"]
		local reach = self.up + self.low + palm.Magnitude
		local over = (target - shoulder).Magnitude - reach * 0.985
		if over > 0 then shoulder += (target - shoulder).Unit * math.min(over, 0.14 * S) end -- the shoulder comes forward
		local pole = v(0.55 * s, -1, 0.55)
		local elbow = solve(shoulder, target, self.up, self.low + palm.Magnitude, pole)
		local along = racket.UpVector * (if arm[3] == 1 then 1 else 0.4)
		local handTurn = hang(elbow, target, -along - v(0, 0, 0.01))
		local wrist = target - handTurn * palm
		local fist = self.fist and arm[3] == 1
		if fist then wrist = racket * (v(0.046 * hand, -0.337, 0.062) * S) end -- the sculpted hand is closed round the handle
		elbow = solve(shoulder, wrist, self.up, self.low, pole)
		-- a very long reach: share what is missing between elbow and wrist, so no gap shows
		local miss = (wrist - elbow).Magnitude - self.low
		if miss > 0.02 then elbow += (wrist - elbow).Unit * miss * 0.5 end
		if self.own and self.parts[n .. "UpperArm"] then
			local clear = if elbow.Z < -0.3 * S then 0 else 1
			if self.fist then for _, x in self.sleeves[n .. "UpperArm"] or {} do x.Transparency = clear end else self.parts[n .. "UpperArm"].Transparency = clear end
		end -- only when it is not right under your eyes
		self:limb(n .. "UpperArm", self[n .. "Shoulder"][n .. "UpperArm"], self[n .. "Elbow"][n .. "UpperArm"], shoulder, elbow, pole)
		self:limb(n .. "LowerArm", self[n .. "Elbow"][n .. "LowerArm"], self[n .. "Wrist"][n .. "LowerArm"], elbow, wrist, pole)
		if fist then self:put(n .. "Hand", racket * CFrame.new(0, -0.285 * S, 0)) else self:put(n .. "Hand", CFrame.new(wrist) * handTurn * CFrame.new(-self[n .. "Wrist"][n .. "Hand"])) end
	end

	-- feet
	local spread = (0.05 + self.crouch * 0.13) * S
	for _, leg in { { "Right", 1, h1, k1 }, { "Left", -1, h2, k2 } } do
		local n: string, s: number, h: number, bend: number = leg[1] :: any, leg[2] :: any, leg[3] :: any, leg[4] :: any
		local facing = CFrame.Angles(0, self.turn, 0)
		local hip = hips * self[n .. "Hip"].LowerTorso
		local knee = hip + facing * (CFrame.Angles(h, 0, 0) * v(0, -self.thigh, 0)) + v(s * spread * 0.5, 0, 0)
		local ankle = knee + facing * (CFrame.Angles(h - bend, 0, 0) * v(0, -self.shin, 0)) + v(s * spread * 0.5, 0, 0)
		if ankle.Y < self.sole then ankle = v(ankle.X, self.sole, ankle.Z) end
		self:limb(n .. "UpperLeg", self[n .. "Hip"][n .. "UpperLeg"], self[n .. "Knee"][n .. "UpperLeg"], hip, knee, facing.ZVector)
		self:limb(n .. "LowerLeg", self[n .. "Knee"][n .. "LowerLeg"], self[n .. "Ankle"][n .. "LowerLeg"], knee, ankle, facing.ZVector)
		local lift = math.clamp((ankle.Y - self.sole) / S * 2.2, 0, 0.9)
		self:put(n .. "Foot", CFrame.new(ankle) * CFrame.fromOrientation(-lift, self.turn - s * 0.12, 0) * CFrame.new(-self[n .. "Ankle"][n .. "Foot"]))
	end
	for _, x in self.extras do
		table.insert(self.list, x[1])
		table.insert(self.frames, self.root * self.now[x[2]] * x[3])
	end
	local held = self.root * racket
	for _, r in self.racket do
		table.insert(self.list, r[1])
		table.insert(self.frames, held * r[2])
	end
	workspace:BulkMoveTo(self.list, self.frames, Enum.BulkMoveMode.FireCFrameChanged)
	self.fresh = false
end

function Person.remove(self: any) self.body:Destroy() end

return Person
