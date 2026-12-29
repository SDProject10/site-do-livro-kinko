--!strict
-- Ties everything together, once per frame, in one fixed order: input, physics, camera, racket, screen.
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local UserInputService = game:GetService("UserInputService")
local Shared = game:GetService("ReplicatedStorage"):WaitForChild("Shared")
local function mine(n: string): any return require(script.Parent:WaitForChild(n) :: ModuleScript) :: any end
local Space, Settings, Controls, View, Rig, Hud, Practice = mine("Space"), mine("Settings"), mine("Controls"), mine("View"), mine("Rig"), mine("Hud"), mine("Practice")
local Config = require(Shared:WaitForChild("Config") :: ModuleScript) :: any
local Drills = require(Shared:WaitForChild("Drills") :: ModuleScript) :: any
local Swing = require(Shared:WaitForChild("Swing") :: ModuleScript) :: any
local S: number = Space.S
local player = Players.LocalPlayer

for _, d in Drills.list do table.insert(Settings.row("drill").options, d.label) end

local function shape(name: string, kind: Enum.PartType, size: Vector3, color: Color3, transparency: number): Part
	local p = Instance.new("Part")
	p.Name, p.Shape, p.Size, p.Color, p.Transparency = name, kind, size, color, transparency
	p.Anchored, p.CanCollide, p.CanTouch, p.CanQuery, p.CastShadow = true, false, false, false, false
	p.Material = Enum.Material.SmoothPlastic
	p.CFrame = CFrame.new(0, -50, 0)
	p.Parent = workspace
	return p
end
local AWAY, FLAT = CFrame.new(0, -50, 0), CFrame.Angles(0, 0, math.pi / 2)
local size = Config.Ball.radius * 2 * S * Config.Ball.visualScale
local ballPart = shape("Ball", Enum.PartType.Ball, Vector3.one * size, Color3.fromRGB(214, 255, 60), 0)
ballPart.Material = Enum.Material.Neon
local top, low = Instance.new("Attachment"), Instance.new("Attachment")
top.Position, low.Position = Vector3.new(0, size * 0.4, 0), Vector3.new(0, -size * 0.4, 0)
top.Parent, low.Parent = ballPart, ballPart
local trail = Instance.new("Trail")
trail.Attachment0, trail.Attachment1, trail.Lifetime, trail.FaceCamera = top, low, 0.22, true
trail.Color, trail.Transparency, trail.LightEmission = ColorSequence.new(Color3.fromRGB(226, 255, 130)), NumberSequence.new(0.45, 1), 0.5
trail.Parent = ballPart
local shadow = shape("BallShadow", Enum.PartType.Cylinder, Vector3.new(0.02, size * 1.3, size * 1.3), Color3.new(), 0.45)
local ring = shape("StandHere", Enum.PartType.Cylinder, Vector3.new(0.03, 2.2, 2.2), Color3.fromRGB(122, 226, 160), 0.55)
local aim = shape("Aim", Enum.PartType.Cylinder, Vector3.new(0.03, 1.8, 1.8), Color3.fromRGB(255, 184, 92), 0.45)
-- the practice partner is a plain grey figure on purpose: it is a stand-in
local dummy = shape("PartnerPlaceholder", Enum.PartType.Block, Vector3.new(1.4, 4.2, 0.9), Color3.fromRGB(120, 128, 138), 0)
local dummyHead = shape("PartnerPlaceholderHead", Enum.PartType.Ball, Vector3.one * 1.2, Color3.fromRGB(150, 158, 168), 0)

-- Placeholder sounds that ship with Roblox, played from the ball so you can hear where it is. Real ones come in Milestone 4.
local sounds: { [string]: Sound } = {}
for name, spec in ({ racket = { "snap.mp3", 0.9, 0.8 }, turf = { "clickfast.wav", 0.55, 0.7 }, glass = { "electronicpingshort.wav", 0.5, 1.5 }, mesh = { "switch.wav", 0.8, 0.8 }, net = { "clickfast.wav", 0.4, 0.4 } } :: { [string]: { any } }) do
	local s = Instance.new("Sound")
	s.Name, s.SoundId, s.Volume, s.PlaybackSpeed = name, "rbxasset://sounds/" .. spec[1], spec[2], spec[3]
	s.RollOffMinDistance, s.RollOffMaxDistance = 12, 160
	s.Parent = ballPart
	sounds[name] = s
