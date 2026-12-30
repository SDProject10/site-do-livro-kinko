--!strict
-- The border between the sport (metres) and the Roblox world (studs). Nothing else converts units.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Shared = ReplicatedStorage:WaitForChild("Shared")
local Space = {}
function Space.lib(name: string): any return (require :: any)(Shared:WaitForChild(name)) end
local S: number = Space.lib("Config").METERS_TO_STUDS
Space.S = S
function Space.toWorld(p: any): Vector3 return Vector3.new(p.x * S, p.y * S, p.z * S) end
function Space.color(c: { number }): Color3 return Color3.new(c[1], c[2], c[3]) end
-- damped steps, the same at every frame rate
function Space.ease(dt: number, speed: number): number return 1 - math.exp(-dt * speed) end
return Space
