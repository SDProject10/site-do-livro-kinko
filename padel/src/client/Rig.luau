--!strict
-- The racket and the player's own arms. The racket is placed by code; inverse kinematics makes the avatar's hands follow it.
-- Placeholder shapes and simple three-point swings: real models and one animation per shot come in Milestone 4.
local Space = require(script.Parent:WaitForChild("Space") :: ModuleScript) :: any
local S: number = Space.S

local Rig = {}
Rig.__index = Rig

local function block(name: string, size: Vector3, color: Color3, at: CFrame, parent: Instance): Part
	local p = Instance.new("Part")
	p.Name, p.Size, p.Color, p.CFrame, p.Parent = name, size * S, color, at, parent
	p.Anchored, p.CanCollide, p.CanTouch, p.CanQuery, p.CastShadow = true, false, false, false, false
	p.Material = Enum.Material.SmoothPlastic
	return p
end

-- Racket space: origin at the centre of the face, +Y towards the tip, -Z is the hitting side.
function Rig.new(): any
	local model = Instance.new("Model")
	model.Name = "Racket"
	local face = block("Face", Vector3.new(0.038, 0.27, 0.27), Color3.fromRGB(34, 38, 46), CFrame.Angles(0, math.pi / 2, 0), model)
	face.Shape = Enum.PartType.Cylinder
	local rim = block("Rim", Vector3.new(0.03, 0.29, 0.29), Color3.fromRGB(240, 120, 48), CFrame.Angles(0, math.pi / 2, 0), model)
	rim.Shape = Enum.PartType.Cylinder
	block("Throat", Vector3.new(0.09, 0.09, 0.03), Color3.fromRGB(240, 120, 48), CFrame.new(0, -0.16 * S, 0), model)
	local grip = block("Grip", Vector3.new(0.034, 0.13, 0.03), Color3.fromRGB(235, 235, 235), CFrame.new(0, -0.26 * S, 0), model)
	model.WorldPivot = CFrame.identity
	model.Parent = workspace.CurrentCamera
	return setmetatable({ model = model, grip = grip, throat = model:FindFirstChild("Throat"), time = 9, plan = nil, ik = {}, now = CFrame.identity, body = 0 }, Rig)
end

function Rig.wear(self: any, character: Model, hand: number)
	for _, k in self.ik do k:Destroy() end
	self.ik = {}
	local humanoid = character:FindFirstChildOfClass("Humanoid")
	if not humanoid or humanoid.RigType ~= Enum.HumanoidRigType.R15 then return end
	for _, spec in { { if hand > 0 then "Right" else "Left", self.grip, 1 }, { if hand > 0 then "Left" else "Right", self.throat, 0.9 } } do
		local tip, root = character:FindFirstChild(spec[1] .. "Hand"), character:FindFirstChild(spec[1] .. "UpperArm")
		if tip and root then
			local k = Instance.new("IKControl")
			k.Name = "Padel" .. spec[1]
			k.Type = Enum.IKControlType.Position
			k.EndEffector, k.ChainRoot, k.Target = tip, root, spec[2]
			k.SmoothTime, k.Weight = 0, spec[3]
			k.Parent = humanoid
			table.insert(self.ik, k)
		end
	end
end

-- face centre, direction of the tip, direction the face looks
local function pose(at: Vector3, tip: Vector3, look: Vector3): CFrame
	local z = -look.Unit
	local y = (tip - z * tip:Dot(z)).Unit
	return CFrame.fromMatrix(at, y:Cross(z), y, z)
end

-- `time`: seconds until the racket meets the ball. `ball`: where, in studs. side: +1 forehand, -1 backhand.
function Rig.swing(self: any, time: number, ball: Vector3?, side: number, high: boolean)
	self.time, self.length = 0, math.max(0.05, time)
	self.plan = { ball = ball, side = side, high = high }
end

-- eye: camera position. body: yaw of the body. hand: +1 right. prep: 0..1 while the button is held.
function Rig.update(self: any, dt: number, eye: Vector3, body: number, hand: number, prep: number, prepSide: number)
	self.time += dt
	local frame = CFrame.new(eye) * CFrame.Angles(0, body, 0)
	local function p(x: number, y: number, z: number, tip: Vector3, look: Vector3): CFrame
		return frame * pose(Vector3.new(x * hand, y, z) * S, Vector3.new(tip.X * hand, tip.Y, tip.Z), Vector3.new(look.X * hand, look.Y, look.Z))
	end
	local v = Vector3.new
	local ready = p(0.16, -0.36, -0.55, v(-0.45, 0.8, -0.3), v(-0.35, 0, -1))
	local function back(side: number, high: boolean): CFrame
		return if high then p(0.42 * side, 0.1, 0.05, v(0.2 * side, 1, 0.3), v(side, 0, -0.4)) else p(0.62 * side, -0.35, -0.1, v(0.8 * side, 0.45, 0.35), v(side, 0.1, -0.5))
	end
	local goal, quick = ready, 14
	local plan = self.plan
	if plan and self.time < self.length + 0.4 then
		local hit = if plan.ball then frame:ToObjectSpace(CFrame.new(plan.ball)).Position / S else v(0.6 * plan.side * hand, -0.5, -0.5)
		local meet = p(hit.X * hand, hit.Y, hit.Z, v(plan.side, if plan.high then 0.9 else 0.25, -0.15), v(-0.1 * plan.side, 0.08, -1))
		local through = p(-0.4 * plan.side, if plan.high then -0.45 else 0.02, -0.55, v(-0.6 * plan.side, 0.8, -0.1), v(-plan.side, -0.1, -0.5))
		if self.time < self.length then
			local u = self.time / self.length
			goal = back(plan.side, plan.high):Lerp(meet, u * u)
		else
			local u = math.min(1, (self.time - self.length) / 0.22)
			goal = meet:Lerp(through, 1 - (1 - u) * (1 - u))
		end
		quick = 60
	elseif prep > 0 then
		goal = ready:Lerp(back(prepSide, false), math.min(1, prep * 1.6))
	end
	self.now = self.now:Lerp(goal, 1 - math.exp(-dt * quick))
	if (self.now.Position - goal.Position).Magnitude > 3 then self.now = goal end
	self.model:PivotTo(self.now)
	if self.ik[2] then self.ik[2].Weight = if plan and self.time < self.length + 0.35 and plan.side > 0 then 0 else 0.9 end
end

return Rig