end
sounds.tape, sounds.floor = sounds.net, sounds.turf
local function sound(name: string, power: number)
	local s = sounds[name]
	if s then s.Volume = math.clamp(power / 14, 0.15, 1); s:Play() end
end

local rig = Rig.new()
local aimX, aimZ, held, dressed, ringAt, ringFor = 0, 0.5, 0, 0, nil :: Vector3?, 0
local character: Model? = nil
local ready = false

local practice: any
practice = Practice.new(function(e: any)
	if e.kind == "touch" then sound(e.surface, e.speed)
	elseif e.kind == "hit" then
		sound("racket", e.power)
		if e.mine then Hud.timing(e.label, e.timing); View.steady(0.1) end
	elseif e.kind == "swing" then
		local pace = if practice.assisted then Config.Sim.assistedPace else 1
		rig:swing(e.time / pace, Space.toWorld(e.at), if e.side >= 0 then 1 else -1, e.at.y > 1.5)
	elseif e.kind == "whiff" then
		rig:swing(0.12, nil, 1, false); Hud.say("Missed: get closer, or let go a little before the ball arrives", 1.8)
	elseif e.kind == "feed" then Hud.say(e.label .. ":  " .. e.hint, 4)
	elseif e.kind == "stance" then
		if character then character:PivotTo(CFrame.new(Space.toWorld(e.at) + Vector3.new(0, 3, 0))) end
		Hud.say((if e.attempt == 1 then "First" else "Second") .. " serve from the " .. (if e.right then "right" else "left") .. ".  Hold: drop the ball.  Let go: hit it at the top of the bounce", 6)
	elseif e.kind == "serveAgain" then Hud.say(e.why, 2.5)
	elseif e.kind == "serveResult" then Hud.say((if e.verdict == "good" then "" elseif e.verdict == "let" then "" else "Fault:  ") .. e.why, 2)
	elseif e.kind == "over" then
		Hud.say(e.why .. (if practice.drill.rally then string.format("     Shots: %d     Best: %d", e.count, e.best) else ""), 2)
	end
end)

local function where(): any
	local root = character and character:FindFirstChild("HumanoidRootPart")
	if not root then return vector.create(0, 0, 7) end
	local p = (root :: BasePart).Position
	return vector.create(p.X / S, 0, p.Z / S)
end

Controls.onPress = function(_: string) held = 0; practice:press(where()) end
Controls.onRelease = function(kind: string)
	practice:release({ player = where(), charge = math.clamp(held / Config.Player.chargeTime, 0, 1), lob = kind == "lob", slice = Controls.slice, aimX = aimX, aimZ = aimZ })
	held = 0
end
Controls.onAction = function(name: string)
	if name == "ball" then practice:newBall()
	elseif name == "serve" then practice:startServe()
	elseif name == "drill" or name == "changed:drill" then
		if name == "drill" then Settings.next("drill"); Hud.refresh() end
		practice.drill = Drills.list[Settings.row("drill").at]
		practice:newBall()
	elseif name == "menu" then
		Controls.menuOpen = not Controls.menuOpen
		Hud.menu(Controls.menuOpen); Hud.refresh()
	elseif name == "changed:mode" then practice.assisted = Settings.get("mode") == "Assisted"
	elseif name == "changed:hand" then
		practice.hand = if Settings.get("hand") == "Right" then 1 else -1
		if character then rig:wear(character, practice.hand) end
	end
end

