--!strict
-- The border between physics (metres) and the Roblox world (studs). Nothing else converts units.
local Config = require(game:GetService("ReplicatedStorage"):WaitForChild("Shared"):WaitForChild("Config") :: ModuleScript) :: any
local S: number = Config.METERS_TO_STUDS
local Space = { S = S }
function Space.toWorld(p: any): Vector3 return Vector3.new(p.x * S, p.y * S, p.z * S) end
function Space.fromWorld(p: Vector3): any return vector.create(p.X / S, p.Y / S, p.Z / S) end
return Space
