--!strict
--!native
-- The bots. They read the same flight the player sees, choose who takes the ball and where to meet it (often after the glass),
-- and play the point like padel: hold the net, lob to take it back, be patient, finish only what is easy.
local Config = require("./Config")
local BallSim = require("./BallSim")
local Referee = require("./Referee")
local Score = require("./Score")
local Walk = require("./Walk")
local STEP = BallSim.STEP
local C, P = Config.Court, Config.Player

export type Level = { react: number, speed: number, timing: number, aim: number, spot: number, smart: number, power: number }
local Brain = {}
-- 1 beginner, 2 club, 3 advanced, 4 pro
Brain.levels = {
	{ react = 0.42, speed = 3.7, timing = 1.8, aim = 0.55, spot = 0.3, smart = 0.3, power = 0.8 },
	{ react = 0.3, speed = 4.4, timing = 1.25, aim = 0.34, spot = 0.18, smart = 0.6, power = 0.88 },
	{ react = 0.22, speed = 5, timing = 0.85, aim = 0.2, spot = 0.1, smart = 0.85, power = 0.94 },
	{ react = 0.15, speed = 5.6, timing = 0.55, aim = 0.12, spot = 0.05, smart = 1, power = 0.98 },
} :: { Level }
-- lob: how often a lob is chosen. smash: appetite for the big overhead. volley: wish to take it early. glass: wish to let it pass. pace: how hard.
Brain.styles = {
	patient = { lob = 0.12, smash = 0.12, volley = 0, glass = 0.45, pace = -0.15 },
	net = { lob = 0, smash = 0.3, volley = 0.55, glass = 0, pace = 0 },
	smasher = { lob = -0.15, smash = 0.85, volley = 0.2, glass = 0.1, pace = 0.2 },
	lobber = { lob = 0.34, smash = 0.18, volley = 0, glass = 0.3, pace = -0.1 },
} :: { [string]: { lob: number, smash: number, volley: number, glass: number, pace: number } }
Brain.styleOrder = { "patient", "net", "smasher", "lobber" }

local function noise(m: any, Match: any): number -- bell shaped, about -1.7 .. 1.7
	return (Match.random(m) + Match.random(m) + Match.random(m) - 1.5) * 1.35
end

-- The flight that is coming, sampled every 4 ticks. Worked out once per launch and shared by all bots.
function Brain.path(m: any): any
	if m.path then return m.path end
	local l = m.launch
	local b = BallSim.new(l.pos, l.vel, l.spin)
	local ref = if l.ref then Referee.copy(l.ref) else nil
	local points: { any } = {}
	local bounces, since, back, wall, result = 0, 9, false, false, nil :: any
	for t = 1, 1080 do
		local hits: { BallSim.Contact } = {}
		BallSim.step(b, STEP, hits)
		since += STEP
		for _, c in hits do
			if c.name == "Ground" then
				bounces += 1
				since = 0
				back, wall = false, false
			elseif c.surface == "glass" or c.surface == "mesh" then
				if math.abs(c.normal.z) > 0.5 then back = true else wall = true end
			end
			if ref and not result then result = Referee.ball(ref, c) end
		end
		if result then break end
		if t % 4 == 0 then table.insert(points, { tick = t, pos = b.pos, vz = b.vel.z, vy = b.vel.y, bounces = bounces, since = since, back = back, wall = wall }) end
	end
	m.path = { points = points, result = result }
	return m.path
end

local function speedOf(s: any): number
	return (if s.human then P.speed else Brain.levels[s.level].speed) * s.feel.reach
end

