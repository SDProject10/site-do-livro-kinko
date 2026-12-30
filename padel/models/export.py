"""The finished arenas, props, players and crowd as normal files for other programs: python models/export.py [name]
Reads what worlds.py, props.py and people.py made (web/models/*.json) and writes models/out/<name>.glb. Paint and baked light are in the corner colours."""
import base64, json, os, sys
from array import array
import bpy, build
from build import B, OUT, material
WEB = os.path.join(build.HERE, "..", "web", "models")
def bits(kind, text): return array(kind, base64.b64decode(text))
def add(name, m, col):
    p, k = bits("h", m["pos"]), m["scale"]; n = len(p) // 3; ix = bits("H" if n < 65536 else "I", m["index"])
    me = bpy.data.meshes.new(name); me.from_pydata([B((p[i * 3] * k, p[i * 3 + 1] * k, p[i * 3 + 2] * k)) for i in range(n)], [], [tuple(ix[i:i + 3]) for i in range(0, len(ix), 3) if len(set(ix[i:i + 3])) == 3])
    layer = me.color_attributes.new("Color", "BYTE_COLOR", "POINT")
    for i in range(n): layer.data[i].color_srgb = (*col(i), 1)
    for f in me.polygons: f.use_smooth = True
    q = bits("b", m["nor"]); me.normals_split_custom_set_from_vertices([B((q[i * 3] / 127, q[i * 3 + 1] / 127, q[i * 3 + 2] / 127)) for i in range(n)])
    ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob); me.materials.append(material(m.get("material", "body"))); return ob
def save(name): bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, name + ".glb"), export_format="GLB", export_yup=True, export_vertex_color="ACTIVE", export_all_vertex_colors=True, export_animations=False); print(name, len(bpy.data.objects), "objects", flush=True)
def load(n): return json.load(open(os.path.join(WEB, n + ".json")))
def arena(n):
    d = load("world_" + n)
    for i, m in enumerate(d["meshes"]):
        c, l = bits("B", m["color"]), bits("B", m["light"]); glow = m["material"] == "glow"
        add(f"{n}_{m['material']}_{i}", m, lambda i: tuple(min(1, c[i * 3 + q] / 255 * (1 if glow else (.3 + .7 * min(1.2, (l[i * 3 + q] / 255) ** 2 * d["range"] * 1.6)) ** .45)) for q in range(3)))
def props():
    for i, m in enumerate(load("props")["meshes"]):
        c, h = bits("B", m["color"]), m["channels"]; add(f"{m['name']}_{m['material']}", m, lambda i: tuple(c[i * h + q] / 255 for q in range(3)))
SKIN = [(.85, .62, .47), (.11, .55, .78), (.95, .95, .95), (.08, .12, .2), (.95, .95, .95), (.92, .93, .95), (.85, 1, .24), (.2, .12, .08), (.02, .02, .02), (.95, .95, .93), (.7, .35, .3), (.9, .35, .2), (.35, .2, .1)]
FAN = [(.85, .62, .47), (.11, .55, .78), (.14, .19, .29), (.2, .12, .08), (.8, .8, .8)]
def bodies(n, paint):
    for i, m in enumerate(load(n)["parts"]):
        f = bits("B", m["info"]); add(m.get("name", f"fan_{i}"), m, lambda i: tuple(x * (.55 + .45 * f[i * 4 + 1] / 255) for x in paint[min(f[i * 4], len(paint) - 1)]))
jobs = {**{"arena_" + n if n != "arena" else "arena_tournament": (lambda n=n: arena(n)) for n in ("club", "sunset", "rooftop", "arena")}, "props": props, "people": lambda: bodies("people", SKIN), "crowd": lambda: bodies("crowd", FAN)}
for n, job in jobs.items():
    if len(sys.argv) < 2 or sys.argv[1] == n: build.clear(); job(); save(n)
