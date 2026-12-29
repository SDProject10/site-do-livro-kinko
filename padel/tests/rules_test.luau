-- One test per rule. Each line names the rule it proves.
local T = require("./kit")
local Referee, Score, BallSim = require("../src/shared/Referee"), require("../src/shared/Score"), require("../src/shared/BallSim")
local v = vector.create
local function is(name, verdict, kind, winner, reason)
	T.check(name, verdict ~= nil and verdict.kind == kind and verdict.winner == winner and verdict.reason == reason, if verdict then verdict.kind .. " " .. verdict.winner .. " " .. verdict.reason else "nothing")
end
local function none(name, verdict) T.check(name, verdict == nil, verdict and verdict.reason) end
local function turf(x, z) return { surface = "turf", name = "Ground", pos = v(x, 0.03, z) } end
local function floor(x, z) return { surface = "floor", name = "Ground", pos = v(x, 0.03, z) } end
local function glass(x, z) return { surface = "glass", name = "Glass", pos = v(x, 1, z) } end
local function mesh(x, z) return { surface = "mesh", name = "Mesh", pos = v(x, 1, z) } end
local tape, net = { surface = "tape", name = "Net", pos = v(0, 0.9, -0.01) }, { surface = "net", name = "Net", pos = v(0, 0.5, 0.01) }
-- plays a list of touches; returns the first verdict
local function run(s, ...) for _, c in { ... } do local r = Referee.ball(s, c) if r then return r end end return nil end

return function()
T.group("Rules: the serve")
-- the server is on +z, serving from the right: the box is x < 0, z < 0
local function S() return Referee.serve(1, true, true) end
local ok, me = v(1.6, 0.8, 7.2), v(1.6, 0, 7.4)
local function legal(ball, n, p, right) return Referee.strikeServe(ball, n, p, 1, right ~= false, 1.0) end
none("legal serve", legal(ok, 1, me) and { reason = legal(ok, 1, me) } or nil)
T.check("the ball must bounce before it is hit", legal(ok, 0, me) == "serveNoBounce")
T.check("it may bounce only once", legal(ok, 2, me) == "serveTwice")
T.check("hit at or below the waist", legal(v(1.6, 1.2, 7.2), 1, me) == "serveHigh")
T.check("one foot behind the service line is enough", legal(v(1.6, 0.8, 7.2), 1, v(1.6, 0, 6.8)) == nil)
T.check("both feet over the service line is a fault", legal(ok, 1, v(1.6, 0, 6.6)) == "serveFoot")
T.check("the ball may not cross the service line before the hit", legal(v(1.6, 0.8, 6.9), 1, me) == "serveCross")
T.check("ball and server stay on their side of the centre line", legal(v(-0.1, 0.8, 7.2), 1, me) == "serveCentre" and legal(ok, 1, v(-0.3, 0, 7.4)) == "serveCentre")
none("diagonal box is good", run(S(), turf(-2, -5)))
is("the wrong box is a fault", run(S(), turf(2, -5)), "fault", 0, "serveOut")
is("past the service line is a fault", run(S(), turf(-2, -7.4)), "fault", 0, "serveOut")
none("a serve on the line is in", run(S(), turf(-2, -6.98)))
none("a serve on the centre line is in", run(S(), turf(0.04, -5)))
is("a serve that lands on your own side is a fault", run(S(), turf(1, 2)), "fault", 0, "serveShort")
is("a serve into the net is a fault", run(S(), net), "fault", 0, "serveNet")
is("a serve that meets a wall first is a fault", run(S(), glass(-5, -6)), "fault", 0, "serveWall")
none("after the bounce the glass is good", run(S(), turf(-2, -6), glass(-5, -8)))
is("after the bounce the mesh is a fault", run(S(), turf(-4, -5), mesh(-5, -5.5)), "fault", 0, "serveMesh")
is("glass and then mesh is still a fault", run(S(), turf(-4, -6), glass(-5, -7), mesh(-5, -5)), "fault", 0, "serveMesh")
is("an untouched serve is a point", run(S(), turf(-2, -6), glass(-3, -10), turf(-3, -7)), "point", 1, "ace")
is("net and good box: serve again", run(S(), tape, turf(-2, -5), turf(-2, -7)), "let", 0, "let")
is("net, good box, then mesh: fault", run(S(), tape, turf(-4, -5), mesh(-5, -5.5)), "fault", 0, "serveMesh")
is("net and wrong box: fault", run(S(), tape, turf(2, -5)), "fault", 0, "serveOut")
do
	local s = S()
	is("the return may not be a volley", Referee.racket(s, -1, v(-2, 1, -5), true, false), "point", 1, "returnVolley")
	s = S(); run(s, turf(-2, -5))
	is("only the receiver may return the serve", Referee.racket(s, -1, v(-2, 1, -7), false, false), "point", 1, "wrongReceiver")
	s = S(); run(s, turf(-2, -5))
	none("the receiver returns after the bounce", Referee.racket(s, -1, v(-2, 1, -7), true, false))
	s = S(); run(s, tape, turf(-2, -5))
	is("a net serve that is returned is replayed", Referee.racket(s, -1, v(-2, 1, -7), true, false), "let", 0, "let")
	s = S(); is("a serve that hits the receiver is a point", Referee.body(s, -1), "point", 1, "body")
	s = S(); run(s, tape); is("net and then a player: serve again", Referee.body(s, -1), "let", 0, "let")
	s = S(); is("receiver not ready or play disturbed: replay", Referee.interrupted(s), "let", 0, "let")
