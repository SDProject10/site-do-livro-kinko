--!strict
-- Points, games, sets, who serves, who receives, and when to change ends. FIP rules, plus short formats.
export type Format = { games: number, lead: number, tieAt: number, sets: number, tieTo: number, lastSet: number }
-- games to win a set, lead needed, tie-break at n-n, sets to win, tie-break target, lastSet > 0: deciding set is a tie-break to n
export type State = {
	format: string, deuce: string,
	points: { number }, games: { number }, sets: { number }, -- per pair
	history: { { number } }, -- finished sets, {games1, games2}
	order: { number }, turn: number, -- serving order (seats) and whose turn it is
	advantages: number, -- advantages already lost in this game (Star Point)
	tie: boolean, tieTo: number,
	flipped: boolean, -- pair 1 plays on the far side
	right: boolean?, -- side chosen by the receiving pair for a deciding point
	winner: number,
}
export type Event = { kind: string, pair: number }

local Score = {}

Score.formats = {
	full = { games = 6, lead = 2, tieAt = 6, sets = 2, tieTo = 7, lastSet = 0 },
	fullSuper = { games = 6, lead = 2, tieAt = 6, sets = 2, tieTo = 7, lastSet = 10 },
	set = { games = 6, lead = 2, tieAt = 6, sets = 1, tieTo = 7, lastSet = 0 },
	short = { games = 3, lead = 1, tieAt = 99, sets = 1, tieTo = 7, lastSet = 0 },
	tiebreak = { games = 1, lead = 1, tieAt = 0, sets = 1, tieTo = 7, lastSet = 0 },
} :: { [string]: Format }
Score.order = { "tiebreak", "short", "set", "fullSuper", "full" }
Score.deuces = { "star", "golden", "advantage" }

local function pairOf(seat: number): number return if seat <= 2 then 1 else 2 end

function Score.new(format: string, deuce: string, first: number): State
	-- first: pair that serves first. Partners alternate, pairs alternate.
	local order = if first == 1 then { 2, 4, 1, 3 } else { 4, 2, 3, 1 }
	local f = Score.formats[format]
	return {
		format = format, deuce = deuce, points = { 0, 0 }, games = { 0, 0 }, sets = { 0, 0 }, history = {}, order = order, turn = 1,
		advantages = 0, tie = f.tieAt == 0, tieTo = f.tieTo, flipped = false, right = nil, winner = 0,
	}
end

function Score.server(s: State): number
	local at = s.turn
	if s.tie then at += (s.points[1] + s.points[2] + 1) // 2 end -- one serve, then two each
	return s.order[(at - 1) % 4 + 1]
end

-- one deciding point? Golden: at the first deuce. Star: at the third deuce, after two lost advantages.
function Score.deciding(s: State): boolean
	if s.tie or s.points[1] < 3 or s.points[1] ~= s.points[2] then return false end
	return s.deuce == "golden" or (s.deuce == "star" and s.advantages >= 2)
end

function Score.fromRight(s: State): boolean
	if Score.deciding(s) and s.right ~= nil then return s.right == true end
	return (s.points[1] + s.points[2]) % 2 == 0
end

-- seats 1 and 3 cover the left of their half, 2 and 4 the right. The serve goes diagonally: right to right.
function Score.receiver(s: State): number
	local base = if pairOf(Score.server(s)) == 1 then 2 else 0
	return base + (if Score.fromRight(s) then 2 else 1)
end

function Score.choose(s: State, right: boolean) s.right = right end

local function newGame(s: State)
	s.points[1], s.points[2] = 0, 0
	s.advantages, s.right = 0, nil
	s.turn = s.turn % 4 + 1
end

local function winGame(s: State, pair: number, out: { Event })
	local f = Score.formats[s.format]
	local wasTie = s.tie
	s.games[pair] += 1
	table.insert(out, { kind = "game", pair = pair })
	newGame(s)
	s.tie = false
	local mine, theirs = s.games[pair], s.games[3 - pair]
	local odd = (mine + theirs) % 2 == 1
	if wasTie or (mine >= f.games and mine - theirs >= f.lead) then
		table.insert(s.history, { s.games[1], s.games[2] })
		s.sets[pair] += 1
		table.insert(out, { kind = "set", pair = pair })
		if s.sets[pair] >= f.sets then
			s.winner = pair
			table.insert(out, { kind = "match", pair = pair })
			return
		end
		s.games[1], s.games[2] = 0, 0
		if f.lastSet > 0 and s.sets[1] == f.sets - 1 and s.sets[2] == f.sets - 1 then s.tie, s.tieTo = true, f.lastSet end
	elseif mine == f.tieAt and theirs == f.tieAt then
		s.tie, s.tieTo = true, f.tieTo
	end
	if odd then
		s.flipped = not s.flipped
		table.insert(out, { kind = "ends", pair = 0 })
	end
end

-- A pair wins a point. Returns what changed, in order.
function Score.point(s: State, pair: number): { Event }
	local out: { Event } = {}
	if s.winner ~= 0 then return out end
	local deciding = Score.deciding(s)
	s.points[pair] += 1
	local mine, theirs = s.points[pair], s.points[3 - pair]
	table.insert(out, { kind = "point", pair = pair })
	if s.tie then
		if mine >= s.tieTo and mine - theirs >= 2 then
			winGame(s, pair, out)
		elseif (mine + theirs) % 6 == 0 then
			s.flipped = not s.flipped
			table.insert(out, { kind = "ends", pair = 0 })
		end
		return out
	end
	if deciding or (mine >= 4 and mine - theirs >= 2) then
		winGame(s, pair, out)
	elseif mine >= 4 and mine == theirs then
		s.advantages += 1 -- an advantage was lost
		s.points[1], s.points[2] = 3, 3
	end
	return out
end

-- What the scoreboard shows for the game in play
function Score.call(s: State): (string, string)
	if s.tie then return tostring(s.points[1]), tostring(s.points[2]) end
	local names = { "0", "15", "30", "40" }
	local a, b = s.points[1], s.points[2]
	if a > 3 then return "AD", "40" end
	if b > 3 then return "40", "AD" end
	return names[a + 1], names[b + 1]
end

-- one point from the match? Used for the crowd and for tension in the bots.
function Score.matchPoint(s: State): number
	for pair = 1, 2 do
		local t = Score.copy(s)
		for _, e in Score.point(t, pair) do
			if e.kind == "match" then return pair end
		end
	end
	return 0
end

function Score.copy(s: State): State
	local history: { { number } } = {}
	for _, h in s.history do table.insert(history, { h[1], h[2] }) end
	return {
		format = s.format, deuce = s.deuce, points = { s.points[1], s.points[2] }, games = { s.games[1], s.games[2] }, sets = { s.sets[1], s.sets[2] }, history = history,
		order = s.order, turn = s.turn, advantages = s.advantages, tie = s.tie, tieTo = s.tieTo, flipped = s.flipped, right = s.right, winner = s.winner,
	}
end

return Score
