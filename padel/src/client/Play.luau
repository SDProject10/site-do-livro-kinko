--!strict
-- One session on court: a drill on this device, a match that the server runs, watching others, or the bots playing behind the menu.
-- Reads the controls, moves you, follows the ball with your eyes, and draws. The sport itself is in the shared modules.
local Space = require("./Space")
local Audio = require("./Audio")
local Controls = require("./Controls")
local Person = require("./Person")
local World = require("./World")
local Film = require("./Film")
local lib = Space.lib
local Cinema = lib("Cinema")
local Config, Match, Mirror, Coach, Score, Brain, Swing, Walk, CameraMath, Racket = lib("Config"), lib("Match"), lib("Mirror"), lib("Coach"), lib("Score"), lib("Brain"), lib("Swing"), lib("Walk"), lib("CameraMath"), lib("Racket")
local P, STEP, S = Config.Player, Config.Sim.step, Space.S
local v = vector.create

local Play: any = {
	kind = "none", -- "none", "demo", "drill", "match", "watch"
	m = nil, coach = nil, me = nil, paused = true, settings = {}, on = {}, send = function(_: any) end, move = function(_: number, _: number, _: number) end,
	aimX = 0, aimZ = 0.55, calm = 0, reset = 0, vx = 0, vz = 0, rate = 0, time = 0, orbit = 0, blind = false,
	clock = function(): number return workspace:GetServerTimeNow() end,
}
local people: { [number]: any } = {}
local view: any = { yaw = 0, pitch = -0.06, yv = 0, pv = 0, body = 0, freeX = 0, freeY = -0.06, eye = Vector3.new(0, -9, 0), bob = 0 }
local plan: any = { spot = nil, tick = 0, side = 1, over = false, wait = 0, launch = -1 }
Play.plan, Play.view, Play.people = plan, view, people
local since, sent, seenLast = 0, 0, nil
local CAMERA: any = { full_ = "Full", soft_ = "Soft", off = "Off" }

local function tell(name: string, ...: any) if Play.on[name] then Play.on[name](...) end end
local function online(): boolean return Play.m ~= nil and Play.m.mirror == true end

-- ---- hold, aim, let go
Controls.press = function(_: string)
	if Film.scene then Controls.holding = nil; Play.skip(); return end
	since = Play.time
	local m = Play.m
	if not m or Play.kind == "demo" or Play.kind == "watch" then Controls.holding = nil; return end
	if Play.coach and Play.coach.state == "ask" then Controls.holding = nil; return end
	if m.stage ~= "ready" then return end
	if online() then
		local w = Mirror.press(m, Play.clock())
		if w then Play.send(w) end
	elseif Play.coach and Play.coach.state == "serve" then Match.press(m, Play.me.id) end
end
Controls.release = function(kind: string)
	local m = Play.m
	if not m or not Play.me then return end
	local order = { charge = math.clamp((Play.time - since) / P.chargeTime, 0, 1), aimX = Play.aimX, aimZ = Play.aimZ, lob = kind == "lob", touch = kind == "touch" or Controls.soft }
	if online() then
		local w = Mirror.swing(m, order)
		if w then Play.send(w) end
	else Match.swing(m, Play.me.id, order) end
	if Play.me.hit then Play.calm = 0.12 end
	Play.reset = 0.5
end

-- on with the match: a film scene ends, and a court without other people does not wait either
function Play.skip()
	local s = Film.scene
	if s and s.t > 0.4 and s.kind ~= "win" and Play.kind == "match" then Play.send({ k = "skip" }) end
	Film.skip()
end
Film.ended = function(kind: string)
	view.eye = Vector3.new(0, -9, 0)
	tell("film", kind)
end