end

T.group("Rules: the rally")
local function R() return Referee.rally(1, true) end -- the +z pair has just hit
none("bounce on their ground is good", run(R(), turf(0, -5)))
is("their glass before the ground loses the point", run(R(), glass(0, -10)), "point", -1, "wallFirst")
is("their mesh before the ground loses the point", run(R(), mesh(5, -3)), "point", -1, "wallFirst")
none("your own glass is allowed", run(R(), glass(0, 10), turf(0, -5)))
is("your own mesh is not", run(R(), mesh(5, 4)), "point", -1, "ownMesh")
is("your own ground loses the point", run(R(), turf(0, 3)), "point", -1, "ownGround")
is("into the net and down loses the point", run(R(), net, turf(0, 0.3)), "point", -1, "ownGround")
none("clipping the net in a rally is fine", run(R(), tape, turf(0, -2)))
is("landing outside loses the point", run(R(), floor(0, -12)), "point", -1, "out")
is("a second bounce wins the point", run(R(), turf(0, -5), turf(0, -8)), "point", 1, "secondBounce")
is("ground, glass, ground: only one bounce allowed", run(R(), turf(0, -7), glass(0, -10), turf(0, -8)), "point", 1, "secondBounce")
none("ground then mesh stays in play", run(R(), turf(0, -5), mesh(5, -5)))
is("in, and back over the net untouched wins", run(R(), turf(0, -7), glass(0, -10), turf(0, 2)), "point", 1, "cameBack")
is("the same when it comes back onto your glass", run(R(), turf(0, -7), glass(0, -10), glass(0, 10)), "point", 1, "cameBack")
do
	local s = R()
	none("volleys are allowed", Referee.racket(s, -1, v(0, 1, -2), false, false))
	is("hitting twice in a row loses the point", Referee.racket(s, -1, v(0, 1, -2), false, false), "point", 1, "doubleHit")
	s = R(); is("reaching over before it crosses loses the point", Referee.racket(s, -1, v(0, 1, 0.3), false, false), "point", 1, "reachOver")
	s = R(); run(s, turf(0, -6), glass(0, -10))
	none("after it bounced and came back you may reach over", Referee.racket(s, -1, v(0, 1, 0.4), false, false))
	s = R(); is("touching the net loses the point", Referee.netTouch(s, -1), "point", 1, "netTouch")
	s = R(); is("the hitters may not touch the net either", Referee.netTouch(s, 1), "point", -1, "netTouch")
	s = R(); is("the ball on your body loses the point", Referee.body(s, -1), "point", 1, "body")
	s = R(); is("hitting your own partner loses the point", Referee.body(s, 1), "point", -1, "body")
	s = R(); is("dropping the racket loses the point", Referee.droppedRacket(s, 1), "point", -1, "racketDropped")
	s = R(); is("a ball that splits is replayed", Referee.interrupted(s), "let", 0, "let")
	s = R(); run(s, turf(3, -4)); none("out of the cage after a good bounce: play on", Referee.left(s))
	none("and it may be hit from outside", Referee.racket(s, -1, v(7, 1, -4), false, true))
	s = R(); run(s, turf(3, -4)); is("outside, the second bounce ends it", run(s, floor(8, -4)), "point", 1, "outOfReach")
	s = Referee.rally(1, false); run(s, turf(3, -4)); is("without out-of-court play, leaving the cage wins the point", Referee.left(s), "point", 1, "outOfCourt")
	s = Referee.rally(1, false); run(s, turf(3, -4)); is("and nobody may hit from outside", Referee.racket(s, -1, v(7, 1, -4), false, true), "point", 1, "outsideNotAllowed")
	s = R(); run(s, turf(0, -5), turf(0, -8)); none("nothing counts after the point is over", Referee.racket(s, -1, v(0, 1, -8), false, false))
