--!strict
-- One player, one ball, and a stand-in partner. In Milestone 1 all of this runs on your own device;
-- in Milestone 3 the same Shared physics moves to the server, which will then decide everything.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Shared = ReplicatedStorage:WaitForChild("Shared")
local function get(n: string): any return require(Shared:WaitForChild(n) :: ModuleScript) :: any end
local Config, BallSim, Shots, Swing, Rally, Serve, Drills, Partner = get("Config"), get("BallSim"), get("Shots"), get("Swing"), get("Rally"), get("Serve"), get("Drills"), get("Partner")
local STEP: number = Config.Sim.step
local P = Config.Player

export type Event = { kind: string, [string]: any }

local Practice = {}
Practice.__index = Practice

function Practice.new(emit: (Event) -> ()): any
	local self = {
		emit = emit, rng = Random.new(), ball = nil, rally = Rally.new(), serve = nil, serveStage = "", fromRight = true, attempt = 1,
		bounces = 0, since = 9, acc = 0, count = 0, best = 0, wait = 1.5, drill = Drills.list[1], partnerAt = vector.create(0, 0, -7), partnerTo = vector.create(0, 0, -7),
		reply = nil, hit = nil, feed = 0, assisted = true, hand = 1, last = nil, clock = 0,
	}
	return setmetatable(self, Practice)
end

local function emit(self: any, kind: string, data: { [string]: any }?)
	local e: any = data or {}
	e.kind = kind
	self.emit(e)
end

-- a new practice ball in a moment
function Practice.newBall(self: any)
	local d = self.drill
	self.ball, self.serve, self.serveStage, self.reply, self.hit = nil, nil, "", nil, nil
	self.partnerTo = vector.create(d.from[1], 0, d.from[3])
	self.feed, self.wait, self.count = 0.9, 0, 0
	emit(self, "feed", { label = d.label, hint = d.hint })
end

-- stand ready to serve; hold = drop the ball, release = hit it
function Practice.startServe(self: any)
	self.ball, self.reply, self.hit, self.feed, self.wait = nil, nil, nil, 0, 0
	self.serveStage = "ready"
	emit(self, "stance", { at = Serve.stance(1, self.fromRight), attempt = self.attempt, right = self.fromRight })
end

function Practice.launch(self: any, ball: any, side: number)
	self.ball, self.last = ball, ball.pos
	self.bounces, self.since = 0, 9
	Rally.hit(self.rally, side)
end

function Practice.press(self: any, player: any)
	if self.serveStage == "ready" then
		self.serveStage = "dropped"
		self.ball = Serve.drop(player, 1, self.hand)
		self.last, self.bounces, self.since = self.ball.pos, 0, 9
		self.rally.over = true
		emit(self, "drop")
	end
end

local function lerp(a: number, b: number, t: number): number return a + (b - a) * t end

-- intent: { player, charge 0..1, lob, slice, aimX -1..1, aimZ 0..1 }
function Practice.release(self: any, intent: any)
	if self.serveStage == "dropped" then return Practice.hitServe(self, intent) end
	if not self.ball or self.hit then return end
	if self.rally.over or self.rally.hitter ~= -1 then return end
	local plan = Swing.plan(self.ball, intent.player, 1, self.bounces, self.since, self.drill.id == "return")
	if not plan then return emit(self, "whiff") end
	local side = Swing.sideOf(plan.ball.pos.x, intent.player.x, 1, self.hand)
	plan.side = side
	local name = Shots.choose({
		height = plan.ball.pos.y, bounced = plan.bounced, sinceBounce = plan.sinceBounce, side = side, netDistance = intent.player.z,
		wantLob = intent.lob, wantSlice = intent.slice, isReturn = self.drill.id == "return" and self.count == 0, charge = intent.charge, speed = vector.magnitude(plan.ball.vel),
	})
	self.hit = { left = plan.time, plan = plan, name = name, intent = intent }
	emit(self, "swing", { time = plan.time, at = plan.ball.pos, side = side, name = name })
end

local function strike(self: any, h: any)
	local kind, i = Shots.kinds[h.name], h.intent
	local from = self.ball.pos
	local target = vector.create(i.aimX * 4.3, 0, -math.clamp(kind.depth + (i.aimZ - 0.5) * 4, 2.2, 9.3))
	local s = Shots.solve(from, target, lerp(kind.soft, kind.hard, i.charge), kind.top * (if kind.top > 0 and i.slice then 0 else 1), kind.side, kind.clear)
	local assist = if self.assisted then 0.45 else 1
	-- early pulls the ball across the body: towards the side the racket came from, reversed
	local across = self.hand * (if h.plan.side >= 0 then 1 else -1)
	local vel = Shots.miss(s.vel, kind, h.plan.timing, h.plan.stretch, i.charge, across, assist)
	Practice.launch(self, BallSim.new(from, vel, s.spin), 1)
	self.count += 1
	emit(self, "hit", { mine = true, at = from, label = kind.label, timing = h.plan.timing, power = vector.magnitude(vel) })
	self.reply = nil
	if self.drill.rally then
		local r = Partner.plan(self.ball, self.partnerAt)
		if r then self.reply = { left = r.time, spot = r.spot }; self.partnerTo = r.spot end
	end
end