-- ---- the eyes: follow the ball, also when it goes behind you and comes back off the glass
local function look(dt: number, me: any, side: number, seen: any)
	local s, camera = Play.settings, workspace.CurrentCamera
	local eye = Vector3.new(me.pos.x, Person.EYE, me.pos.z)
	if (view.eye - eye).Magnitude > 1.4 then
		view.eye, view.yaw, view.body, view.yv, view.pitch, view.freeX, view.freeY = eye, 0, 0, 0, -0.06, 0, -0.06
	else view.eye = view.eye:Lerp(eye, Space.ease(dt, 30)) end
	local mode = CameraMath.modes[CAMERA[s.tracking] or "Full"]
	local gy, gp, most = 0, -0.07, mode.maxSpeed
	if mode.strength == 0 then gy, gp, most = view.freeX + (if Controls.lookBack then math.pi else 0), view.freeY, 12
	elseif Controls.lookBack then gy, most = if view.yaw < 0 then -math.pi else math.pi, 12
	elseif seen then gy, gp = CameraMath.goal(v(view.eye.X * side, view.eye.Y, view.eye.Z * side), v(seen.x * side, seen.y, seen.z * side), mode, view.yaw) end
	Play.calm = math.max(0, Play.calm - dt)
	local was = view.yaw
	if Play.calm > 0 then -- the head stays still while you hit, as coaches teach
		local k = math.exp(-dt * 12)
		view.yv *= k
		view.pv *= k
		view.yaw += view.yv * dt
		view.pitch += view.pv * dt
	else
		local t = if mode.strength == 0 then 0.02 else 0.12
		view.yaw, view.yv = CameraMath.damp(view.yaw, gy, view.yv, t, most, dt)
		view.pitch, view.pv = CameraMath.damp(view.pitch, gp, view.pv, t * 1.4, most, dt)
	end
	Play.rate = math.abs(view.yaw - was) / math.max(dt, 0.001)
	view.body += (math.clamp(CameraMath.wrap(view.yaw), -1.6, 1.6) * 0.8 - view.body) * Space.ease(dt, 10)
	local p = people[me.id]
	local bob = if s.shake == "on" and p then math.abs(math.cos(p.phase)) * 0.03 * p.pace else 0
	camera.CFrame = CFrame.new((view.eye + Vector3.new(0, bob, 0)) * S) * CFrame.fromOrientation(view.pitch, view.yaw + (if side > 0 then 0 else math.pi), 0)
	local f = tonumber(s.fov) or 80
	camera.FieldOfView = if camera.ViewportSize.X > camera.ViewportSize.Y then f * 0.9 else math.min(f + 12, 100)
end

-- ---- where to stand and when to let go
local function readBall(dt: number, me: any, side: number)
	local m = Play.m
	if not (m.ball and m.stage == "live" and m.ref and m.ref.hitter ~= side and not me.hit) then plan.spot, plan.wait = nil, 0; return end
	plan.wait -= dt
	if plan.wait > 0 and plan.launch == m.launch.id then return end
	plan.wait, plan.launch, plan.spot = 0.1, m.launch.id, nil
	local mode = if Play.coach then Coach.mode(Play.coach) else "any"
	if mode ~= "any" then
		local spot, t = Swing.meet(m.ball, me.pos, side, m.flight, me.hand, mode)
		if spot then plan.spot, plan.tick, plan.side, plan.over = spot, m.tick + t / STEP, 1, mode == "air"; return end
	end
	if not m.drill then
		if m.ref.serving and Score.receiver(m.score) ~= me.id then return end
		for _, x in Brain.mates(m, me.pair) do if x ~= me and x.brain.plan then return end end -- the partner has it
	end
	local o = Brain.option(m, me, side, m.ref.serving)
	if o then plan.spot, plan.tick, plan.side, plan.over = o.spot, o.tick, if (o.pos.x - o.spot.x) * side * me.hand >= 0 then 1 else -1, o.over end
end

-- ---- starting and stopping
local function clearPeople()
	for id, p in people do p:remove(); people[id] = nil end
end
function Play.stop()
	Play.kind, Play.m, Play.coach, Play.me = "none", nil, nil, nil
	plan.spot = nil
	Film.reset()
	clearPeople()
	World.clear()
	World.ball(nil, true)
	Controls.drop()
end
-- new clothes for everybody: the next frame makes the bodies again
function Play.redress() if not (Film.scene and Film.scene.kind == "replay") then clearPeople() end end
local function fresh() view.eye = Vector3.new(0, -9, 0); Play.aimX, Play.aimZ = 0, 0.55 end

function Play.demo()
	Play.stop()
	local seats, seed = {}, math.random(1, 2000000000)
	for i = 1, 4 do
		local racket: any = table.clone(Racket.standard)
		racket.shape, racket.colour, racket.second = ({ "round", "teardrop", "diamond", "round" })[i], ({ "sea", "lime", "coral", "grape" })[i], ({ "snow", "ink", "snow", "gold" })[i]
		seats[i] = Match.seat(i, { level = 3, style = Brain.styleOrder[i], name = "", look = { face = (seed + i * 3) % 8 + 1, racket = racket } })
	end
	Play.kind, Play.me = "demo", seats[1]
	Play.m = Match.new({ seats = seats, format = "short", seed = seed, strict = true, first = 1 })
	Match.start(Play.m)
	Play.orbit = math.random(0, 3) * 13