-- The best moment and place for this player to meet the ball
function Brain.option(m: any, s: any, side: number, serving: boolean): any
	local best: any, bestCost = nil, math.huge
	local style, react = Brain.styles[s.style], if s.human then 0.2 else Brain.levels[s.level].react
	local atNet, speed = s.pos.z * side < 4.6, speedOf(s)
	local path = Brain.path(m)
	for _, p in path.points do
		local y, z = p.pos.y, p.pos.z * side
		local t = (p.tick - m.tick) * STEP
		if t > 0.05 and z > 0.12 and y > 0.28 and y < P.reachHigh - 0.12 and (p.bounces == 1 or (p.bounces == 0 and not serving)) then
			local over = y > P.overhead
			local out = math.abs(p.pos.x) > C.halfWidth + 0.2
			if not (over and p.vy > 0.5) and not (out and (not m.outside or s.level < 3)) and z < C.halfLength + 0.1 then
				for _, hand in { 1, -1 } do
					if not over or hand == 1 then
						local gap = (if over then P.overheadSide else P.idealSide) * hand * s.hand * side
						local x, sz = p.pos.x - gap, z + 0.2
						if not out then x = math.clamp(x, -4.7, 4.7); sz = math.clamp(sz, 0.5, 9.65) end
						local spot = vector.create(x, 0, sz * side)
						local miss = vector.magnitude(vector.create(x - (p.pos.x - gap), 0, (sz - z - 0.2)))
						if miss < 0.45 then
							local way = vector.magnitude(spot - s.pos)
							if out then way = math.abs(s.pos.z - side * 0.6) + math.abs(spot.z - side * 0.6) + math.abs(spot.x - s.pos.x) end
							local slack = t / m.pace - react - way / speed
							local cost = way * 0.12 + t * 0.12 + miss + (if hand < 0 then 0.12 else 0) + (if slack < 0 then -slack * 9 elseif slack < 0.15 then (0.15 - slack) * 2 else 0)
							cost += if over then math.abs(y - 2.4) * 0.5 + 0.5 else math.abs(y - 1) * 0.6
							if p.bounces == 0 then
								cost += (if atNet then -0.75 else 0.95) - style.volley * (if atNet then 1 else 0.6)
								if over and z < 6.8 then cost -= 0.25 end
							else
								if p.since < 0.2 then cost += 0.5 end
								if p.back or p.wall then cost -= 0.2 + style.glass
								elseif z > 6.5 then cost += 0.25 end
							end
							if out then cost += 1.2 end
							if cost < bestCost then
								bestCost = cost
								best = { tick = p.tick, spot = spot, pos = p.pos, cost = cost, slack = slack, bounced = p.bounces > 0, over = over, back = p.back, wall = p.wall, out = out }
							end
						end
					end
				end
			end
		end
	end
	return best
end

local function mates(m: any, pair: number): { any }
	local list = {}
	for _, s in m.seats do if s.pair == pair then table.insert(list, s) end end
	return list
end
Brain.mates = mates

local DEEP = { lob = true, serveFlat = true, serveSlice = true, chiquita = true, contrapared = false }
local OVER = { bandeja = true, vibora = true, rulo = true, smash = true, kick = true, x3 = true, x4 = true, volley = true, block = true, drop = true, counterDrop = true, bajada = true }

-- Called at every launch: both pairs decide where to be
function Brain.launched(m: any, by: any, name: string, Match: any)
	local hitters = if by then by.pair else 0
	local hitSide = if by then Match.sideOf(m, by.pair) else m.ref.hitter
	local stay = false
	for _, pair in if hitters == 1 then { 2, 1 } else { 1, 2 } do -- the pair that must answer goes first
		local side = Match.sideOf(m, pair)
		local team = mates(m, pair)
		if #team > 0 then
			if side == hitSide then
				if by then
					local theirs, n = 0, 0
					for _, s in m.seats do if s.pair ~= pair then theirs += math.abs(s.pos.z); n += 1 end end
					local free = n == 0 or theirs / n > 5.4 -- they are not at the net: go and take it
					local up = not stay and (DEEP[name] == true or OVER[name] == true or free)
					for _, s in team do s.push = up; s.brain.plan = nil end
				end
			else
				local serving = m.ref.serving
				local result = Brain.path(m).result
				local leave = result ~= nil and result.winner == side
				local pick: any, take: any = nil, nil
				for _, s in team do
					local allowed = not serving or m.drill or Score.receiver(m.score) == s.id
					local o = if allowed then Brain.option(m, s, side, serving) else nil
					s.brain.plan = nil
					if o then
						local cost = o.cost + (if s.human then -0.35 else 0)
						-- the middle belongs to the forehand of the left player
						if (o.pos.x * side < 0) == s.left then cost -= 0.12 end
						if not take or cost < take.score then o.score = cost; pick, take = s, o end
					end
				end
				if leave and pick and not pick.human and Match.random(m) < Brain.levels[pick.level].smart then pick, take = nil, nil end
				if pick and not pick.human then
					local l = Brain.levels[pick.level]
					pick.brain.plan = take
					pick.brain.wait = l.react
					pick.brain.lead = math.floor((P.swingLead + noise(m, Match) * l.timing * P.swingWindow) / STEP)
					pick.brain.off = vector.create(noise(m, Match) * l.spot, 0, noise(m, Match) * l.spot * 0.6)
				end
				if take then
					local up = take.spot.z * side < 4.8
					for _, s in team do s.push = up end
					-- a lob that is met in the air did not win the net: its hitters stay back
					if name == "lob" and not take.bounced then
						for _, x in m.seats do if x.pair ~= pair then x.push = false end end
						stay = true
					end
				end
				for _, s in team do if s ~= pick then s.brain.wait = if s.human then 0 else Brain.levels[s.level].react end end
			end
		end
	end
