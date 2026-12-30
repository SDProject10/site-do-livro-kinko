--!strict
-- Sounds. Roblox only plays audio that has been uploaded, so the game looks in three places:
--   1. ReplicatedStorage.Sounds: Sound objects named like the files in sounds/out (hit1, glass1 ...). See docs/STUDIO.md, step 5.
--   2. the numbers in the table below (paste asset ids here if you prefer)
--   3. sounds that come with every copy of Roblox. They are stand-ins: they work at once, but do not sound like padel.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local SoundService = game:GetService("SoundService")
local Space = require("./Space")
local Audio = {}
Audio.IDS = {} :: { [string]: number }
local SPARE: { [string]: { any } } = { -- file, volume, speed
	hit1 = { "snap.mp3", 0.5, 0.8 }, hit2 = { "snap.mp3", 0.75, 0.7 }, hit3 = { "snap.mp3", 1, 0.6 }, frame = { "clickfast.wav", 0.5, 0.7 },
	bounce1 = { "snap.mp3", 0.35, 1.35 }, bounce2 = { "snap.mp3", 0.35, 1.45 }, bounce3 = { "snap.mp3", 0.35, 1.25 },
	glass1 = { "electronicpingshort.wav", 0.28, 0.42 }, glass2 = { "electronicpingshort.wav", 0.28, 0.38 }, mesh = { "switch.wav", 0.4, 0.7 }, net = { "clickfast.wav", 0.3, 0.4 },
	whoosh = { "swoosh.wav", 0.4, 1.2 }, tap = { "clickfast.wav", 0.4, 1.4 }, good = { "electronicpingshort.wav", 0.3, 1 }, perfect = { "electronicpingshort.wav", 0.35, 1.35 }, star = { "electronicpingshort.wav", 0.35, 1.6 },
	win = { "electronicpingshort.wav", 0.4, 1.2 }, game = { "electronicpingshort.wav", 0.35, 0.9 }, wrong = { "clickfast.wav", 0.4, 0.5 }, drop = { "clickfast.wav", 0.3, 0.9 },
}
local group = Instance.new("SoundGroup")
group.Name = "Padel"
group.Parent = SoundService
SoundService.RespectFilteringEnabled = true

local function find(name: string): (string?, number, number)
	local folder = ReplicatedStorage:FindFirstChild("Sounds")
	local s = folder and folder:FindFirstChild(name)
	if s and s:IsA("Sound") and s.SoundId ~= "" then return s.SoundId, 1, 1 end
	if Audio.IDS[name] then return "rbxassetid://" .. Audio.IDS[name], 1, 1 end
	local x = SPARE[name]
	if x then return "rbxasset://sounds/" .. x[1], x[2], x[3] end
	return nil, 0, 1
end

local places = Instance.new("Folder")
places.Name = "PadelSounds"
places.Parent = workspace
local kept: { [string]: any } = {}
local spots: { Part } = {}
local turn = 0

local function voice(name: string): any
	local k = kept[name]
	if not k then
		local id, volume, speed = find(name)
		k = { id = id, volume = volume, speed = speed, list = {}, at = 0 }
		kept[name] = k
		for i = 1, if id then 3 else 0 do
			local s = Instance.new("Sound")
			s.Name, s.SoundId, s.SoundGroup = name, id :: string, group
			s.RollOffMode, s.RollOffMinDistance, s.RollOffMaxDistance = Enum.RollOffMode.InverseTapered, 10, 160
			s.Parent = SoundService
			k.list[i] = s
		end
	end
	return k
end

for i = 1, 12 do
	local p = Instance.new("Part")
	p.Name, p.Size, p.Transparency, p.Anchored, p.CanCollide, p.CanQuery, p.CanTouch, p.Parent = "Spot", Vector3.one * 0.1, 1, true, false, false, false, places
	spots[i] = p
end

function Audio.volume(v: number) group.Volume = v end

-- at: metres, or nil for a sound that comes from nowhere (menus, your own feet)
function Audio.play(name: string, gain: number?, at: any?, rate: number?)
	local k = voice(name)
	if not k.id or group.Volume <= 0 or (gain or 1) < 0.01 then return end
	k.at = k.at % #k.list + 1
	local s: Sound = k.list[k.at]
	s.Volume, s.PlaybackSpeed = (gain or 1) * k.volume, (rate or 1) * k.speed
	if at then
		turn = turn % #spots + 1
		spots[turn].CFrame = CFrame.new(Space.toWorld(at))
		s.Parent = spots[turn]
	else s.Parent = SoundService end
	s:Play()
end

local loops: { [string]: Sound } = {}
function Audio.ambience(list: { [string]: number })
	for name, s in loops do if not list[name] then s:Destroy(); loops[name] = nil end end
	for name, gain in list do
		local id = if SPARE[name] then nil else (find(name))
		if id and not loops[name] then
			local s = Instance.new("Sound")
			s.Name, s.SoundId, s.SoundGroup, s.Looped, s.Volume, s.Parent = name, id, group, true, gain, SoundService
			s:Play()
			loops[name] = s
		end
	end
end

return Audio