end

T.group("Rules: scoring")
local function play(s, list) local all = {} for c in string.gmatch(list, ".") do for _, e in Score.point(s, tonumber(c)) do all[e.kind] = (all[e.kind] or 0) + 1 end end return all end
local function call(s) local a, b = Score.call(s) return a .. "-" .. b end
do
	local s = Score.new("full", "advantage", 1)
	play(s, "1"); T.check("15", call(s) == "15-0"); play(s, "1"); T.check("30", call(s) == "30-0"); play(s, "12"); T.check("40", call(s) == "40-15")
	T.check("game after 40", play(s, "1").game == 1 and s.games[1] == 1 and call(s) == "0-0")
	s = Score.new("full", "advantage", 1); play(s, "111222"); T.check("deuce", call(s) == "40-40"); play(s, "1"); T.check("advantage", call(s) == "AD-40"); play(s, "2"); T.check("advantage lost: deuce again", call(s) == "40-40")
	play(s, "121212"); T.check("advantage scoring never forces a deciding point", s.games[1] == 0 and not Score.deciding(s)); T.check("two in a row win the game", play(s, "22").game == 1 and s.games[2] == 1)
	s = Score.new("full", "golden", 1); play(s, "111222"); T.check("golden point at 40-40", Score.deciding(s)); T.check("golden point ends the game", play(s, "2").game == 1)
	s = Score.new("full", "star", 1); play(s, "111222"); T.check("star point: first deuce plays on", not Score.deciding(s)); play(s, "12"); T.check("second deuce plays on", not Score.deciding(s)); play(s, "21"); T.check("third deuce is one deciding point", Score.deciding(s)); T.check("star point ends the game", play(s, "1").game == 1)
	s = Score.new("full", "star", 1); play(s, "111222"); T.check("star point: an advantage that is held wins the game", play(s, "11").game == 1)
	s = Score.new("full", "golden", 1); play(s, "111222"); local r0 = Score.receiver(s); Score.choose(s, false); T.check("the receiving pair chooses the side of a deciding point", not Score.fromRight(s) and Score.receiver(s) ~= r0)
