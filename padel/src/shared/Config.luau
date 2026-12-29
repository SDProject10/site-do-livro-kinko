--!strict
-- Every number that shapes the game lives here. Physics runs in METRES and SECONDS; only drawing uses studs.
local Config = {}

-- The one and only metres-to-studs constant. A 5.25-stud avatar stands for a 1.75 m player.
Config.METERS_TO_STUDS = 3

Config.Court = {
	halfWidth = 5, -- 10 m wide, side walls at x = -5 / +5
	halfLength = 10, -- 20 m long, back walls at z = -10 / +10, net at z = 0
	netCentre = 0.88,
	netEnd = 0.92,
	serviceLine = 6.95,
	lineWidth = 0.05,
	centreLineExtra = 0.2, -- the centre line runs a little past the service line
	glassHeight = 3,
	backHeight = 4,
	-- FIP 2026, court variant 1: the side glass is stepped. Corner step 3 m high x 2 m long, second step 2 m high x 2 m long.
	-- Mesh carries on above it to 4 m over the corner step and to 3 m everywhere else.
	sideSteps = { { length = 2, glass = 3, top = 4 }, { length = 2, glass = 2, top = 3 } },
	sideMeshHeight = 3,
	wallThickness = 0.012,
	gateFrom = 0.1, -- the openings start this far from the net
	gateWidth = 1.05,
	gateHeight = 2,
	outArea = 12, -- floor outside the cage, from the walls
}

Config.Ball = {
	radius = 0.033,
	mass = 0.0577,
	inertia = 0.55, -- hollow ball: I = 0.55 m r^2
	drag = 0.55,
	air = 1.2,
	gravity = 9.81,
	spinDecay = 0.12, -- part of the spin lost each second
	visualScale = 1.5, -- drawn larger than it is, so phones can show it
}

export type SurfaceSpec = { bounce: number, slow: number, least: number, grip: number }
-- bounce: rebound at gentle speed. slow: rebound lost per m/s of impact. grip: friction, which turns spin into direction.
Config.Surfaces = {
	turf = { bounce = 0.77, slow = 0.007, least = 0.5, grip = 0.55 },
	floor = { bounce = 0.74, slow = 0.007, least = 0.5, grip = 0.6 },
	glass = { bounce = 0.78, slow = 0.007, least = 0.52, grip = 0.22 },
	mesh = { bounce = 0.52, slow = 0.006, least = 0.3, grip = 0.6 },
} :: { [string]: SurfaceSpec }

Config.Mesh = { cell = 0.05, tilt = 0.3, spread = 0.16 } -- wire cells: how far each one tips and changes the rebound

Config.Sim = {
	step = 1 / 240,
	assistedPace = 0.82, -- assisted mode runs the ball a little slower than real life
	advancedPace = 1,
}

Config.Player = {
	speed = 5, -- m/s (15 studs/s)
	reach = 1.35,
	reachHigh = 2.95, -- racket head with a small jump
	overhead = 1.75, -- above this a ball is played over the head
	overheadSide = 0.35, -- and closer to the body
	idealSide = 0.75, -- best distance between body and ball
	waist = 1.0,
	swingLead = 0.16, -- the best moment to let go is this long before the ball arrives
	swingWindow = 0.2,
	planAhead = 0.42,
	chargeTime = 0.6,
}

return Config