end

-- What to do with the ball: the tactical part
function Brain.decide(m: any, s: any, o: any, Match: any): any
	local side, style, l = Match.sideOf(m, s.pair), Brain.styles[s.style], Brain.levels[s.level]
	local function r(): number return Match.random(m) end
	local far, n, sum = 0, 0, 0
	for _, x in m.seats do
		if x.pair ~= s.pair then far += math.abs(x.pos.z); sum += x.pos.x * side; n += 1 end
	end
	local depth, middle = if n > 0 then far / n else 7.5, if n > 0 then sum / n else 0
	local theyHoldNet = depth < 4.8
	local z, y = o.spot.z * side, o.pos.y
	local order = { charge = 0.45 + style.pace, aimX = 0, aimZ = 0.75, lob = false, touch = false }
	local corner = (if middle > 0.4 then -1 elseif middle < -0.4 then 1 elseif r() < 0.5 then -1 else 1) * (0.55 + 0.3 * r())
	local late = o.slack < 0.05
	if o.over and not s.coach then
		order.aimX = corner
		local easy = (if z < 2.6 then 0.5 elseif z < 3.6 then 0.22 else 0.02) * l.smart
		local appetite = style.smash * (if z < 3.4 then 0.9 elseif z < 4.6 then 0.4 else 0.1) + easy
		if not late and r() < appetite then
			order.charge = 1
			if r() < 0.5 then order.aimX = 0.15 * (if r() < 0.5 then -1 else 1) else order.aimX = 0.95 * (if corner < 0 then -1 else 1) end
		elseif r() < 0.3 * l.smart then order.charge = 0.68; order.aimZ = 0.7 -- vibora
		elseif r() < 0.12 * l.smart then order.touch = true; order.aimX = 0.9 * (if corner < 0 then -1 else 1) -- rulo
		else order.charge = 0.25; order.aimZ = 0.85 end -- bandeja
	elseif s.coach then
		-- the training partner: an easy ball towards the player
		for _, x in m.seats do if x.pair ~= s.pair then order.aimX = x.pos.x * side / 4.3 * 0.7 + (r() - 0.5) * 0.7 end end
		order.charge = 0.15 + 0.15 * r(); order.aimZ = 0.35 + 0.4 * r()
	elseif not o.bounced then
		order.aimX = corner
		if y < 0.75 then order.charge = 0.2; order.aimX *= 0.5; order.aimZ = 0.6
		elseif z < 3.5 and depth > 6 and r() < 0.12 * l.smart then order.touch = true; order.charge = 0.1 -- drop volley
		else order.charge = 0.5 + 0.5 * math.clamp(y - 0.9, 0, 1) + style.pace; order.aimZ = 0.85 end
	elseif z < 4.2 and y > 0.5 then
		order.touch = r() < 0.4 * l.smart; order.charge = 0.3; order.aimX = corner
	else
		local lob = (if theyHoldNet then 0.2 else 0.04) + style.lob + (if late then 0.25 else 0)
		if o.back and y > 1.3 and not late and r() < 0.55 + style.pace then
			order.charge = 0.6 + 0.3 * r(); order.aimX = if theyHoldNet then corner * 0.6 else corner -- bajada
		elseif r() < lob then
			order.lob = true; order.charge = 0.3 + 0.5 * r(); order.aimX = corner * 0.8; order.aimZ = 0.7
		elseif theyHoldNet and y < 1.15 and r() < 0.3 * l.smart then
			order.touch = true; order.charge = 0.2; order.aimX = corner * 0.5; order.aimZ = 0.5 -- chiquita to the feet
		else
			order.aimX = if theyHoldNet then corner * 0.45 else corner
			order.aimZ = if theyHoldNet then 0.45 else 0.85
			order.charge = math.clamp(0.4 + style.pace + 0.2 * r(), 0.15, 0.9)
		end
	end
	order.aimX = math.clamp(order.aimX + noise(m, Match) * l.aim, -1, 1)
	order.aimZ = math.clamp(order.aimZ + noise(m, Match) * l.aim, 0, 1)
	order.charge = math.clamp(order.charge, 0, 1)
	return order