end
local function games(s, list) for c in string.gmatch(list, ".") do play(s, string.rep(c, 4)) end end
do
	local s = Score.new("full", "advantage", 1); games(s, "111111"); T.check("six games win a set", s.sets[1] == 1)
	s = Score.new("full", "advantage", 1); games(s, "11111222221"); T.check("6-5 is not enough", s.sets[1] == 0); games(s, "1"); T.check("7-5 is", s.sets[1] == 1)
	s = Score.new("full", "advantage", 1); games(s, "111112222212"); T.check("tie-break at 6-6", s.tie and s.sets[1] == 0)
	play(s, "111111"); T.check("six points do not win a tie-break", s.tie); play(s, "1"); T.check("seven do", s.sets[1] == 1 and s.history[1][1] == 7 and s.history[1][2] == 6)
	s = Score.new("full", "advantage", 1); games(s, "111112222212"); play(s, "1212121212121"); T.check("a tie-break needs two clear points", s.tie and s.points[1] == 7 and s.points[2] == 6); play(s, "1"); T.check("8-6 wins it", s.sets[1] == 1)
	s = Score.new("full", "advantage", 1); games(s, "111111" .. "222222"); T.check("one set each plays on", s.winner == 0); games(s, "111111"); T.check("best of three sets", s.winner == 1)
	s = Score.new("fullSuper", "advantage", 1); games(s, "111111" .. "222222"); T.check("optional tie-break to 10 as third set", s.tie and s.tieTo == 10); play(s, "222222222"); T.check("nine is not enough", s.winner == 0); play(s, "2"); T.check("ten is", s.winner == 2)
	s = Score.new("short", "star", 1); games(s, "1122"); T.check("short format: 2-2 plays on", s.winner == 0); games(s, "2"); T.check("first to three games", s.winner == 2)
	s = Score.new("tiebreak", "star", 1); play(s, "1111112"); T.check("tie-break format: 6-1 plays on", s.tie and s.winner == 0); play(s, "1"); T.check("tie-break to seven", s.winner == 1)
end

T.group("Rules: who serves, where from, and changing ends")
do
	local s = Score.new("full", "advantage", 1)
	T.check("the first serve starts on the right", Score.fromRight(s)); play(s, "1"); T.check("then the left", not Score.fromRight(s)); play(s, "1"); T.check("then the right again", Score.fromRight(s))
	T.check("right serves to right, diagonally", Score.receiver(s) == 4); play(s, "1"); T.check("left serves to left", Score.receiver(s) == 3)
	s = Score.new("full", "advantage", 1); local seen, ends = {}, {}
	for i = 1, 8 do table.insert(seen, Score.server(s)); local before = s.flipped; games(s, if i % 2 == 1 then "1" else "2"); if s.flipped ~= before then table.insert(ends, i) end end
	T.check("pairs alternate, and partners alternate", table.concat(seen) == "24132413", table.concat(seen)); T.check("change ends after every odd game", table.concat(ends, ",") == "1,3,5,7", table.concat(ends, ","))
	s = Score.new("full", "advantage", 1); games(s, "111112222212"); seen, ends = {}, {}
	local first = Score.server(s)
	for i = 1, 12 do table.insert(seen, Score.server(s) .. (if Score.fromRight(s) then "R" else "L")); local before = s.flipped; play(s, if i % 2 == 1 then "1" else "2"); if s.flipped ~= before then table.insert(ends, i) end end
	T.check("tie-break: one serve from the right, then two each from the left", table.concat(seen, " ") == "2R 4L 4R 1L 1R 3L 3R 2L 2R 4L 4R 1L", table.concat(seen, " "))
	T.check("tie-break: change ends every six points", table.concat(ends, ",") == "6,12", table.concat(ends, ","))
	play(s, "11"); T.check("the pair that did not start the tie-break serves first in the next set", s.sets[1] == 1 and (Score.server(s) <= 2) ~= (first <= 2))
	s = Score.new("full", "advantage", 1); games(s, "1111222"); play(s, "111"); T.check("set after an odd number of games", s.sets[1] == 0)
	s = Score.new("full", "advantage", 1); games(s, "11111"); play(s, "111"); T.check("match point is recognised only when it is one", Score.matchPoint(s) == 0); s.sets[1] = 1; T.check("match point", Score.matchPoint(s) == 1)
end
end
