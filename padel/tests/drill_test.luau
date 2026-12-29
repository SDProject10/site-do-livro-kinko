--!strict
-- Every drill is played by a robot that stands on the ring and lets go at the right moment. If the robot cannot pass it, nobody can.
local T = require("./kit")
local Coach, Drills, Match, Swing, BallSim, Walk = require("../src/shared/Coach"), require("../src/shared/Drills"), require("../src/shared/Match"), require("../src/shared/Swing"), require("../src/shared/BallSim"), require("../src/shared/Walk")
local HOLD = { bajada = 0.6, bandeja = 0.2, vibora = 0.68, smash = 0.95, dropvolley = 0.1, chiquita = 0.2 }
return function()
	for _, d in Drills.list do
		local seat = Match.seat(2, { human = true })
		local c = Coach.new(seat, 4242)
		Coach.start(c, d.id, true)
		local done, names, words = nil, {}, {}
		local spot: any, think = nil, 0
		for _ = 1, 60 * 200 do
			local dt = 1 / 60
			local m = c.m
			think -= dt
			if c.state == "live" and m.ball and think <= 0 then
				think = 0.1
				spot = if d.kind == "read" then c.want else Swing.meet(m.ball, seat.pos, 1, m.flight, 1, Coach.mode(c))
			elseif c.state == "walk" then spot = c.want
			elseif c.state ~= "live" and d.group ~= "head" then spot = vector.create(d.stand[1], 0, d.stand[2]) end
			if c.state == "ask" and c.clock > 1 then for i, o in c.question.options do if o == c.question.scene.best then Coach.answer(c, i); break end end end
			if spot and c.state ~= "serve" then
				local gap = spot - seat.pos
				local far = vector.magnitude(gap)
				if far > 0.02 then local go = gap * math.min(1, 5 * dt / far); seat.pos = Walk.step(seat.pos, go.x, go.z, 1, 0.45) end
			end
			if m.stage == "ready" then Match.press(m, 2)
			elseif m.stage == "drop" and m.flight.bounces == 1 and m.ball.vel.y < 0.8 then Match.swing(m, 2, { charge = 0.4, aimX = if c.right then -0.8 else 0.8, aimZ = 0.5, touch = true })
			elseif m.stage == "live" and m.ref and m.ref.hitter == -1 and not seat.hit and d.kind ~= "read" then
				local plan = Swing.plan(m.ball, seat.pos, 1, m.flight, m.ref.serving, 1, 1)
				local _, left = Swing.meet(m.ball, seat.pos, 1, m.flight, 1, Coach.mode(c))
				if plan and math.abs(plan.timing) < 0.3 and left < 0.3 then
					Match.swing(m, 2, { charge = HOLD[d.id] or 0.4, aimX = if d.id == "volley" then 0.7 elseif d.id == "smash" then 0.9 else 0.2, aimZ = 0.6, lob = d.id == "lob", touch = d.id == "chiquita" or d.id == "dropvolley" })
				end
			end
			Coach.step(c, dt)
			for _, e in Coach.drain(c) do
				if e.kind == "done" then done = e elseif e.kind == "judge" then words[e.word] = (words[e.word] or 0) + 1 elseif e.kind == "hit" and e.by == 2 then names[e.name] = (names[e.name] or 0) + 1 end
			end
			if done then break end
		end
		local s = ""
		for k, n in names do s ..= k .. " " .. n .. " " end
		s ..= "| "
		for k, n in words do s ..= k .. " " .. n .. " " end
		if d.balls == 0 then T.check(d.id .. " can be played", c.best >= 5 or c.good >= 5, "good " .. c.good .. " best " .. c.best .. " " .. s)
		else T.check(d.id .. ": a robot earns two stars or more", done ~= nil and done.stars >= 2, if done then done.score .. "/" .. done.max .. "  " .. s else "never ended " .. s) end
	end
end
