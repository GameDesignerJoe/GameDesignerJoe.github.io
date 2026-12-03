# Second Spring: boulder (ASSETS.md #3). Run inside Blender:
#   g = {"__file__": p}; exec(compile(open(p).read(), p, "exec"), g)
# Builds scene "SS_Boulder"; export() writes a GLB. One version only: rocks have no far model in the game.
# Key art: a low, wide, warm-stone rock made of a few big flat planes - a sloped-sided slab with a flat-ish top,
# so the two-value light gives it one lit top/face and one violet shadow face. Flat-shaded on purpose.
# Unit size (about 2.3 x 2.6 m across, 1.1 m tall): the game scales each instance 0.4x to 4.9x.
# Colour by facet, not by gradient: up-facing planes the light stone, sides the mid stone, two planes darker.
# Game-linear colours (aCol space); the instance colour (0.8-1.2 grey) multiplies them.
import bpy, bmesh, math, os
from mathutils import Vector

sc = bpy.data.scenes.get("SS_Boulder") or bpy.data.scenes.new("SS_Boulder")
if bpy.context.window: bpy.context.window.scene = sc   # (no window when run with blender -b)
for n in ("boulder",):
    o = bpy.data.objects.get(n)
    if o: me = o.data; bpy.data.objects.remove(o, do_unlink=True); bpy.data.meshes.remove(me)

def h1(*a):
    k = ",".join(f"{x:.3f}" for x in a); h = 2166136261
    for ch in k: h = ((h ^ ord(ch)) * 16777619) & 0xffffffff
    return (h >> 9) / 8388608 - .5

TOP, SIDE, DEEP = (.66, .57, .50, 1), (.56, .49, .46, 1), (.46, .41, .41, 1)   # warm light stone, toward the key art's peach
PAL = [TOP, SIDE, DEEP]

# hull points: a wide uneven base ring just below ground, a smaller tilted top ring, one ridge point off-centre
BASE = [(1.25 * math.cos(a) * (1 + h1(a, 1) * .3), 1.4 * math.sin(a) * (1 + h1(a, 2) * .3), -.15)
        for a in [i * 2 * math.pi / 8 + .2 for i in range(8)]]
# a shoulder ring part-way up breaks each side into two planes, so it isn't a tent
MIDR = [(1.05 * math.cos(a) * (1 + h1(a, 5) * .3), 1.2 * math.sin(a) * (1 + h1(a, 6) * .3), .32 + .12 * h1(a, 7))
        for a in [i * 2 * math.pi / 6 + .6 for i in range(6)]]
# wide, low, tilted top: the key art's rocks have a broad flat-ish top plane catching the sun
TOPR = [(.72 * math.cos(a) * (1 + h1(a, 3) * .3) + .15, .82 * math.sin(a) * (1 + h1(a, 4) * .3) - .08, .66 + .1 * math.cos(a + .9))
        for a in [i * 2 * math.pi / 5 + .5 for i in range(5)]]
RIDGE = [(-.3, .2, .82)]
DARK_FACES = 2

def build(name):
    bm = bmesh.new()
    for p in BASE + MIDR + TOPR + RIDGE: bm.verts.new(p)
    bmesh.ops.convex_hull(bm, input=bm.verts[:])
    # the underside is below ground: drop faces that point down
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.z < -.6], context='FACES')
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    ci = bm.faces.layers.int.new("ci")
    side = sorted([f for f in bm.faces if f.normal.z <= .55], key=lambda f: h1(*f.calc_center_median()))
    dark = set(side[:DARK_FACES])
    for f in bm.faces: f[ci] = 0 if f.normal.z > .55 else (2 if f in dark else 1)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ca = me.color_attributes.new("Col", 'FLOAT_COLOR', 'CORNER'); idx = me.attributes["ci"].data
    for p in me.polygons:
        p.use_smooth = False   # flat facets are the look
        for li in p.loop_indices: ca.data[li].color = PAL[idx[p.index].value]
    me.attributes.remove(me.attributes["ci"])
    me.color_attributes.active_color = ca
    ob = bpy.data.objects.new(name, me); sc.collection.objects.link(ob)
    return ob

mat = bpy.data.materials.get("SS_Matte_VCol") or bpy.data.materials.new("SS_Matte_VCol")
mat.use_nodes = True; nt = mat.node_tree
bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
bsdf.inputs["Metallic"].default_value = 0.0; bsdf.inputs["Roughness"].default_value = 0.9
vc = next((n for n in nt.nodes if n.type == "VERTEX_COLOR"), None) or nt.nodes.new("ShaderNodeVertexColor")
vc.layer_name = "Col"; nt.links.new(vc.outputs["Color"], bsdf.inputs["Base Color"])

NEAR = build("boulder"); NEAR.data.materials.append(mat)

def export(ob, path):
    for s in bpy.data.scenes:   # clear selection everywhere: a mesh left selected in another scene's view layer would ride along
        for vl in s.view_layers:
            for o in vl.objects:
                if o is not None: o.select_set(False, view_layer=vl)
    bpy.context.window.scene = ob.users_scene[0]; ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.export_scene.gltf(filepath=path, use_selection=True, export_format='GLB', export_yup=True,
        export_normals=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_materials='EXPORT')

RESULT = {"boulder": len(NEAR.data.polygons)}
