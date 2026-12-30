--!strict
-- The server: remotes, courts, saving, badges, ranking. The rules of the club house are in Shared/Lobby, a court is Shared/Room.
local BadgeService = game:GetService("BadgeService")
local DataStoreService = game:GetService("DataStoreService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local Shared = ReplicatedStorage:WaitForChild("Shared")
local function lib(name: string): any return (require :: any)(Shared:WaitForChild(name)) end
local Lobby, Vault = lib("Lobby"), lib("Vault")
local Ids: any = require("./Ids")
local Workshop = require("./Workshop")

local wires = Instance.new("Folder")
wires.Name = "Wires"
local wish, news, near = Instance.new("RemoteEvent"), Instance.new("RemoteEvent"), Instance.new("UnreliableRemoteEvent")
wish.Name, news.Name, near.Name = "Wish", "News", "Near"
wish.Parent, news.Parent, near.Parent = wires, wires, wires
local avatars = Instance.new("Folder")
avatars.Name = "Avatars"
avatars.Parent = ReplicatedStorage
Players.CharacterAutoLoads = false -- nobody walks around: each device draws the players on its own court

local store: any, ranking: any = nil, nil
pcall(function()
	store = DataStoreService:GetDataStore("PadelPlayers1")
	ranking = DataStoreService:GetOrderedDataStore("PadelWins1")
end)
local safe = {
	update = function(key: string, change: (any) -> any)
		if not store then error("no DataStore") end
		store:UpdateAsync(key, change)
	end,
}
local JOB = if game.JobId ~= "" then game.JobId else "studio"
local function now(): number return os.time() end
local function pause(s: number) task.wait(s) end

local function to(id: number, w: any)
	local player = Players:GetPlayerByUserId(id)
	if player then news:FireClient(player, w) end
end
local lobby = Lobby.new(to, os.time() % 2000000000 + 1)
lobby.day = os.time() // 86400
local ready: { [number]: { may: boolean, leaving: boolean } } = {}

local friends: { [string]: boolean } = {}
lobby.friends = function(a: number, b: number): boolean return friends[a .. "/" .. b] == true end
local function askFriends(player: Player)
	for _, other in Players:GetPlayers() do
		if other ~= player then
			local ok, yes = pcall(function() return player:IsFriendsWithAsync(other.UserId) end)
			if ok and yes then friends[player.UserId .. "/" .. other.UserId], friends[other.UserId .. "/" .. player.UserId] = true, true end
		end
	end
end

lobby.onNews = function(id: number, list: { any })
	for _, n in list do
		local badge = if n.kind == "badge" then Ids.badges[n.id] else nil
		if badge and badge > 0 then task.spawn(function() pcall(function() BadgeService:AwardBadgeAsync(id, badge) end) end) end
	end
end

-- A copy of the player's avatar without joints. Each device poses it by itself, so no animations have to be uploaded.
local function avatar(player: Player)
	local ok, model = pcall(function() return Players:CreateHumanoidModelFromUserIdAsync(player.UserId) end)
	if not ok or not model then return end -- the game draws its own simple body instead
	if not model:FindFirstChild("UpperTorso") then model:Destroy(); return end
	for _, o in model:GetDescendants() do
		if o:IsA("BasePart") then o.CanCollide, o.CanTouch, o.CanQuery = false, false, false; if not o:FindFirstAncestorOfClass("Accessory") then o.Anchored = true end
		elseif o:IsA("Motor6D") or o:IsA("AnimationConstraint") or o:IsA("BallSocketConstraint") or o:IsA("LuaSourceContainer") or o:IsA("Animator") then o:Destroy() end
	end
	local h = model:FindFirstChildOfClass("Humanoid")
	if h then
		h.RequiresNeck, h.BreakJointsOnDeath, h.EvaluateStateMachine = false, false, false
		h.DisplayDistanceType, h.HealthDisplayType = Enum.HumanoidDisplayDistanceType.None, Enum.HumanoidHealthDisplayType.AlwaysOff
	end
	model.Name = tostring(player.UserId)
	if player.Parent then model.Parent = avatars else model:Destroy() end
end

local function save(player: Player, last: boolean): boolean
	local u, r = lobby.people[player.UserId], ready[player.UserId]
	if not u or not r or not r.may then return false end
	if not last and not u.dirty then return true end
	u.dirty = false
	local ok = Vault.save(safe, "u" .. player.UserId, JOB, u.p, now, last, pause)
	if not ok then u.dirty = true end
	if ok and ranking and u.p.wins > 0 then pcall(function() ranking:SetAsync(tostring(player.UserId), u.p.wins) end) end
	return ok
end

local function join(player: Player)
	task.spawn(avatar, player)
	local p, may = Vault.load(safe, "u" .. player.UserId, JOB, now, pause)
	if not player.Parent then
		if may then Vault.save(safe, "u" .. player.UserId, JOB, p, now, true, pause) end
		return
	end
	if p.matches == 0 and p.xp == 0 then -- first visit: speak the player's language
		local code = string.sub(player.LocaleId, 1, 2)
		if code == "pt" or code == "es" then p.settings.language = code end
	end
	ready[player.UserId] = { may = may, leaving = false }
	Lobby.enter(lobby, player.UserId, player.DisplayName, p)
	to(player.UserId, { k = "profile", p = p, saved = may })
	askFriends(player)
	Lobby.courts(lobby)
end
Players.PlayerAdded:Connect(join)
for _, player in Players:GetPlayers() do task.spawn(join, player) end

local function leave(player: Player)
	local r = ready[player.UserId]
	if r and r.leaving then return end
	if r then r.leaving = true end
	local u = lobby.people[player.UserId]
	Lobby.exit(lobby, player.UserId)
	lobby.people[player.UserId] = u -- the profile is still needed for the last save
	if u then u.room, u.watch = nil, nil end
	save(player, true)
	lobby.people[player.UserId], ready[player.UserId] = nil, nil
	local a = avatars:FindFirstChild(tostring(player.UserId))
	if a then a:Destroy() end
end
Players.PlayerRemoving:Connect(leave)
game:BindToClose(function()
	local left = 0
	for _, player in Players:GetPlayers() do
		left += 1
		task.spawn(function() leave(player); left -= 1 end)
	end
	local stop = os.clock() + 25
	while left > 0 and os.clock() < stop do task.wait(0.2) end
end)

-- ---- the ranking of match wins, all servers together
local top: { any } = {}
local names: { [string]: string } = {}
local function readRanking()
	if not ranking then return end
	pcall(function()
		local list = {}
		for _, x in ranking:GetSortedAsync(false, 20):GetCurrentPage() do
			if not names[x.key] then
				local ok, name = pcall(function() return Players:GetNameFromUserIdAsync(tonumber(x.key) :: number) end)
				names[x.key] = if ok then name else "?"
			end
			table.insert(list, { names[x.key], x.value })
		end
		top = list
	end)
end

local count: { [number]: number } = {}
wish.OnServerEvent:Connect(function(player: Player, w: any)
	local id = player.UserId
	if type(w) ~= "table" then return end
	if w.k == "hello" then
		local u = lobby.people[id]
		if u then to(id, { k = "profile", p = u.p, saved = ready[id] ~= nil and ready[id].may }); Lobby.courts(lobby) end
	elseif w.k == "ranking" then
		local t = os.time()
		if (count[id] or 0) < t then count[id] = t; to(id, { k = "ranking", list = top }) end
	else
		local ok, problem = pcall(Lobby.wish, lobby, id, w) -- a strange message must never stop the server
		if not ok then warn("padel: " .. tostring(problem)) end
	end
end)
near.OnServerEvent:Connect(function(player: Player, x: any, z: any, n: any) Lobby.move(lobby, player.UserId, x, z, n) end)

local function send(users: { number }, list: { number })
	for _, id in users do
		local player = Players:GetPlayerByUserId(id)
		if player then near:FireClient(player, list) end
	end
end
RunService.Heartbeat:Connect(function(dt: number)
	Lobby.step(lobby, math.min(dt, 0.1), workspace:GetServerTimeNow(), send)
end)

wires.Parent = ReplicatedStorage

task.spawn(function()
	while true do
		readRanking()
		for _ = 1, 5 do
			task.wait(Vault.EVERY / 5)
			lobby.day = os.time() // 86400
		end
		for _, player in Players:GetPlayers() do
			local u = lobby.people[player.UserId]
			if u then u.dirty = true end -- also refreshes the lock
			if ready[player.UserId] and not ready[player.UserId].leaving then task.spawn(save, player, false) end
		end
	end
end)

task.spawn(Workshop.run) -- last: the courts are open while the Blender models are being built
