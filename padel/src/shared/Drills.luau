--!strict
-- Practice balls. Each drill says where the ball comes from, where it must bounce, and which walls it should then meet.
export type Drill = { id: string, label: string, hint: string, rally: boolean, from: { number }, target: { number }, jitter: { number }, speed: number, top: number, clear: number, walls: { string } }

local Drills = {}
Drills.list = {
	{ id = "rally", label = "Rally", hint = "Keep the ball going", rally = true, from = { 0, 1, -7 }, target = { 1.2, 6.3 }, jitter = { 1.6, 0.6 }, speed = 11, top = 20, clear = 0.5, walls = {} },
	{ id = "volley", label = "At the net", hint = "Stand 2-3 m from the net and hit before the bounce", rally = false, from = { 0, 1, -7 }, target = { 0.8, 7 }, jitter = { 0.8, 0.5 }, speed = 12, top = 0, clear = 0.7, walls = {} },
	{ id = "back", label = "Back glass", hint = "Let it pass, turn with it, and hit it as it comes back off the glass", rally = false, from = { 0, 1.2, -7 }, target = { 1.4, 7.6 }, jitter = { 1.2, 0.3 }, speed = 13, top = -20, clear = 0.4, walls = { "BackGlass" } },
	{ id = "side", label = "Side glass", hint = "It bounces, then comes off the side glass towards the middle", rally = false, from = { -3.2, 1.1, -6 }, target = { 4.0, 6.9 }, jitter = { 0.15, 0.2 }, speed = 13, top = 0, clear = 0.35, walls = { "SideGlass" } },
	{ id = "corner", label = "Double glass", hint = "Side glass, then back glass. Give it space and wait", rally = false, from = { -3.4, 1.2, -6 }, target = { 3.7, 7.0 }, jitter = { 0.15, 0.15 }, speed = 15, top = 0, clear = 0.3, walls = { "SideGlass", "BackGlass" } },
	{ id = "lob", label = "Lobs", hint = "High and deep: drop back early and use the glass", rally = false, from = { 0, 0.9, -6.5 }, target = { 1.0, 6.5 }, jitter = { 1.6, 0.4 }, speed = 6.6, top = 20, clear = 2.6, walls = { "BackGlass" } },
	{ id = "return", label = "Return of serve", hint = "Let the serve bounce, then send it back", rally = false, from = { -1.2, 0.8, -7.4 }, target = { 2.4, 5.2 }, jitter = { 1.0, 0.4 }, speed = 14, top = -20, clear = 0.12, walls = {} },
} :: { Drill }

return Drills
