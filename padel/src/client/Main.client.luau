--!strict
-- Starts everything on the player's device and runs it once per frame.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local StarterGui = game:GetService("StarterGui")
local UserInputService = game:GetService("UserInputService")
local Controls = require("./Controls")
local Play = require("./Play")
local Hud = require("./Hud")
local Menu = require("./Menu")
local Models = require("./Models")

local wires = ReplicatedStorage:WaitForChild("Wires")
local wish, news, near = wires:WaitForChild("Wish") :: RemoteEvent, wires:WaitForChild("News") :: RemoteEvent, wires:WaitForChild("Near") :: UnreliableRemoteEvent

Controls.touch = UserInputService.TouchEnabled and not UserInputService.KeyboardEnabled
Play.send = function(w: any) wish:FireServer(w) end
Play.move = function(x: number, z: number, n: number) near:FireServer(x, z, n) end
news.OnClientEvent:Connect(Menu.hear)
near.OnClientEvent:Connect(function(list: { number }) Play.near(list) end)
Controls.start()
pcall(function() game:GetService("GuiService").TouchControlsEnabled = false end) -- the game draws its own thumbstick

pcall(function()
	for _, x in { Enum.CoreGuiType.Health, Enum.CoreGuiType.Backpack, Enum.CoreGuiType.EmotesMenu } do StarterGui:SetCoreGuiEnabled(x, false) end
end)

-- "Auto" quality: if the device cannot hold about 40 frames a second, first use fewer extras, then the light version of the venue
local slow, clock = 0, 0
RunService:BindToRenderStep("Padel", Enum.RenderPriority.Camera.Value + 1, function(dt: number)
	dt = math.min(dt, 0.1)
	local camera = workspace.CurrentCamera
	if camera.CameraType ~= Enum.CameraType.Scriptable then camera.CameraType = Enum.CameraType.Scriptable end
	Play.frame(dt)
	Hud.frame(dt)
	Menu.frame(dt)
	clock += dt
	if clock > 8 and Menu.slow < 2 then
		slow = if dt > 0.025 then slow + dt else math.max(0, slow - dt * 2)
		if slow > 4 then Menu.slow += 1; slow, clock = 0, 0; Menu.apply() end
	end
end)

task.spawn(Models.prepare, function() -- the good rackets are ready: hand them out
	Menu.racketsReady()
	for _, p in Play.people do p:setRacket(p.seat.look and p.seat.look.racket) end
end)
wish:FireServer({ k = "hello" })