end

-- kit: { racket, assisted, hand }
function Play.drill(id: string, kit: any)
	Play.stop()
	local me = Match.seat(2, { human = true, hand = kit.hand, assisted = kit.assisted, name = "", feel = Racket.feel(kit.racket), look = { racket = kit.racket, face = 1 } })
	me.user = kit.user
	Play.me, Play.kind = me, "drill"
	Play.coach = Coach.new(me, math.random(1, 2000000000))
	Coach.start(Play.coach, id, kit.assisted)
	Play.m = Play.coach.m
	World.trail(kit.racket.trail)
	fresh()
	local z = Play.coach.drill.zone
	if #z > 0 then
		local x, far, w, d = (z[1] + z[2]) / 2, -(z[3] + z[4]) / 2, z[2] - z[1], z[4] - z[3]
		World.zone(1, x, far, w, d)
		if z[1] > -5 then World.zone(2, -x, far, w, d) end
	end
end

-- state: from the server. user: 0 to watch
function Play.online(state: any, user: number, kit: any)
	Play.stop()
	Play.m = Mirror.new(state, user, Play.clock())
	Play.me = Match.find(Play.m, Play.m.me)
	Play.kind = if user == 0 then "watch" else "match"
	if kit then World.trail(kit.racket.trail) end
	fresh()
	Film.tape = Cinema.tape()
	local opening = state.opening or 0
	if Film.on and opening > 3 and Play.kind == "match" then Film.begin("intro", { t = Cinema.INTRO - opening }) end
end

function Play.receive(list: { any })
	if online() then
		Mirror.receive(Play.m, list, Play.clock())
		if Play.kind == "match" then Play.me = Match.find(Play.m, Play.m.me) end
	end
end
function Play.near(list: { number }) if online() then Mirror.near(Play.m, list) end end

-- ---- what happened: sounds, sparks, words
local LIME, WHITE, SAND = Color3.fromRGB(216, 255, 62), Color3.new(1, 1, 1), Color3.fromRGB(242, 223, 180)
local GREAT = { x3 = true, x4 = true, contrapared = true, recovery = true }
local function events(list: { any })
	local m, me = Play.m, Play.me
	local quiet = Play.kind == "demo"
	local mine = if Play.kind == "match" or Play.kind == "drill" then me and me.id else -1
	local loud = if quiet then 0.22 else 1
	for _, e in list do
		if e.kind == "hit" and Film.tape and not Film.scene then Cinema.hit(Film.tape, e.by, e.pos) end
		if e.kind == "point" and e.replay and not quiet then
			Film.mood = e.pair
			if Film.on then Film.again = Cinema.HOLD end
		elseif e.kind == "place" then Film.mood = nil end
		if e.kind == "swing" then
			local p = people[e.by]
			local time = e.time / m.pace
			if p then p:swing(e.name, time, e.pos, e.side) end
			if e.time > 0.02 then task.delay(math.max(0, time - 0.13), Audio.play, "whoosh", 0.22 * loud, e.pos) end
			if e.by == mine then Play.calm = math.min(0.3, time + 0.1) end
		elseif e.kind == "whiff" then
			if people[e.by] then people[e.by]:whiff() end
			Audio.play("whoosh", 0.35 * loud)
			if e.by == mine then tell("whiff") end
		elseif e.kind == "launch" then
			World.cut()
			if e.by == 0 then Audio.play("drop", 0.8, e.pos) end
		elseif e.kind == "hit" then
			local k = e.speed
			Audio.play(if k > 20 then "hit3" elseif k > 11 then "hit2" else "hit1", loud * math.clamp(0.35 + k / 32, 0.35, 1), e.pos, 0.97 + math.random() * 0.06)
			if math.abs(e.timing) > 0.85 or e.stretch > 0.9 then Audio.play("frame", 0.35 * loud, e.pos) end
			local to = workspace.CurrentCamera.CFrame.Position - Space.toWorld(e.pos)
			World.ring(e.pos, { x = to.X, y = to.Y, z = to.Z }, if math.abs(e.timing) < 0.3 then LIME else WHITE, 0.12 + k * 0.012, 0.25)
			if e.by == mine then Controls.knock(math.clamp(k / 30, 0.2, 0.9)); tell("hit", e) end
		elseif e.kind == "touch" then
			local k = math.clamp(e.speed / 13, 0, 1)
			if e.surface == "turf" or e.surface == "floor" then
				Audio.play("bounce" .. math.random(1, 3), loud * (0.15 + k * 0.8), e.pos, 0.96 + math.random() * 0.08)
				if e.speed > 2 then World.puff(e.pos, SAND, 5, 0.5 + k, 0.014); World.ring(e.pos, e.normal, WHITE, 0.16 + k * 0.12, 0.35) end
			elseif e.surface == "glass" then
				Audio.play("glass" .. math.random(1, 2), loud * (0.25 + k * 0.8), e.pos)
				World.ring(e.pos, e.normal, Color3.fromRGB(191, 243, 255), 0.3 + k * 0.5, 0.5)
			elseif e.surface == "mesh" then
				Audio.play("mesh", loud * (0.25 + k * 0.7), e.pos)
				World.ring(e.pos, e.normal, Color3.fromRGB(213, 221, 228), 0.25, 0.3)
			else Audio.play("net", loud * (0.3 + k * 0.6), e.pos) end
		else
			if e.kind == "point" and World.id == "arena" then
				local great = e.shots >= 8 or GREAT[e.name or ""] == true
				Audio.play(if great then "cheer" else "clap", loud * (if great then 0.8 else 0.45))
				World.cheer(if great then 1 else 0.55)
			elseif e.kind == "match" and quiet then task.delay(2.5, function() if Play.kind == "demo" then Play.demo() end end) end
			if not quiet then tell(e.kind, e) end
		end
	end