function Practice.hitServe(self: any, i: any)
	local b = self.ball
	local at = i.player
	local wrong: string? = nil
	if self.bounces == 0 then wrong = "Too soon: let the ball bounce, then let go"
	elseif Swing.distance(b.pos, at) > P.reach then wrong = "Too far from the ball"
	else wrong = Serve.checkStrike(b.pos, self.bounces, at, 1, self.fromRight) end
	if wrong then
		self.serveStage = "ready"; self.ball = nil
		return emit(self, "serveAgain", { why = wrong })
	end
	local name = if i.slice then "serveSlice" else "serveFlat"
	local kind = Shots.kinds[name]
	local box = Serve.box(1, self.fromRight)
	local target = vector.create(box * lerp(0.6, 4.4, math.clamp(0.5 + i.aimX * box * 0.5, 0, 1)), 0, -math.clamp(kind.depth + (i.aimZ - 0.5) * 1.6, 3.5, 6.5))
	local s = Shots.solve(b.pos, target, lerp(kind.soft, kind.hard, if self.assisted then 0.55 else i.charge), kind.top, kind.side * self.hand, kind.clear)
	local timing = math.clamp(b.vel.y / 3.2, -1, 1) -- the top of the bounce is the best moment
	local vel = Shots.miss(s.vel, kind, timing, 0, 0.5, self.hand, if self.assisted then 0.4 else 1)
	Practice.launch(self, BallSim.new(b.pos, vel, s.spin), 1)
	self.serve, self.serveStage = Serve.begin(1, self.fromRight), "flying"
	emit(self, "swing", { time = 0.05, at = b.pos, side = 1, name = name })
	emit(self, "hit", { mine = true, at = b.pos, label = kind.label, timing = timing, power = vector.magnitude(vel) })
end

local WHY = {
	["short"] = "It did not reach the other side", ["out"] = "Out", ["back over the net"] = "It came back over the net", ["second bounce"] = "Second bounce",
	["wall before bounce"] = "Out: the wall before the ground", ["own mesh"] = "Your own mesh is not allowed", ["in"] = "In",
}

local function touched(self: any, c: any)
	emit(self, "touch", { surface = c.surface, at = c.pos, speed = c.speed, normal = c.normal })
	if c.name == "Ground" then
		self.bounces += 1; self.since = 0
	end
	if self.serve then
		local v = Serve.contact(self.serve, c)
		if v then
			emit(self, "serveResult", { verdict = v, why = self.serve.reason })
			if v == "good" then self.fromRight = not self.fromRight; self.attempt = 1
			elseif v == "fault" then
				if self.attempt == 1 then self.attempt = 2 else self.attempt = 1; self.fromRight = not self.fromRight end
			end
			self.serve = nil; self.serveStage = "done"; self.rally.over = true; self.wait = 1.6
		end
		return
	end
	local r = Rally.contact(self.rally, c)
	if r and r.over then
		self.hit = nil
		self.best = math.max(self.best, self.count)
		emit(self, "over", { won = r.winner == 1, why = WHY[r.reason] or r.reason, count = self.count, best = self.best })
		self.wait = 1.7
	end
end

local function tickOnce(self: any)
	local b = self.ball
	if b then
		self.last = b.pos
		local hits: { any } = {}
		BallSim.step(b, STEP, hits)
		self.since += STEP
		for _, c in hits do touched(self, c) end
		if self.ball and self.hit then
			self.hit.left -= STEP
			if self.hit.left <= 0 then
				local h = self.hit
				self.hit = nil
				strike(self, h)
			end
		end
		if self.ball and self.reply then
			self.reply.left -= STEP
			if self.reply.left <= 0 then
				self.reply = nil
				if not self.rally.over then
					local deep = self.rng:NextNumber() < 0.3
					local target = vector.create(self.rng:NextNumber(-3, 3), 0, if deep then 7.5 else self.rng:NextNumber(5.4, 6.8))
					local at = self.ball.pos
					Practice.launch(self, Partner.launch(at, target, if deep then 12.5 else 11, if deep then -20 else 20, 0.45), -1)
					self.partnerTo = vector.create(0, 0, -7)
					emit(self, "hit", { mine = false, at = at, power = 12 })
				end
			end
		end
	end
	local gap = self.partnerTo - self.partnerAt
	local far, go = vector.magnitude(gap), Partner.SPEED * STEP
	self.partnerAt = if far <= go then self.partnerTo else self.partnerAt + gap * (go / far)
end

function Practice.update(self: any, dt: number)
	local pace = if self.assisted then Config.Sim.assistedPace else Config.Sim.advancedPace
	self.acc = math.min(self.acc + dt * pace, 0.1)
	while self.acc >= STEP do self.acc -= STEP; tickOnce(self) end
	if self.feed > 0 then
		self.feed -= dt
		if self.feed <= 0 then
			local d, r = self.drill, self.rng
			local from = vector.create(d.from[1], d.from[2], d.from[3])
			Practice.launch(self, Partner.launch(from, vector.create(d.target[1] + r:NextNumber(-1, 1) * d.jitter[1], 0, d.target[2] + r:NextNumber(-1, 1) * d.jitter[2]), d.speed, d.top, d.clear), -1)
			emit(self, "hit", { mine = false, at = from, power = d.speed })
		end
	end
	if self.wait > 0 then
		self.wait -= dt
		if self.wait <= 0 then
			if self.serveStage == "done" then Practice.startServe(self) else Practice.newBall(self) end
		end
	end
	-- a dropped serve that is left alone goes back into the hand
	if self.serveStage == "dropped" and self.bounces > 1 then
		self.serveStage = "ready"; self.ball = nil
		emit(self, "serveAgain", { why = "The ball bounced twice: hold again to drop it" })
	end
end

-- the ball between two physics steps, so it moves smoothly at any frame rate
function Practice.seen(self: any): any?
	if not self.ball then return nil end
	return self.last + (self.ball.pos - self.last) * (self.acc / STEP)
end

return Practice
