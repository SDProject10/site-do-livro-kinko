--!strict
-- First-person camera on the avatar, with optional ball tracking.
local CameraMath = require(game:GetService("ReplicatedStorage"):WaitForChild("Shared"):WaitForChild("CameraMath") :: ModuleScript) :: any
local Settings = require(script.Parent:WaitForChild("Settings") :: ModuleScript) :: any
local Space = require(script.Parent:WaitForChild("Space") :: ModuleScript) :: any
local S: number = Space.S

local View = {}
View.yaw, View.pitch, View.body, View.rate = 0, 0, 0, 0
View.eye = Vector3.new(0, 1.62 * S, 7 * S)
local yawVel, pitchVel, freeYaw, freePitch, calm = 0, 0, 0, 0, 0

local HIDE = { Head = true, UpperTorso = true, LowerTorso = true }

-- freeze: seconds left in which the view should hold still because contact is happening
function View.steady(seconds: number) calm = seconds end

function View.update(dt: number, root: BasePart, ball: any?, look: Vector2, lookBack: boolean)
	local camera = workspace.CurrentCamera
	if not camera then return end
	camera.CameraType = Enum.CameraType.Scriptable
	camera.FieldOfView = tonumber(Settings.get("fov")) or 80
	local eye = Vector3.new(root.Position.X, 1.62 * S, root.Position.Z)
	View.eye = View.eye:Lerp(eye, 1 - math.exp(-dt * 30))
	if (View.eye - eye).Magnitude > 4 then View.eye = eye end
	local mode = CameraMath.modes[Settings.get("tracking")]
	local goalYaw, goalPitch, most = 0, math.rad(-4), mode.maxSpeed
	if mode.strength == 0 then
		freeYaw -= look.X
		freePitch = math.clamp(freePitch - look.Y, -1.2, 1.2)
		goalYaw, goalPitch, most = freeYaw + (if lookBack then math.pi else 0), freePitch, 12
	elseif lookBack then
		goalYaw, most = (if View.yaw < 0 then -math.pi else math.pi), 12
	elseif ball then
		goalYaw, goalPitch = CameraMath.goal(Space.fromWorld(View.eye), ball, mode, View.yaw)
	end
	calm = math.max(0, calm - dt)
	local before = View.yaw
	if calm > 0 then
		yawVel *= math.exp(-dt * 12); pitchVel *= math.exp(-dt * 12)
		View.yaw += yawVel * dt; View.pitch += pitchVel * dt
	else
		local time = if mode.strength == 0 then 0.02 else 0.12
		View.yaw, yawVel = CameraMath.damp(View.yaw, goalYaw, yawVel, time, most, dt)
		View.pitch, pitchVel = CameraMath.damp(View.pitch, goalPitch, pitchVel, time * 1.4, most, dt)
	end
	View.rate = math.abs(View.yaw - before) / math.max(dt, 1e-3)
	-- the shoulders stay closer to the net than the eyes do
	local want = math.clamp(CameraMath.wrap(View.yaw), -1.6, 1.6) * 0.8
	View.body += (want - View.body) * (1 - math.exp(-dt * 10))
	camera.CFrame = CFrame.new(View.eye) * CFrame.Angles(0, View.yaw, 0) * CFrame.Angles(View.pitch, 0, 0)
	camera.Focus = camera.CFrame * CFrame.new(0, 0, -10)
end

-- Your own arms stay visible; the head and chest would block the view. This only changes your screen.
function View.dress(character: Model)
	for _, d in character:GetDescendants() do
		if d:IsA("BasePart") then
			local worn = d:FindFirstAncestorOfClass("Accessory") ~= nil
			d.LocalTransparencyModifier = if worn or HIDE[d.Name] then 1 else 0
		end
	end
end

return View