end

-- the sounds and sparks of a replay: slower and deeper
local function replayed(list: { any }, m: any)
	for _, e in list do
		if e.kind == "launch" then World.cut()
		elseif e.kind == "hit" then
			Audio.play(if e.speed > 20 then "hit3" else "hit2", 0.8, e.pos, 0.62)
			World.puff(e.pos, LIME, 9, 1.4, 0.012)
		elseif e.kind == "touch" and e.speed > 2 then
			local glass = e.surface == "glass"
			Audio.play(if glass then "glass1" elseif e.surface == "mesh" then "mesh" else "bounce1", 0.5, e.pos, 0.66)
			World.ring(e.pos, e.normal, if glass then Color3.fromRGB(191, 243, 255) else WHITE, 0.45, 0.6)
			if e.surface == "turf" then World.puff(e.pos, SAND, 14, 1.4, 0.014) end
		end
	end
end

-- ---- every frame
local function run(dt: number)
	local m, me, c = Play.m, Play.me, Play.coach
	local side = Match.sideOf(m, me.pair)
	local aim = Controls.takeLook(dt)
	Play.aimX, Play.aimZ = math.clamp(Play.aimX + aim.X, -1, 1), math.clamp(Play.aimZ - aim.Y, 0, 1)
	view.freeX -= aim.X * 0.9
	view.freeY = math.clamp(view.freeY - aim.Y * 0.9, -1.1, 1.1)
	local x, z = Controls.wish()
	local serving = (m.stage == "ready" or m.stage == "drop") and Score.server(m.score) == me.id
	local walk = if Film.scene then false elseif c then c.state ~= "serve" and c.state ~= "ask" else not serving and m.stage ~= "choose" and m.stage ~= "over"
	local dx, dz = x * side, z * side
	-- assisted: with no input your feet drift towards the ring, so a beginner can start with the timing alone
	if math.abs(x) + math.abs(z) < 0.05 and me.assisted and plan.spot and walk and m.stage == "live" and (not c or c.drill.group ~= "head") then
		local gx, gz = plan.spot.x - me.pos.x, plan.spot.z - me.pos.z
		local d = math.sqrt(gx * gx + gz * gz)
		local k = math.min(1, d * 2.5) * (if c then 0.6 else 0.82)
		if d > 0.08 then dx, dz = gx / d * k, gz / d * k end
	end
	local k = math.min(1, dt * 13)
	Play.vx += (dx - Play.vx) * k
	Play.vz += (dz - Play.vz) * k
	if not walk then Play.vx, Play.vz = 0, 0 end
	if walk then
		local speed = P.speed * me.feel.reach * (if me.hit then 0.35 else 1)
		me.pos = Walk.step(me.pos, Play.vx * speed * dt, Play.vz * speed * dt, side, if m.stage == "live" and not me.assisted then 0.2 else 0.4)
	end
	if Play.reset > 0 and not Controls.holding then
		Play.reset -= dt
		if Play.reset <= 0 then Play.aimX *= 0.3; Play.aimZ = 0.55 end
	end
	if online() then
		sent += dt
		if sent > 0.05 then sent = 0; Play.move(me.pos.x, me.pos.z, m.n) end
	end
