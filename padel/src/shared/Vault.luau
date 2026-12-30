--!strict
-- Safe saving. The store is handed in, so the tests can use a pretend one that fails on purpose.
-- Rules: never start a player from zero because a load failed; never write over data that another server is using;
-- never lose more than a few minutes. store: { update = function(key, change) -> value }, which may throw an error.
local Profile = require("./Profile")
local Vault = {}
Vault.LOCK = 600 -- seconds after which a lock left behind by a crashed server no longer counts
Vault.EVERY = 150

-- returns the profile, and whether it may be saved. wait: function(seconds)
function Vault.load(store: any, key: string, job: string, now: () -> number, wait: (number) -> ()): (any, boolean)
	for try = 1, 6 do
		local mine, found = false, nil
		local ok = pcall(function()
			store.update(key, function(old: any): any
				local d = if type(old) == "table" then old else {}
				local lock = d.lock
				mine = lock == nil or lock.job == job or now() - (tonumber(lock.at) or 0) > Vault.LOCK or try >= 5 -- the old server has had 20 seconds to finish
				found = d.profile
				if not mine then return nil end -- changes nothing
				return { profile = d.profile, lock = { job = job, at = now() } }
			end)
		end)
		if ok and mine then return Profile.clean(found), true end
		wait(if ok then 5 else 1 + try)
	end
	return Profile.new(), false -- play on, but nothing will be written over the saved data
end

function Vault.save(store: any, key: string, job: string, profile: any, now: () -> number, last: boolean, wait: (number) -> ()): boolean
	for try = 1, 3 do
		local mine = false
		local ok = pcall(function()
			store.update(key, function(old: any): any
				local d = if type(old) == "table" then old else {}
				mine = d.lock == nil or d.lock.job == job
				if not mine then return nil end
				return { profile = profile, lock = if last then nil else { job = job, at = now() } }
			end)
		end)
		if ok then return mine end
		wait(try)
	end
	return false
end

return Vault
