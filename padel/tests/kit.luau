--!strict
local T = { pass = 0, fail = 0, name = "" }
function T.group(n: string) T.name = n; print("\n" .. n) end
function T.check(what: string, ok: boolean, note: any?)
	if ok then T.pass += 1 else T.fail += 1 end
	print((if ok then "  ok    " else "  FAIL  ") .. what .. (if note ~= nil then "  [" .. tostring(note) .. "]" else ""))
end
function T.near(what: string, got: number, want: number, by: number)
	T.check(what, math.abs(got - want) <= by, string.format("%.3f, wanted %.3f +/- %.3f", got, want, by))
end
function T.done()
	print(string.format("\n%d passed, %d failed", T.pass, T.fail))
	if T.fail > 0 then error("tests failed", 0) end
end
return T
