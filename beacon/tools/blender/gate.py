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
# The tagline ("a place to begin again") is not kept: in the original it was small italic letters sitting on the lower
# trim, hard to read and hidden by the frame from the ground (and some 30k of the specks). It is cut out and set again
# upright in Gill Sans, the sign's own face (TAG_FONT; Blender's built-in font if that file is missing), about twice
# the size and lifted clear of the trim, in the gap under SECOND SPRING. The new letters are never collapsed.
# Set GATE_RAW = 1 in the environment to build the original unchanged (for before/after renders).
import bpy, bmesh, math, os
from mathutils import Vector

SRC = os.path.join(os.path.dirname(os.path.abspath(__file__)), "src", "second_spring_gate_source.glb")
FLAT = 4.0        # degrees: faces this close to flat with their neighbour merge
TARGET = 8000     # triangles to aim for: about 5k for the big letters and trim (the old 5k-in-all read the same as the original up close), the rest the new tagline
TAG = "a place to begin again"
TAG_FONT = "C:/Windows/Fonts/GIL_____.TTF"   # Gill Sans MT, regular
TAG_SIZE = .3     # font size, m: lowercase about 13 cm, ascenders about 21 cm (was about 12 cm in all)
TAG_BASE = 5.43   # baseline height, m: descenders clear the inner trim (top 5.29), ascenders clear SECOND SPRING (5.71)
# The sign's face: the panel at y = -.186 (Blender), the letters standing .068 proud of it toward -Y (the front)
FACE_Y, DEPTH = -.186, .068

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
    # cut the old tagline: green faces wholly inside its box on the front face (the trim's long faces reach past it)
    green0 = max(range(len(PAL)), key=lambda k: fcol.count(k))
    old = [f for f in bm.faces if f[ci] == green0 and all(abs(v.co.x) < 1.1 and 5.245 < v.co.z < 5.48 and v.co.y < FACE_Y + .002 for v in f.verts)]
    bmesh.ops.delete(bm, geom=old, context='FACES')
    print('GATE old tagline faces cut', len(old))
    # set it again: upright, bigger, higher
    cu = bpy.data.curves.new("gate_tag", 'FONT'); cu.body = TAG; cu.size = TAG_SIZE; cu.align_x = 'CENTER'
    if os.path.exists(TAG_FONT): cu.font = bpy.data.fonts.load(TAG_FONT, check_existing=True)
    cu.extrude = DEPTH / 2; cu.resolution_u = 2; cu.fill_mode = 'BOTH'
    to = bpy.data.objects.new("gate_tag", cu); sc.collection.objects.link(to)
    to.rotation_euler = (math.radians(90), 0, 0); to.location = (0, FACE_Y - DEPTH / 2, TAG_BASE)
    dg = sc.view_layers[0].depsgraph; dg.update()
    tme = bpy.data.meshes.new_from_object(to.evaluated_get(dg)); tme.transform(to.matrix_world)
    bpy.data.objects.remove(to, do_unlink=True); bpy.data.curves.remove(cu)
    tg = bm.faces.layers.int.new("tg"); had = set(bm.faces)
    bm.from_mesh(tme); bpy.data.meshes.remove(tme)
    new = [f for f in bm.faces if f not in had]
    for f in new: f[ci] = green0; f[tg] = 1
    zs = [v.co.z for f in new for v in f.verts]; print('GATE new tagline', len(new), 'faces, z', round(min(zs), 3), round(max(zs), 3))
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
    tgd = me.attributes["tg"].data if "tg" in me.attributes else None
    keep = {v for p in me.polygons if idx[p.index].value != green or (tgd and tgd[p.index].value) for v in p.vertices}
    vg = ob.vertex_groups.new(name="green"); vg.add([v.index for v in me.vertices if v.index not in keep], 1.0, 'REPLACE')
    md = ob.modifiers.new("dec", 'DECIMATE'); md.ratio = TARGET / n; md.vertex_group = "green"; md.use_collapse_triangulate = True
    dg = sc.view_layers[0].depsgraph; dg.update()
    me2 = bpy.data.meshes.new_from_object(ob.evaluated_get(dg)); ob.modifiers.clear(); ob.vertex_groups.clear()
    old = ob.data; ob.data = me2; bpy.data.meshes.remove(old); me = me2; me.name = "second_spring_gate"

ca = me.color_attributes.new("Col", 'FLOAT_COLOR', 'CORNER'); idx = me.attributes["ci"].data
for p in me.polygons:
    p.use_smooth = False
    for li in p.loop_indices: ca.data[li].color = PAL[idx[p.index].value]
for a in [a.name for a in me.attributes if a.name in ("ci", "tg", "sharp_edge") or (a.domain in ('POINT', 'CORNER') and a.data_type in ('FLOAT_COLOR', 'BYTE_COLOR') and a.name != "Col")]:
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
