--!strict
-- One set of actions for touch, mouse and keyboard, and controller. Hold to prepare, let go to hit.
-- The game has its own thumbstick, so it does not depend on Roblox's movement scripts.
local UserInputService = game:GetService("UserInputService")
local HapticService = game:GetService("HapticService")

local Controls = {}
Controls.x, Controls.z = 0, 0 -- thumbstick, right and back
Controls.look = Vector2.zero -- aim movement since the last frame
Controls.soft = false -- the touch key is down
Controls.lookBack = false
Controls.holding = nil :: string? -- "hit", "lob" or "touch" while a shot is being prepared
Controls.blocked = true -- a menu is open
Controls.touch = false -- the last thing used was a finger
Controls.pad = false -- the last thing used was a controller
Controls.press = nil :: ((string) -> ())?
Controls.release = nil :: ((string) -> ())?
Controls.act = nil :: ((string) -> ())? -- "menu", "back", "1".."4"
Controls.stick = nil :: ((boolean, Vector2, Vector2) -> ())? -- tells the screen where to draw the thumbstick

local K = Enum.KeyCode
local HOLD: { [Enum.KeyCode]: string } = { [K.Space] = "hit", [K.E] = "lob", [K.ButtonR2] = "hit", [K.ButtonR1] = "lob", [K.ButtonA] = "hit", [K.ButtonY] = "lob", [K.ButtonX] = "touch" }
local ACT: { [Enum.KeyCode]: string } = { [K.P] = "menu", [K.M] = "menu", [K.ButtonStart] = "menu", [K.ButtonB] = "back", [K.One] = "1", [K.Two] = "2", [K.Three] = "3", [K.Four] = "4" }

function Controls.down(kind: string)
	if Controls.holding or Controls.blocked then return end
	Controls.holding = kind
	if Controls.press then Controls.press(kind) end
end
function Controls.up(kind: string?)
	local was = Controls.holding
	if not was then return end
	Controls.holding = nil
	if not Controls.blocked and Controls.release then Controls.release(kind or was) end
end
function Controls.drop() Controls.holding, Controls.x, Controls.z, Controls.soft, Controls.lookBack = nil, 0, 0, false, false end

local thumb: InputObject? = nil
local thumbAt = Vector2.zero
local finger: InputObject? = nil
local fingerAt, fingerFrom, fingerTime = Vector2.zero, Vector2.zero, 0
local right = Vector2.zero
local left = Vector2.zero
local PADS: { [Enum.UserInputType]: boolean } = { [Enum.UserInputType.Gamepad1] = true, [Enum.UserInputType.Gamepad2] = true, [Enum.UserInputType.Gamepad3] = true, [Enum.UserInputType.Gamepad4] = true }
-- a stick at rest is never exactly 0: nothing below the edge, then smoothly up from 0
local function stick(p: Vector3, edge: number, curve: number): Vector2
	local v = Vector2.new(p.X, -p.Y)
	local d = v.Magnitude
	if d < edge then return Vector2.zero end
	Controls.touch, Controls.pad = false, true
	return v * (math.min(1, (d - edge) / (0.95 - edge)) ^ curve / d)
end
local function flat(p: Vector3): Vector2 return Vector2.new(p.X, p.Y) end

-- a finger on one of the keys of the screen; sliding it still aims
function Controls.key(kind: string, input: InputObject)
	if input.UserInputType ~= Enum.UserInputType.Touch then Controls.down(kind); return end
	if finger then return end
	finger, fingerTime, fingerAt, fingerFrom = input, os.clock(), flat(input.Position), flat(input.Position)
	Controls.down(kind)
end

