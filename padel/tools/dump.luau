--!strict
-- Writes the court and the venues as JSON, so the Blender scripts build exactly what the game simulates: lune run tools/dump
local fs, serde = require("@lune/fs"), require("@lune/serde")
local Court, Config, Venues = require("../src/shared/Court"), require("../src/shared/Config"), require("../src/shared/Venues")
local panels = {}
for _, p in Court.panels do table.insert(panels, { name = p.name, surface = p.surface, min = { p.min.x, p.min.y, p.min.z }, max = { p.max.x, p.max.y, p.max.z } }) end
local venues: any = {}
for _, id in Venues.order do venues[id] = Venues.get(id) end
fs.writeFile("models/data.json", serde.encode("json", { panels = panels, lines = Court.lines, court = Config.Court, venues = venues }, false))
print("models/data.json written")