end

local function others(s: any, p: any, side: number, seen: any, dt: number): (number, any)
	local m, base = Play.m, if side > 0 then 0 else math.pi
	local b = seen or v(0, 0, 0)
	local want = math.clamp(CameraMath.wrap(math.atan2(-(b.x - s.pos.x), -(b.z - s.pos.z)) - base), -1.5, 1.5) * 0.75
	p.face += (want - p.face) * math.min(1, dt * 7)
	local pl, prep = s.brain.plan, nil
	if pl and pl.tick and m.ref and m.ref.hitter ~= side and m.stage == "live" then
		local left = (pl.tick - m.tick) * STEP / m.pace
		if left < 0.6 then
			local across = if (pl.pos.x - pl.spot.x) * side * s.hand >= 0 then 1 else -1
			prep = { amount = math.clamp(1 - left / 0.6, 0.05, 0.62), side = across, name = if pl.over then "bandeja" elseif across > 0 then "forehand" else "backhand" }
		end
	end
	return base + p.face, prep
end

function Play.frame(dt: number)
	Play.time += dt
	World.step(dt)
	if Play.kind == "none" or not Play.m then return end
	local demo = Play.kind == "demo" or Play.kind == "watch"
	local going = not Play.paused or demo or online()
	local ours = Play.kind == "match" or Play.kind == "drill"
	if ours and not Play.me then return end
	if ours and going and not Play.paused and not Play.m.paused then run(dt) end
	local news: { any }? = nil
	if going then
		if Play.coach then
			Coach.step(Play.coach, dt)
			Play.m = Play.coach.m
			events(Coach.drain(Play.coach))
		elseif online() then
			Mirror.step(Play.m, dt, Play.clock())
			news = Match.drain(Play.m)
			events(news :: { any })
		else
			Match.step(Play.m, dt)
			events(Match.drain(Play.m))
		end
	end
	local m, me, c = Play.m, Play.me, Play.coach -- an event may have ended the session
	if not m then return end
	local side = if me then Match.sideOf(m, me.pair) else 1
	local seen = if m.mirror then Mirror.seen(m) else Match.seen(m)
	local hidden = c ~= nil and c.hidden and not c.judged
	if seen and not hidden then seenLast = seen end
	local eye = if hidden then seenLast else seen
	if ours and going then readBall(dt, me, side) end

	-- film: a great point comes back in slow motion, seen from the other side
	if Film.again > 0 and not Film.scene and not m.paused then
		Film.again -= dt
		if Film.again <= 0 and m.stage == "dead" and Film.tape then
			local r = Cinema.start(Film.tape)
			if r then Film.begin("replay", { r = r }) end
		end
	end
	if Film.scene and Film.scene.kind == "replay" then
		for _, p in people do p:reveal(true) end
		World.clear()
		local ball, list = Film.replay(dt, m, people)
		World.ball(ball, false)
		replayed(list, m)
		Play.charge, Play.where = 0, ""
		return
	end
	local filming = Play.kind ~= "demo" and Film.step(dt, World.id, m, me)
	local row: any = if Film.tape and not Film.scene and going and not m.paused then { ball = seen, who = {}, ev = {} } else nil
	if row and news then for _, e in news do if e.kind == "swing" or e.kind == "hit" or e.kind == "touch" or e.kind == "launch" then table.insert(row.ev, e) end end end

	for _, s in m.seats do
		local p = people[s.id]
		if not p or p.seat ~= s then
			if p then p:remove() end
			p = Person.new(s, ours and s == me)
			people[s.id] = p
		end
		local ss = Match.sideOf(m, s.pair)
		local yaw, prep = 0, nil
		p:reveal(filming)
		if p.own then
			yaw = view.body + (if ss > 0 then 0 else math.pi)
			local h = Controls.holding
			if h then prep = { amount = math.clamp((Play.time - since) / P.chargeTime, 0.05, 1), side = if plan.spot then plan.side else 1, name = if h == "lob" then "lob" elseif plan.over then "bandeja" elseif h == "touch" or Controls.soft then "chiquita" elseif plan.side < 0 then "backhand" else "forehand" } end
		else yaw, prep = others(s, p, ss, seen, dt) end
		local at, gaze = s.pos, eye
		if Play.kind == "match" or Play.kind == "watch" then
			local x, y, act, to = Film.stand(m, s, yaw)
			at, yaw = x, y
			if act then prep = act end
			if to then gaze = to end
		end
		if row then row.who[s.id] = { pos = at, yaw = yaw, prep = prep } end
		p:update(dt, at, yaw, s.hand, prep, gaze)
		if p.stepped > 0 and going then Audio.play("step" .. math.random(1, 3), (if p.own then 0.16 else 0.1) * (if demo then 0.3 else 1) * math.clamp(p.stepped / 4, 0.3, 1), if p.own then nil else v(s.pos.x, 0, s.pos.z)) end
	end
	for id, p in people do
		local here = false
		for _, s in m.seats do if s == p.seat then here = true end end
		if not here then p:remove(); people[id] = nil end
	end
	World.ball(seen, hidden)
	if row then Cinema.record(Film.tape, dt, row) end

	local marks = World.marks
	marks.stand.Visible, marks.stand2.Visible, marks.aim.Visible, marks.dot.Visible, marks.ghost.Visible = false, false, false, false, false
	if demo then
		Play.orbit += dt
		if Play.kind == "demo" then Film.menu(Play.orbit) elseif not filming then Film.aim((Cinema.menu(math.sin(Play.orbit * 0.08) * 6 + 6.5))) end
		return
	end
	if filming then Play.charge, Play.where = 0, ""; return end
	local follow = m.stage == "live" or m.stage == "drop" or (c and (c.state == "ask" or c.state == "walk")) or (m.stage == "dead" and (m.wait or 9) > 1.6)
	look(dt, me, side, if follow then eye else nil)
	if me.assisted and Play.settings.cue ~= "off" and plan.spot and not (c and c.drill.kind == "read") then
		local left = (plan.tick - m.tick) * STEP - P.swingLead
		local gx, gz = me.pos.x - plan.spot.x, me.pos.z - plan.spot.z
		World.mark("stand", plan.spot.x, plan.spot.z, nil, if math.abs(left) < 0.09 then WHITE elseif gx * gx + gz * gz < 0.3 then LIME else Color3.fromRGB(255, 176, 58))
		if left < 1.2 and left > -0.1 then World.mark("stand2", plan.spot.x, plan.spot.z, 0.37 + math.clamp(left, 0, 1.2) * 0.85) end
	end
	if me.assisted and Controls.holding and m.stage ~= "ready" then
		local soft = Controls.holding == "touch" or Controls.soft
		local px, pz
		if m.stage == "drop" then
			local out = (if Score.fromRight(m.score) then -1 else 1) * side
			px, pz = out * (0.6 + 3.8 * math.clamp(0.5 + Play.aimX * side * out * 0.5, 0, 1)), -side * math.clamp(5.2 + (Play.aimZ - 0.5) * 1.6, 3.5, 6.5)
		else px, pz = Play.aimX * 4.3 * side, -side * math.clamp(if soft then 1.6 + Play.aimZ * 2.6 else 7.4 + (Play.aimZ - 0.5) * 4, 1.2, 9.3) end
		World.mark("aim", px, pz)
		World.mark("dot", px, pz)
	end
	if c and c.ghost and not (c.state == "rest" and c.drill.kind == "decide") then World.mark("ghost", c.ghost.spot.x, c.ghost.spot.z) end
	Play.charge = if Controls.holding then math.clamp((Play.time - since) / P.chargeTime, 0, 1) else 0
	Play.where = ""
	if seen and not hidden and m.stage == "live" then
		local camera = workspace.CurrentCamera
		local at, inside = camera:WorldToViewportPoint(Space.toWorld(seen))
		if not inside then
			local here = camera.CFrame:PointToObjectSpace(Space.toWorld(seen))
			if here.Z > 0 or at.X < 0 or at.X > camera.ViewportSize.X then Play.where = if here.X > 0 then "r" else "l" end
		end
	end
end

return Play
