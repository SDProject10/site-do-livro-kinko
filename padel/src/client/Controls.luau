--!strict
-- One set of actions for mouse and keyboard, touch, and controller. Hold to prepare, let go to hit.
local Players = game:GetService("Players")
local UserInputService = game:GetService("UserInputService")

local Controls = {}
Controls.move = Vector3.zero -- x: right, z: back, as seen when facing the net
Controls.look = Vector2.zero -- this frame's aim movement, in radians-ish units
Controls.slice = false
Controls.lookBack = false
Controls.holding = nil :: string? -- "swing" or "lob" while a shot is being prepared
Controls.menuOpen = false
Controls.onPress = nil :: ((string) -> ())?
Controls.onRelease = nil :: ((string) -> ())?
Controls.onAction = nil :: ((string) -> ())?

local KEYS: { [Enum.KeyCode]: string } = {
	[Enum.KeyCode.F] = "ball", [Enum.KeyCode.R] = "drill", [Enum.KeyCode.B] = "serve", [Enum.KeyCode.M] = "menu",
	[Enum.KeyCode.ButtonY] = "ball", [Enum.KeyCode.ButtonX] = "drill", [Enum.KeyCode.ButtonB] = "serve", [Enum.KeyCode.DPadUp] = "menu",
}
local HOLD: { [Enum.KeyCode]: string } = { [Enum.KeyCode.ButtonR2] = "swing", [Enum.KeyCode.ButtonR1] = "lob" }

function Controls.press(kind: string)
	if Controls.holding or Controls.menuOpen then return end
	Controls.holding = kind
	if Controls.onPress then Controls.onPress(kind) end
end
function Controls.release(kind: string)
	if not Controls.holding then return end
	Controls.holding = nil
	if Controls.onRelease then Controls.onRelease(kind) end
end
function Controls.act(name: string)
	if Controls.onAction then Controls.onAction(name) end
end

local stick = Vector2.zero
local finger: InputObject? = nil
local fingerAt, fingerFrom, fingerTime = Vector2.zero, Vector2.zero, 0

function Controls.start()
	UserInputService.InputBegan:Connect(function(input: InputObject, taken: boolean)
		if input.UserInputType == Enum.UserInputType.Touch then
			local camera = workspace.CurrentCamera
			if not taken and not finger and camera and input.Position.X > camera.ViewportSize.X * 0.45 then
				finger, fingerTime = input, os.clock()
				fingerAt = Vector2.new(input.Position.X, input.Position.Y)
				fingerFrom = fingerAt
				Controls.press("swing")
			end
			return
		end
		if taken then return end
		if input.UserInputType == Enum.UserInputType.MouseButton1 then Controls.press("swing")
		elseif input.UserInputType == Enum.UserInputType.MouseButton2 then Controls.press("lob")
		elseif HOLD[input.KeyCode] then Controls.press(HOLD[input.KeyCode])
		elseif input.KeyCode == Enum.KeyCode.LeftShift or input.KeyCode == Enum.KeyCode.ButtonL2 then Controls.slice = true
		elseif input.KeyCode == Enum.KeyCode.Q or input.KeyCode == Enum.KeyCode.ButtonL1 then Controls.lookBack = true
		elseif KEYS[input.KeyCode] then Controls.act(KEYS[input.KeyCode]) end
	end)
	UserInputService.InputChanged:Connect(function(input: InputObject)
		if input == finger then
			local at = Vector2.new(input.Position.X, input.Position.Y)
			Controls.look += (at - fingerAt) * 0.008
			fingerAt = at
		elseif input.UserInputType == Enum.UserInputType.MouseMovement and not Controls.menuOpen then
			Controls.look += Vector2.new(input.Delta.X, input.Delta.Y) * 0.0035
		elseif input.KeyCode == Enum.KeyCode.Thumbstick2 then
			local p = Vector2.new(input.Position.X, -input.Position.Y)
			stick = if p.Magnitude > 0.15 then p else Vector2.zero
		end
	end)
	UserInputService.InputEnded:Connect(function(input: InputObject)
		if input == finger then
			finger = nil
			local rise = fingerFrom.Y - fingerAt.Y
			local quick = os.clock() - fingerTime < 0.35
			Controls.release(if quick and rise > 60 and rise > math.abs(fingerAt.X - fingerFrom.X) * 1.5 then "lob" else "swing")
		elseif input.UserInputType == Enum.UserInputType.MouseButton1 or input.KeyCode == Enum.KeyCode.ButtonR2 then Controls.release("swing")
		elseif input.UserInputType == Enum.UserInputType.MouseButton2 or input.KeyCode == Enum.KeyCode.ButtonR1 then Controls.release("lob")
		elseif input.KeyCode == Enum.KeyCode.LeftShift or input.KeyCode == Enum.KeyCode.ButtonL2 then Controls.slice = false
		elseif input.KeyCode == Enum.KeyCode.Q or input.KeyCode == Enum.KeyCode.ButtonL1 then Controls.lookBack = false end
	end)
end

local standard: any = nil
-- Reads Roblox's own movement controls (keys, thumbstick, controller stick) without letting them steer by the camera.
function Controls.readMove()
	if not standard then
		local scripts = Players.LocalPlayer:FindFirstChildOfClass("PlayerScripts")
		local module = scripts and scripts:FindFirstChild("PlayerModule")
		if module then standard = (require(module :: ModuleScript) :: any):GetControls() end
	end
	Controls.move = if standard and not Controls.menuOpen then standard:GetMoveVector() else Vector3.zero
end

function Controls.takeLook(dt: number): Vector2
	local out = Controls.look + stick * (1.8 * dt)
	Controls.look = Vector2.zero
	return out
end

return Controls