function Controls.start()
	UserInputService.InputBegan:Connect(function(input: InputObject, taken: boolean)
		local kind = input.UserInputType
		if kind == Enum.UserInputType.Touch then
			Controls.touch, Controls.pad = true, false
			if taken or Controls.blocked then return end
			local camera = workspace.CurrentCamera
			local at = flat(input.Position)
			if at.X < camera.ViewportSize.X * 0.42 then
				if not thumb then
					thumb, thumbAt = input, at
					if Controls.stick then Controls.stick(true, at, at) end
				end
			elseif not finger then
				finger, fingerTime, fingerAt, fingerFrom = input, os.clock(), at, at
				Controls.down("hit")
			end
			return
		end
		if kind ~= Enum.UserInputType.Focus and kind ~= Enum.UserInputType.None then Controls.touch, Controls.pad = false, PADS[kind] == true end
		if ACT[input.KeyCode] and (not taken or input.KeyCode == K.ButtonStart or input.KeyCode == K.ButtonB) then
			if Controls.act then Controls.act(ACT[input.KeyCode]) end
			return
		end
		if taken then return end
		if kind == Enum.UserInputType.MouseButton1 then Controls.down("hit")
		elseif kind == Enum.UserInputType.MouseButton2 then Controls.down("lob")
		elseif HOLD[input.KeyCode] then Controls.down(HOLD[input.KeyCode])
		elseif input.KeyCode == K.LeftShift or input.KeyCode == K.RightShift or input.KeyCode == K.ButtonL2 then Controls.soft = true
		elseif input.KeyCode == K.Q or input.KeyCode == K.ButtonL1 then Controls.lookBack = true end
	end)
	UserInputService.InputChanged:Connect(function(input: InputObject)
		if input == thumb then
			local d = flat(input.Position) - thumbAt
			local far = d.Magnitude
			if far > 46 then d = d.Unit * 46 end
			if far < 7 then Controls.x, Controls.z = 0, 0 else Controls.x, Controls.z = d.X / 46, d.Y / 46 end
			if Controls.stick then Controls.stick(true, thumbAt, thumbAt + d) end
		elseif input == finger then
			local at = flat(input.Position)
			Controls.look += (at - fingerAt) * 0.0085
			fingerAt = at
		elseif input.UserInputType == Enum.UserInputType.MouseMovement and not Controls.blocked then
			Controls.look += Vector2.new(input.Delta.X, input.Delta.Y) * 0.0032
		elseif input.KeyCode == K.Thumbstick2 then
			right = stick(input.Position, 0.12, 1.5)
		elseif input.KeyCode == K.Thumbstick1 then
			left = stick(input.Position, 0.14, 1)
		end
	end)
	UserInputService.InputEnded:Connect(function(input: InputObject)
		if input == thumb then
			thumb, Controls.x, Controls.z = nil, 0, 0
			if Controls.stick then Controls.stick(false, thumbAt, thumbAt) end
		elseif input == finger then
			finger = nil
			local rise = fingerFrom.Y - fingerAt.Y
			local flick = Controls.holding == "hit" and os.clock() - fingerTime < 0.33 and rise > 60 and rise > math.abs(fingerAt.X - fingerFrom.X) * 1.4
			Controls.up(if flick then "lob" else nil)
		elseif input.UserInputType == Enum.UserInputType.MouseButton1 or input.UserInputType == Enum.UserInputType.MouseButton2 or HOLD[input.KeyCode] then Controls.up()
		elseif input.KeyCode == K.LeftShift or input.KeyCode == K.RightShift or input.KeyCode == K.ButtonL2 then Controls.soft = false
		elseif input.KeyCode == K.Q or input.KeyCode == K.ButtonL1 then Controls.lookBack = false end
	end)
	UserInputService.WindowFocusReleased:Connect(Controls.drop)
end

local WAYS = { { K.A, K.Left, -1, 0 }, { K.D, K.Right, 1, 0 }, { K.W, K.Up, 0, -1 }, { K.S, K.Down, 0, 1 } }
-- where the player wants to run: right and back, at most 1 long
function Controls.wish(): (number, number)
	local w = Vector2.new(Controls.x, Controls.z) + left
	if not UserInputService:GetFocusedTextBox() then for _, k in WAYS do -- (not while typing in the chat)
		if UserInputService:IsKeyDown(k[1] :: any) or UserInputService:IsKeyDown(k[2] :: any) then w += Vector2.new(k[3] :: any, k[4] :: any) end
	end end
	if w.Magnitude > 1 then w = w.Unit end
	return w.X, w.Y
end

-- the words that explain the controls in use
function Controls.how(): { string }
	return if Controls.touch then { "howTouch1", "howTouch2", "howTouch3" } elseif Controls.pad then { "howPad1", "howPad2", "howPad3", "howPad4" } else { "howKeys1", "howKeys2", "howKeys3" }
end

function Controls.takeLook(dt: number): Vector2
	local out = Controls.look + right * (2.6 * dt)
	Controls.look = Vector2.zero
	return out
end

-- a short knock in the hand when the ball is hit
function Controls.knock(strength: number)
	pcall(function()
		HapticService:SetMotor(Enum.UserInputType.Gamepad1, Enum.VibrationMotor.Large, strength)
		task.delay(0.07, function() HapticService:SetMotor(Enum.UserInputType.Gamepad1, Enum.VibrationMotor.Large, 0) end)
	end)
end

return Controls
