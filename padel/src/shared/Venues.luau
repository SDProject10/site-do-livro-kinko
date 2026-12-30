--!strict
-- Four places to play, as plain lists of simple shapes and a lighting recipe. The Roblox game, the browser version and the Blender
-- scripts all build from this one file. Metres; the court is at the centre and nothing here touches it.
-- shape: { kind, x, y, z, width, height, depth, yaw in degrees, colour, material, stand-in }
-- prop:  { name, x, y, z, yaw in degrees, size, colour } a detailed Blender model (models/props.py). The shapes marked "stand-in" show
-- the same thing in simple parts, for devices and games where the model is not there.
export type Shape = { any }
export type Venue = {
	id: string, shapes: { Shape }, props: { { any } }, turf: { number }, floor: { number }, frame: { number },
	sky: { number }, horizon: { number }, sunAt: { number }, sun: { number }, sunPower: number, fill: number, haze: number,
	clock: number, lamps: { { number } }, indoor: boolean, crowd: number, sea: boolean,
}
local Venues = {}

local rng = 7
local function r(): number
	rng = (rng * 48271) % 2147483647
	return rng / 2147483647
end
local function rgb(hex: number): { number } return { (hex // 65536) / 255, ((hex // 256) % 256) / 255, (hex % 256) / 255 } end

local standIn = false
local props: { { any } } = {}
local function builder(): (any, { Shape }, { { any } })
	local list: { Shape } = {}
	props = {}
	local function add(kind: string, x: number, y: number, z: number, w: number, h: number, d: number, yaw: number, color: number, material: string)
		local s: Shape = { kind, x, y, z, w, h, d, yaw, rgb(color), material }
		if standIn then s[11] = true end
		table.insert(list, s)
	end
	return add, list, props
end
local function prop(name: string, x: number, y: number, z: number, yaw: number, size: number, color: number, simple: (() -> ())?)
	table.insert(props, { name, x, y, z, yaw, size, rgb(color) })
	if simple then
		standIn = true
		simple()
		standIn = false
	end
end

local function floodlights(add: any, x: number, height: number, color: number)
	for _, sx in { -1, 1 } do
		for _, sz in { -1, 1 } do
			prop("mast", sx * x, 0, sz * 6, if sx > 0 then 180 else 0, height / 6.4, color, function()
				add("cyl", sx * x, height / 2, sz * 6, 0.16, height, 0.16, 0, color, "metal")
				add("box", sx * (x - 0.5), height + 0.05, sz * 6, 1.1, 0.12, 0.3, 0, color, "metal")
				add("box", sx * (x - 0.9), height - 0.05, sz * 6, 0.7, 0.1, 0.9, 0, 0xfff6dd, "glow")
			end)
		end
	end
end

local function plant(add: any, x: number, z: number, size: number)
	prop("plant", x, 0, z, (x * 53 + z * 31) % 360, size, 0xb9583a, function()
		add("cyl", x, 0.3 * size, z, 0.55 * size, 0.6 * size, 0.55 * size, 0, 0xb9583a, "matte")
		for i = 0, 4 do
			local a = i * 1.257 + x
			add("ball", x + math.cos(a) * 0.22 * size, (0.95 + 0.12 * (i % 3)) * size, z + math.sin(a) * 0.22 * size, 0.5 * size, 0.75 * size, 0.5 * size, 0, if i % 2 == 0 then 0x2f7d4f else 0x3c9460, "leaf")
		end
	end)
end

local function bench(add: any, x: number, z: number, yaw: number, color: number)
	local long = yaw == 0
	prop("bench", x, 0, z, yaw, 1, color, function()
		add("box", x, 0.45, z, if long then 2.2 else 0.5, 0.09, if long then 0.5 else 2.2, 0, color, "wood")
		for _, e in { -0.8, 0.8 } do add("box", x + (if long then e else 0), 0.21, z + (if long then 0 else e), 0.12, 0.42, 0.12, 0, 0x2b3440, "metal") end
	end)
	prop("bag", x + (if long then 0.6 else 0), 0.5, z + (if long then 0 else 0.6), yaw + 8, 1, if x > 0 then 0xe4572e else 0x1c8cc7)
	prop("bottle", x + (if long then -0.5 else 0.05), 0.5, z + (if long then 0 else -0.5), 0, 1, 0x59c7f2)
end

local function sofa(add: any, x: number, y: number, z: number, wide: number, yaw: number, color: number)
	prop("sofa", x, y, z, yaw, wide / 2.6, color, function()
		local side = math.abs(math.sin(math.rad(yaw))) > 0.5
		local dir = if side then math.sin(math.rad(yaw)) else math.cos(math.rad(yaw))
		add("box", x, y + 0.28, z, if side then 0.95 else wide, 0.48, if side then wide else 0.95, 0, color, "fabric")
		add("box", x + (if side then dir * 0.42 else 0), y + 0.7, z + (if side then 0 else dir * 0.42), if side then 0.24 else wide, 0.62, if side then wide else 0.24, 0, color, "fabric")
	end)
end
local function stool(add: any, x: number, z: number, color: number)
	prop("stool", x, 0, z, 0, 1, color, function() add("cyl", x, 0.38, z, 0.4, 0.76, 0.4, 0, color, "matte") end)
end
local function low(add: any, x: number, z: number, color: number)
	prop("table", x, 0, z, 0, 1, color, function() add("cyl", x, 0.25, z, 0.9, 0.5, 0.9, 0, color, "matte") end)
end

local function club(): Venue
	local add, list, things = builder()
	local W, L, H = 19, 17, 9
	-- walls: coral band over cream, big arched windows of light at one end
	for _, s in { -1, 1 } do
		add("box", s * W, H / 2, 0, 0.3, H, L * 2, 0, 0xf3e7d3, "matte")
		add("box", s * (W - 0.17), 1.3, 0, 0.06, 2.6, L * 2, 0, 0xe4572e, "matte")
		add("box", s * (W - 0.2), 2.68, 0, 0.08, 0.16, L * 2, 0, 0x12314d, "matte")
		add("box", 0, H / 2, s * L, W * 2, H, 0.3, 0, if s < 0 then 0x12314d else 0xf3e7d3, "matte")
	end
	-- a mural of glass bounces: circles and a flight path on the far wall
	for i = 0, 8 do
		local t = i / 8
		add("ball", -9 + 18 * t, 2.2 + 3.6 * math.abs(math.sin(t * 7.2)), -L + 0.25, 0.34 + 0.5 * t, 0.34 + 0.5 * t, 0.12, 0, if i == 8 then 0xd8ff3e else 0xf6efe2, "matte")
	end
	add("cyl", 11.5, 5, -L + 0.2, 4.6, 0.1, 4.6, 90, 0xe4572e, "disc")
	-- wooden roof beams and light strips
	for i = -4, 4 do
		add("box", 0, H - 0.25, i * 3.9, W * 2, 0.45, 0.3, 0, 0xb98452, "wood")
	end
	add("box", 0, H + 0.1, 0, W * 2, 0.2, L * 2, 0, 0xe9d9bf, "wood")
	for _, x in { -6.4, 6.4 } do
		for i = -2, 2 do
			add("box", x, H - 1.15, i * 5.2, 0.35, 0.08, 3.6, 0, 0xfffaf0, "glow")
			add("box", x, H - 1.06, i * 5.2, 0.45, 0.1, 3.7, 0, 0x2b3440, "metal")
		end
	end
	-- lounge on one side: counter, stools, sofas, plants
	add("box", 16.6, 0.55, -8, 1, 1.1, 6, 0, 0xb98452, "wood")
	add("box", 16.6, 1.13, -8, 1.2, 0.07, 6.2, 0, 0x12314d, "matte")
	for i = 0, 3 do stool(add, 15.4, -10.2 + i * 1.45, 0xe4572e) end
	prop("coffee", 16.7, 1.17, -6.2, 90, 1, 0xd8dde2)
	for i = 0, 2 do
		prop("pendant", 16.4, 5.4, -10 + i * 2, 0, 1, 0x12314d)
		prop("glassware", 16.5, 1.17, -10.3 + i * 0.7, 0, 1, 0x59c7f2)
	end
	for i = 0, 5 do add("box", 18.3, 2.2 + (i % 2) * 0.55, -10.4 + i * 0.95, 0.35, 0.36 + 0.1 * (i % 3), 0.3, 0, ({ 0xd8ff3e, 0xe4572e, 0xf6efe2 })[i % 3 + 1], "matte") end
	for _, z in { 4, 9 } do
		sofa(add, 16.4, 0, z, 2.8, 90, 0x1c8cc7)
		low(add, 14.8, z, 0xf6efe2)
	end
	for _, p in { { 17.6, 1 }, { 17.6, 12.6 }, { -17.6, -14 }, { -17.6, 14 }, { 17.6, -14.6 } } do plant(add, p[1], p[2], 1.25) end
	-- racket wall and a scoreboard on the other
	for i = 0, 6 do
		local paint = ({ 0xe4572e, 0x1c8cc7, 0xd8ff3e, 0x12314d })[i % 4 + 1]
		prop("wallracket", -W + 0.35, 4.4, -7.5 + i * 2.5, 90, 3.6, paint, function()
			add("ball", -W + 0.35, 4.6, -7.5 + i * 2.5, 0.1, 1, 0.8, 0, paint, "matte")
			add("box", -W + 0.35, 3.9, -7.5 + i * 2.5, 0.08, 0.5, 0.12, 0, 0x2b3440, "matte")
		end)
	end
	bench(add, -7.2, 0, 90, 0xb98452); bench(add, 7.2, 3.2, 90, 0xb98452)
	return { id = "club", shapes = list, props = things, turf = rgb(0x1f6fb2), floor = rgb(0x8e979d), frame = rgb(0x1b2633), sky = rgb(0xe9e2d6), horizon = rgb(0xf3ead9), sunAt = { 0.25, 1, 0.3 }, sun = rgb(0xfff4e2), sunPower = 1.5, fill = 1.45, haze = 0.0008,
		clock = 13, lamps = { { -6.4, 7.6, -5.2 }, { -6.4, 7.6, 5.2 }, { 6.4, 7.6, -5.2 }, { 6.4, 7.6, 5.2 } }, indoor = true, crowd = 0, sea = false }
end

local function palm(add: any, x: number, z: number, h: number)
	prop("palm", x, 0, z, (x * 71 + z * 37) % 360, h / 8, 0x8a6242, function()
		for i = 0, 4 do add("cyl", x + 0.12 * i * i * 0.35, h * (i + 0.5) / 5, z, 0.34 - 0.03 * i, h / 5 + 0.08, 0.34 - 0.03 * i, 0, if i % 2 == 0 then 0x8a6242 else 0x7b5639, "wood") end
		local tx = x + 0.12 * 16 * 0.35 + 0.1
		for i = 0, 8 do
			local a = i * 40
			local c, s = math.cos(math.rad(a)), math.sin(math.rad(a))
			add("ball", tx + c * 1, h + 0.12, z - s * 1, 2.2, 0.16, 0.55, a, if i % 2 == 0 then 0x3f7f4b else 0x2f6b45, "leaf")
			add("ball", tx + c * 2, h - 0.35, z - s * 2, 1.3, 0.14, 0.42, a, 0x37754a, "leaf")
		end
	end)
end

local function sunset(): Venue
	local add, list, things = builder()
	add("box", 0, -0.22, 0, 34, 0.3, 40, 0, 0xd9b48a, "concrete") -- terrace
	add("box", 0, -0.7, 0, 60, 0.8, 70, 0, 0xe3bd8c, "matte") -- beach
	-- low white wall with openings, hedges
	for _, s in { -1, 1 } do
		add("box", s * 16.5, 0.45, 0, 0.4, 0.9, 38, 0, 0xf7efe4, "matte")
		add("box", s * 16.5, 1.15, 0, 0.9, 0.7, 36, 0, 0x4a8a52, "leaf")
	end
	add("box", 0, 0.45, 19.5, 33, 0.9, 0.4, 0, 0xf7efe4, "matte")
	-- the clubhouse behind the player
	add("box", 0, 2, 25, 20, 4, 6, 0, 0xf7efe4, "matte")
	add("box", 0, 4.15, 25, 21.4, 0.3, 7.4, 0, 0xc6603c, "matte")
	for i = -3, 3 do
		add("box", i * 2.7, 1.5, 21.95, 1.6, 2.4, 0.08, 0, 0xffd9a0, "glow")
		add("box", i * 2.7, 2.78, 21.9, 1.9, 0.14, 0.2, 0, 0xc6603c, "matte")
	end
	-- umbrellas and tables at the sides
	for _, p in { { 12.6, -9 }, { 12.9, -2 }, { 12.6, 6 }, { -12.6, 9 }, { -12.9, 1.5 } } do
		local cloth = if p[2] > 0 then 0xe4572e else 0xf2b544
		prop("umbrella", p[1], 0, p[2], p[2] * 20, 1, cloth, function()
			add("cyl", p[1], 1.2, p[2], 0.08, 2.4, 0.08, 0, 0xf7efe4, "metal")
			add("cone", p[1], 2.55, p[2], 2.9, 0.75, 2.9, 0, cloth, "fabric")
			add("cyl", p[1], 0.4, p[2], 0.9, 0.8, 0.9, 0, 0xb98452, "wood")
		end)
		for _, e in { -1, 1 } do prop("chair", p[1] + e * 0.95, 0, p[2] + 0.2, e * 90 + 6, 1, 0x1c8cc7, function() add("cyl", p[1] + e * 0.95, 0.24, p[2] + 0.2, 0.42, 0.48, 0.42, 0, 0x1c8cc7, "fabric") end) end
	end
	for _, p in { { -14.8, -15, 7.6 }, { -11, -18, 9 }, { 13.6, -17, 8.4 }, { 15.2, -11.5, 7 }, { 9, -20, 10 }, { -15.2, 13, 7.4 }, { 14.8, 13.5, 8 } } do palm(add, p[1], p[2], p[3]) end
	-- headland and sailing boats
	add("ball", -95, -4, -150, 130, 34, 60, 0, 0x9a5f63, "matte"); add("ball", -40, -5, -185, 90, 24, 50, 0, 0xb0706a, "matte"); add("ball", 120, -5, -170, 110, 26, 50, 0, 0xa8686a, "matte")
	for _, p in { { 22, -95 }, { 38, -120 }, { -18, -110 } } do
		prop("boat", p[1], -0.5, p[2], p[1] * 9 % 40, 1, 0xf7efe4, function() add("ball", p[1], -0.2, p[2], 5, 1.1, 1.7, 0, 0xf7efe4, "matte"); add("cone", p[1] + 0.3, 3.4, p[2], 2.8, 6.4, 0.2, 0, 0xfff4e2, "matte") end)
	end
	floodlights(add, 6.6, 6.4, 0x2b3440)
	bench(add, 7.4, 0, 90, 0xb98452); bench(add, -7.4, 3, 90, 0xb98452)
	return { id = "sunset", shapes = list, props = things, turf = rgb(0x2a7fb8), floor = rgb(0xcfa67c), frame = rgb(0x23384a), sky = rgb(0x5a6fb0), horizon = rgb(0xffb37a), sunAt = { -0.55, 0.3, -0.85 }, sun = rgb(0xffbf86), sunPower = 2.6, fill = 1.15, haze = 0.0022,
		clock = 17.7, lamps = {}, indoor = false, crowd = 0, sea = true }
end

local function rooftop(): Venue
	local add, list, things = builder()
	add("box", 0, -0.35, 0, 30, 0.6, 32, 0, 0x4a4f63, "concrete")
	add("box", 0, -30.6, 0, 30, 60, 32, 0, 0x39405a, "concrete")
	for i = -7, 7 do add("box", i * 2, -0.04, 12.6, 1.94, 0.06, 6.6, 0, if i % 2 == 0 then 0x9c6b45 else 0xa87650, "wood") end
	-- parapet with a glass rail and a warm light line
	for _, s in { -1, 1 } do
		add("box", s * 14.8, 0.3, 0, 0.4, 0.7, 32, 0, 0x5b6178, "concrete"); add("box", s * 14.6, 0.7, 0, 0.05, 0.05, 31, 0, 0xffb765, "glow")
		add("box", 0, 0.3, s * 15.8, 30, 0.7, 0.4, 0, 0x5b6178, "concrete"); add("box", 0, 0.7, s * 15.6, 29, 0.05, 0.05, 0, 0xffb765, "glow")
	end
	-- strings of bulbs
	for _, x in { -11, 11 } do
		for i = 0, 1 do add("cyl", x, 1.9, -13 + i * 26, 0.09, 3.8, 0.09, 0, 0x2b3440, "metal") end
		for i = 0, 18 do
			local t = i / 18
			add("ball", x, 3.75 - 1.1 * 4 * t * (1 - t), -13 + 26 * t, 0.16, 0.2, 0.16, 0, 0xffd38a, "glow")
		end
		prop("cable", x, 3.85, 0, 0, 1, 0x20263c)
	end
	-- seats, bar, plant boxes, vents
	for _, z in { 11, 14 } do
		for _, x in { -8, -4.6, 4.6, 8 } do sofa(add, x, 0, z, 2.6, 0, 0x7a3f6d) end
	end
	for _, x in { -6.3, 6.3 } do low(add, x, 12.6, 0xf6efe2) end
	for i = -1, 1 do stool(add, i * 1.2, 13.3, 0xff6f61); prop("glassware", i * 1.1, 1.18, 14.4, 0, 1, 0xffb765) end
	add("box", 0, 0.55, 14.4, 4, 1.1, 0.9, 0, 0xa87650, "wood"); add("box", 0, 1.14, 14.4, 4.2, 0.07, 1.1, 0, 0x20263c, "matte"); add("box", 0, 0.4, 13.93, 3.8, 0.05, 0.04, 0, 0xff6f61, "glow")
	for _, p in { { 13, -10 }, { -13, -6 }, { 13, 5 }, { -13, 8 } } do add("box", p[1], 0.35, p[2], 1.4, 0.7, 3.4, 0, 0x2f364e, "concrete"); for i = -1, 1 do prop("shrub", p[1], 0.62, p[2] + i, i * 77 + p[2] * 20, 1, 0x3f8a62, function() add("ball", p[1], 0.95, p[2] + i, 1.2, 0.8, 1.2, 0, if i == 0 then 0x3f8a62 else 0x2f7550, "leaf") end) end end
	for _, p in { { -11, -13.4 }, { 10.5, -13.6 } } do prop("vent", p[1], 0, p[2], 0, 1, 0x6d748c, function() add("box", p[1], 0.7, p[2], 2.4, 1.4, 1.6, 0, 0x6d748c, "metal"); add("cyl", p[1], 1.5, p[2], 1, 0.16, 1, 0, 0x4a4f63, "metal") end) end
	-- the city: rings of towers with lit window bands
	rng = 91
	for ring = 0, 2 do
		local count = 14 + ring * 6
		for i = 0, count - 1 do
			local a = (i + 0.35 * r()) / count * 2 * math.pi
			local far = 48 + ring * 38 + r() * 14
			local w, d, h = 11 + r() * 9, 11 + r() * 9, 38 + r() * (30 + ring * 26)
			local x, z, yaw = math.cos(a) * far, math.sin(a) * far, math.floor(r() * 4) * 15
			local shade = ({ 0x2c3252, 0x343a5e, 0x272d4a, 0x3d4168 })[math.floor(r() * 4) + 1]
			add("box", x, h / 2 - 34, z, w, h, d, yaw, shade, "city")
			if r() < 0.4 then add("box", x, h - 34 + 1.4, z, w * 0.45, 2.8, d * 0.45, yaw, shade, "matte") end
			if r() < 0.25 then add("cyl", x, h - 34 + 5, z, 0.3, 8, 0.3, 0, 0x8b90ad, "metal"); add("ball", x, h - 34 + 9.2, z, 0.7, 0.7, 0.7, 0, 0xff5147, "glow") end
		end
	end
	floodlights(add, 6.6, 6.2, 0x20263c)
	bench(add, 7.4, 0, 90, 0xa87650); bench(add, -7.4, -3, 90, 0xa87650)
	return { id = "rooftop", shapes = list, props = things, turf = rgb(0x6a3fa0), floor = rgb(0x4d5268), frame = rgb(0x141a2e), sky = rgb(0x141a40), horizon = rgb(0xd76b78), sunAt = { 0.5, 0.75, 0.25 }, sun = rgb(0xffe9cf), sunPower = 1.7, fill = 1.05, haze = 0.0035,
		clock = 18.6, lamps = { { -5.7, 6.1, -6 }, { -5.7, 6.1, 6 }, { 5.7, 6.1, -6 }, { 5.7, 6.1, 6 } }, indoor = false, crowd = 0, sea = false }
end

local function arena(): Venue
	local add, list, things = builder()
	rng = 33
	local crowd = 0
	local shirts = { 0xe4572e, 0xf2b544, 0x1c8cc7, 0xf6efe2, 0x2fa67a, 0xd64f7a, 0x7a5fd0 }
	-- stands on the two long sides and behind both ends
	local function stand(x: number, z: number, along: string, length: number, rows: number, dir: number)
		for row = 0, rows - 1 do
			local out, y = row * 0.95, 0.5 + row * 0.5
			local px, pz = if along == "z" then x + dir * out else x, if along == "z" then z else z + dir * out
			add("box", px, y / 2, pz, if along == "z" then 0.95 else length, y, if along == "z" then length else 0.95, 0, if row % 2 == 0 then 0x1c2a48 else 0x213255, "concrete")
			local n = math.floor(length / 0.85)
			for i = 0, n - 1 do
				local at = -length / 2 + 0.5 + i * 0.85
				local sx, sz = if along == "z" then px else x + at, if along == "z" then z + at else pz
				local face = if along == "z" then dir * 90 else (if dir > 0 then 0 else 180)
				if math.abs(at) % 7 > 0.7 then prop("seat", sx, y, sz, face, 1, if row % 2 == 0 then 0x1c5aa8 else 0x18498c) end
				if r() < 0.8 and math.abs(at) % 7 > 0.7 then
					crowd += 1
					add("person", sx, y, sz, 0.42, 0.95 + r() * 0.15, 0.3, face, shirts[math.floor(r() * 7) + 1], "crowd")
				end
			end
		end
	end
	stand(9.6, 0, "z", 26, 6, 1); stand(-9.6, 0, "z", 26, 6, -1); stand(0, -14.4, "x", 16, 5, -1); stand(0, 14.4, "x", 16, 5, 1)
	-- boards round the court: moving light, no brands
	for _, s in { -1, 1 } do
		add("box", s * 8.7, 0.45, 0, 0.16, 0.9, 25, 0, 0x0f1c38, "matte"); add("box", s * 8.6, 0.45, 0, 0.04, 0.62, 24.6, 0, 0xe4572e, "board")
		add("box", 0, 0.45, s * 13.5, 15, 0.9, 0.16, 0, 0x0f1c38, "matte"); add("box", 0, 0.45, s * 13.4, 14.6, 0.62, 0.04, 0, 0xe4572e, "board")
	end
	-- truss with spotlights
	for _, s in { -1, 1 } do
		add("box", s * 6.2, 9.4, 0, 0.35, 0.35, 26, 0, 0x39465f, "metal"); add("box", 0, 9.4, s * 12.8, 12.8, 0.35, 0.35, 0, 0x39465f, "metal")
		for i = -3, 3 do
			prop("spot", s * 6.2, 9.2, i * 3.6, if s > 0 then 90 else -90, 1, 0x20263c, function() add("box", s * 6.2, 9.12, i * 3.6, 0.6, 0.22, 0.6, 0, 0xffffff, "glow") end)
		end
		for i = -1, 1, 2 do
			prop("speaker", s * 6.2, 9, i * 12.6, if i > 0 then 0 else 180, 1, 0x0f1525)
			prop("tvcamera", s * 7.6, 0, i * 11.6, s * (90 - i * 45), 1, 0x20263c, function() add("box", s * 7.6, 1.4, i * 11.6, 0.35, 0.35, 0.6, s * i * 45, 0x20263c, "metal"); add("cyl", s * 7.6, 0.6, i * 11.6, 0.1, 1.2, 0.1, 0, 0x20263c, "metal") end)
		end
	end
	-- the big cube with the score, dark hall behind
	add("box", 0, 10.9, 0, 4.4, 2, 4.4, 0, 0x101a30, "metal")
	for _, s in { -1, 1 } do add("box", s * 2.23, 10.9, 0, 0.04, 1.7, 4.1, 0, 0x1c8cc7, "board"); add("box", 0, 10.9, s * 2.23, 4.1, 1.7, 0.04, 0, 0x1c8cc7, "board") end
	for _, s in { -1, 1 } do add("box", s * 24, 7, 0, 0.4, 15, 56, 0, 0x0c1530, "matte"); add("box", 0, 7, s * 27, 48, 15, 0.4, 0, 0x0c1530, "matte") end
	add("box", 0, 14.4, 0, 48, 0.3, 54, 0, 0x0a1128, "matte")
	for i = 0, 5 do add("box", -23.7, 9.6, -15 + i * 6, 0.1, 4.6, 1.5, 0, if i % 2 == 0 then 0xe4572e else 0xf2b544, "fabric"); add("box", 23.7, 9.6, -15 + i * 6, 0.1, 4.6, 1.5, 0, if i % 2 == 0 then 0x1c8cc7 else 0xf6efe2, "fabric") end
	prop("umpire", -7.8, 0, 0, -90, 1, 0x1c8cc7, function() add("box", -7.8, 1.5, 0, 0.6, 0.1, 0.6, 0, 0x1c8cc7, "fabric"); for _, a in { -0.25, 0.25 } do for _, b in { -0.25, 0.25 } do add("cyl", -7.8 + a, 0.75, b, 0.05, 1.5, 0.05, 0, 0xb9c4cc, "metal") end end end)
	bench(add, 7.3, 2.6, 90, 0x1c8cc7); bench(add, 7.3, -2.6, 90, 0xe4572e)
	return { id = "arena", shapes = list, props = things, turf = rgb(0x1766b0), floor = rgb(0x22345c), frame = rgb(0x3d5088), sky = rgb(0x0a1128), horizon = rgb(0x16224a), sunAt = { 0.15, 1, 0.2 }, sun = rgb(0xffffff), sunPower = 2.3, fill = 1, haze = 0.0015,
		clock = 0, lamps = { { -6.2, 9, -7 }, { -6.2, 9, 7 }, { 6.2, 9, -7 }, { 6.2, 9, 7 } }, indoor = true, crowd = crowd, sea = false }
end

Venues.order = { "club", "sunset", "rooftop", "arena" }
local made: { [string]: Venue } = {}
function Venues.get(want: any): Venue
	local id = if want == "sunset" or want == "rooftop" or want == "arena" then want else "club"
	if not made[id] then
		made[id] = if id == "sunset" then sunset() elseif id == "rooftop" then rooftop() elseif id == "arena" then arena() else club()
	end
	return made[id]
end

return Venues
