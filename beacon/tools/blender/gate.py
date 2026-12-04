# Second Spring: the arrival gate, slimmed (ASSETS.md "Arrival gate"). Run inside Blender:
#   g = {"__file__": p}; exec(compile(open(p).read(), p, "exec"), g)
# or windowless: blender -b --factory-startup --python bg_export.py -- gate.py second_spring_gate.glb
# The gate was made once, outside this pipeline, and came in at 78k triangles and 3.3 MB, five times the 15k landmark
# budget: almost all of it was the deep-green lettering and trim tessellated into specks (69k of its faces under a
# square centimetre); the cream panel and posts were a few hundred faces. Nothing is redrawn here: the original is kept as
# tools/blender/src/second_spring_gate_source.glb and this reduces it.
#   1. weld the corners the file had split per triangle;
#   2. merge neighbouring faces of the same colour that lie flat to one another (within FLAT degrees) into single
#      polygons: the colour border is kept exactly, so the lettering keeps its edges;
#   3. if that is still over TARGET, collapse the green toward TARGET (the cream is never collapsed, and a vertex on
#      the border between the two stays put, so the letters keep their outline against the panel);
#   4. triangulate, flat-shaded, the two colours as vertex colours (LOOK.md: no baked shade).
# Set GATE_RAW = 1 in the environment to build the original unchanged (for before/after renders).
import bpy, bmesh, math, os
from mathutils import Vector

SRC = os.path.join(os.path.dirname(os.path.abspath(__file__)), "src", "second_spring_gate_source.glb")
FLAT = 4.0        # degrees: faces this close to flat with their neighbour merge
TARGET = 5000     # triangles to aim for (9k and 5k both read the same as the original up close, even the small line)

sc = bpy.data.scenes.get("SS_Gate") or bpy.data.scenes.new("SS_Gate")
if bpy.context.window: bpy.context.window.scene = sc
for o in [o for o in bpy.data.objects if o.name.startswith(("second_spring_gate", "SecondSpringGate"))]: bpy.data.objects.remove(o, do_unlink=True)
before = set(bpy.data.objects)
bpy.ops.import_scene.gltf(filepath=SRC)
src = next(o for o in bpy.data.objects if o not in before and o.type == 'MESH')
for c in list(src.users_collection): c.objects.unlink(src)
sc.collection.objects.link(src)
src.data.transform(src.matrix_world); src.matrix_world.identity()

me0 = src.data; ca0 = me0.color_attributes[0]
def col_of(p): return tuple(round(x, 3) for x in ca0.data[p.loop_indices[0] if ca0.domain == 'CORNER' else p.vertices[0]].color[:4])
PAL = []
fcol = []
for p in me0.polygons:
    c = col_of(p)
    if c not in PAL: PAL.append(c)
    fcol.append(PAL.index(c))

bm = bmesh.new(); bm.from_mesh(me0); bm.faces.ensure_lookup_table()
ci = bm.faces.layers.int.new("ci")
for f in bm.faces: f[ci] = fcol[f.index]
raw = os.environ.get("GATE_RAW") == "1"
if not raw:
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-4)
    # merge flat same-colour neighbours (material index carries the colour, so dissolve stops at every colour border)
    for f in bm.faces: f.material_index = f[ci]
    bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(FLAT), use_dissolve_boundaries=False,
                             verts=bm.verts[:], edges=bm.edges[:], delimit={'MATERIAL'})
    bmesh.ops.dissolve_degenerate(bm, dist=1e-5, edges=bm.edges[:])
bmesh.ops.triangulate(bm, faces=bm.faces[:])
for f in bm.faces: f.material_index = 0
me = bpy.data.meshes.new("second_spring_gate"); bm.to_mesh(me); bm.free()
bpy.data.objects.remove(src, do_unlink=True)

ob = bpy.data.objects.new("second_spring_gate", me); sc.collection.objects.link(ob)
n = len(me.polygons); print('GATE after merge', n)
if not raw and n > TARGET:
    # collapse the green only: the cream (lettering, trim) is held by a vertex group the decimate leaves alone
    idx = me.attributes["ci"].data
    green = max(range(len(PAL)), key=lambda k: sum(1 for p in me.polygons if idx[p.index].value == k))
    keep = {v for p in me.polygons if idx[p.index].value != green for v in p.vertices}
    vg = ob.vertex_groups.new(name="green"); vg.add([v.index for v in me.vertices if v.index not in keep], 1.0, 'REPLACE')
    md = ob.modifiers.new("dec", 'DECIMATE'); md.ratio = TARGET / n; md.vertex_group = "green"; md.use_collapse_triangulate = True
    dg = sc.view_layers[0].depsgraph; dg.update()
    me2 = bpy.data.meshes.new_from_object(ob.evaluated_get(dg)); ob.modifiers.clear(); ob.vertex_groups.clear()
    old = ob.data; ob.data = me2; bpy.data.meshes.remove(old); me = me2; me.name = "second_spring_gate"

ca = me.color_attributes.new("Col", 'FLOAT_COLOR', 'CORNER'); idx = me.attributes["ci"].data
for p in me.polygons:
    p.use_smooth = False
    for li in p.loop_indices: ca.data[li].color = PAL[idx[p.index].value]
for a in [a.name for a in me.attributes if a.name in ("ci", "sharp_edge") or (a.domain in ('POINT', 'CORNER') and a.data_type in ('FLOAT_COLOR', 'BYTE_COLOR') and a.name != "Col")]:
    me.attributes.remove(me.attributes[a])
me.color_attributes.active_color = me.color_attributes["Col"]
me.materials.clear()
mat = bpy.data.materials.get("SS_Matte_VCol") or bpy.data.materials.new("SS_Matte_VCol")
mat.use_nodes = True; nt = mat.node_tree
bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
bsdf.inputs["Metallic"].default_value = 0.0; bsdf.inputs["Roughness"].default_value = 0.9
vc = next((n for n in nt.nodes if n.type == "VERTEX_COLOR"), None) or nt.nodes.new("ShaderNodeVertexColor")
vc.layer_name = "Col"; nt.links.new(vc.outputs["Color"], bsdf.inputs["Base Color"])
me.materials.append(mat)
NEAR = ob
RESULT = {"gate": len(me.polygons), "dims": tuple(round(d, 2) for d in ob.dimensions), "colours": len(PAL)}
