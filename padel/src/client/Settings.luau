--!strict
-- Options for this session. Saving them arrives in Milestone 5.
export type Row = { key: string, label: string, options: { string }, at: number }
local Settings = {}
Settings.rows = {
	{ key = "drill", label = "Practice", options = {}, at = 1 },
	{ key = "mode", label = "Help", options = { "Assisted", "Advanced" }, at = 1 },
	{ key = "tracking", label = "View follows ball", options = { "Full", "Soft", "Off" }, at = 1 },
	{ key = "fov", label = "Field of view", options = { "70", "80", "90", "100" }, at = 2 },
	{ key = "comfort", label = "Darken edges when turning", options = { "Off", "On" }, at = 1 },
	{ key = "dot", label = "Steady centre dot", options = { "Off", "On" }, at = 1 },
	{ key = "hand", label = "Racket hand", options = { "Right", "Left" }, at = 1 },
} :: { Row }
function Settings.row(key: string): Row
	for _, r in Settings.rows do if r.key == key then return r end end
	error("no setting " .. key)
end
function Settings.get(key: string): string
	local r = Settings.row(key)
	return r.options[r.at]
end
function Settings.next(key: string): string
	local r = Settings.row(key)
	r.at = r.at % #r.options + 1
	return r.options[r.at]
end
return Settings