local function arrive(c: Model)
	character = nil
	local human = c:WaitForChild("Humanoid", 20) :: Humanoid?
	if not human or not c:WaitForChild("HumanoidRootPart", 20) then return end
	human.AutoRotate, human.WalkSpeed, human.UseJumpPower = false, Config.Player.speed * S, true
	human.JumpPower = 0
	human.CameraOffset = Vector3.zero
	character = c
	rig:wear(c, practice.hand)
	if not ready then ready = true; practice:newBall() end
end

-- the screen must exist before the first avatar arrives
Controls.start()
Hud.start()
player.CharacterAdded:Connect(arrive)
if player.Character then task.spawn(arrive, player.Character) end

local function frame(dt: number)
	dt = math.min(dt, 0.1)
	Controls.readMove()
	local human = character and character:FindFirstChildOfClass("Humanoid")
	local root = character and character:FindFirstChild("HumanoidRootPart") :: BasePart?
	if not character or not human or not root then return end
	local free = Settings.get("tracking") == "Off"
	-- moving is relative to the net, so it never changes direction when the view turns after the ball
	local go = Controls.move
	if free then go = CFrame.Angles(0, View.yaw, 0):VectorToWorldSpace(go) end
	player:Move(go, false)

	UserInputService.MouseBehavior = if Controls.menuOpen then Enum.MouseBehavior.Default else Enum.MouseBehavior.LockCenter
	UserInputService.MouseIconEnabled = Controls.menuOpen
	if Controls.holding then held += dt end

	local look = Controls.takeLook(dt)
	if free then
		aimX = math.clamp(-math.tan(math.clamp(View.yaw, -1, 1)) * (root.Position.Z / S + 7) / 4.3 + root.Position.X / S / 4.3, -1, 1)
	else
		aimX, aimZ = math.clamp(aimX + look.X * 0.7, -1, 1), math.clamp(aimZ - look.Y * 0.6, 0, 1)
	end

	practice:update(dt)
	local seen = practice:seen()
	local ballAt: Vector3? = if seen then Space.toWorld(seen) else nil
	if seen and (seen.x - root.Position.X / S) ^ 2 + (seen.z - root.Position.Z / S) ^ 2 < 1.1 then View.steady(0.03) end -- close by: do not whip round
	View.update(dt, root, seen, look, Controls.lookBack)
	root.CFrame = CFrame.new(root.Position) * CFrame.Angles(0, View.body, 0)

	ballPart.CFrame = if ballAt then CFrame.new(ballAt) else AWAY
	trail.Enabled = ballAt ~= nil
	shadow.CFrame = if ballAt then CFrame.new(ballAt.X, 0.03, ballAt.Z) * FLAT else AWAY
	local partner = Space.toWorld(practice.partnerAt)
	dummy.CFrame, dummyHead.CFrame = CFrame.new(partner + Vector3.new(0, 2.1, 0)), CFrame.new(partner + Vector3.new(0, 4.8, 0))
	aim.CFrame = CFrame.new(aimX * 4.3 * S, 0.04, -math.clamp(7.4 + (aimZ - 0.5) * 4, 2.2, 9.3) * S) * FLAT

	-- the ring shows where to stand; recalculated ten times a second
	ringFor -= dt
	if ringFor <= 0 then
		ringFor = 0.1
		ringAt = nil
		if practice.assisted and practice.ball and not practice.rally.over and practice.rally.hitter == -1 then
			local spot = Swing.meet(practice.ball, where(), 1, practice.bounces, practice.hand)
			if spot then ringAt = Space.toWorld(spot) end
		end
	end
	ring.CFrame = if ringAt then CFrame.new(ringAt.X, 0.05, ringAt.Z) * FLAT else AWAY

	local side = if seen and (seen.x - root.Position.X / S) * practice.hand < 0 then -1 else 1
	rig:update(dt, View.eye, View.body, practice.hand, if Controls.holding then math.clamp(held / 0.35, 0.05, 1) else 0, side)
	Hud.update(dt, ballAt, View.rate)
	dressed -= dt
	if dressed <= 0 then dressed = 0.25; View.dress(character) end
end
RunService:BindToRenderStep("Padel", Enum.RenderPriority.Camera.Value + 1, frame)