end

local function serve(m: any, s: any, dt: number, Match: any)
	local b = s.brain
	b.count = (b.count or 0) + dt
	if m.stage == "ready" then
		if b.count > 1.1 then b.count = 0; Match.press(m, s.id) end
	elseif m.stage == "drop" and not s.hit and m.flight.bounces == 1 and m.ball.vel.y < 0.9 then
		local l, second = Brain.levels[s.level], m.attempt == 2
		-- professionals aim about two serves in three at the side glass
		local glass = Match.random(m) < 0.65
		local side = Match.sideOf(m, s.pair)
		local box = (if Score.fromRight(m.score) then -1 else 1) * side
		local wide = if glass then 0.75 else -0.65
		Match.swing(m, s.id, {
			charge = (if second then 0.3 else 0.5) + Match.random(m) * 0.25, aimX = wide * box * side + noise(m, Match) * l.aim, aimZ = 0.55 + noise(m, Match) * l.aim * 1.6,
			lob = false, touch = Match.random(m) < 0.65,
		})
	end
end

function Brain.think(m: any, s: any, dt: number, Match: any)
	local side, b = Match.sideOf(m, s.pair), s.brain
	if not m.drill and Score.server(m.score) == s.id and (m.stage == "ready" or m.stage == "drop") then
		s.run = 0
		return serve(m, s, dt, Match)
	end
	local goal = s.pos
	if m.stage == "live" then
		b.wait = (b.wait or 0) - dt
		local plan = b.plan
		if plan and m.ref.hitter ~= side then
			goal = plan.spot + b.off
			if not s.hit and s.busy <= 0 and m.tick >= plan.tick - b.lead then
				Match.swing(m, s.id, Brain.decide(m, s, plan, Match))
				b.plan = nil
			end
		else
			-- cover: the pair moves together, forward or back, and slides towards the ball
			local up = s.push
			for _, x in m.seats do if x.pair == s.pair and x.human and x.id ~= s.id then up = x.pos.z * side < 5 end end
			local home = Match.home(m, s, if up then 2.5 + (if s.style == "smasher" then 0.4 else 0) else 7.3)
			local pull = if m.ball then math.clamp(m.ball.pos.x, -4, 4) * 0.22 else 0
			goal = vector.create(math.clamp(home.x + pull, -4.4, 4.4), 0, home.z)
		end
		if s.hit then goal = s.pos
		elseif m.ball and m.tick > 20 then -- a ball at the body loses the point: step out of its way
			local p, v = m.ball.pos, m.ball.vel
			local rx, rz, sp = s.pos.x - p.x, s.pos.z - p.z, math.sqrt(v.x * v.x + v.z * v.z)
			if p.y < 2.1 and sp > 1 then
				local ahead, wide = (rx * v.x + rz * v.z) / sp, (rx * v.z - rz * v.x) / sp
				if ahead > 0 and ahead < sp * 0.45 and math.abs(wide) < 0.5 then
					local e = if wide < 0 then -1 else 1
					goal = s.pos + vector.create(v.z / sp * e, 0, -v.x / sp * e) * 0.8
				end
			end
		end
		if b.wait > 0 and plan then goal = s.pos end
	elseif m.stage ~= "dead" then return end
	if Walk.isOut(s.pos) or Walk.isOut(goal) then goal = Walk.route(s.pos, goal, side) end
	local gap = goal - s.pos
	local far = vector.magnitude(gap)
	local want = if far < 0.03 then 0 else math.min(speedOf(s), far * 9)
	s.run += math.clamp(want - s.run, -22 * dt, 14 * dt)
	if far > 1e-3 and s.run > 0.02 then
		local go = gap * (math.min(s.run * dt, far) / far)
		s.pos = Walk.step(s.pos, go.x, go.z, side, 0.45)
	end
end

return Brain
