# Second Spring: broadleaf tree (ASSETS.md #1). Run inside Blender:
#   exec(open(r"<repo>/beacon/tools/blender/broadleaf.py").read())
# Builds scene "SS_Broadleaf" with two objects, near and far, and exports both to beacon/assets/.
# Built to LOOK.md: flat per-lump colours, matte, smooth-shaded organic lumps, no baked light.
# Colours are game-linear (the same space as aCol in index.html); the game's instance colour
# multiplies them per biome, so keep them close to the old in-code tree's range.
import bpy, bmesh, math, os
from mathutils import Vector

ASSETS = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), "assets") \
    if "__file__" in globals() else None

sc = bpy.data.scenes.get("SS_Broadleaf") or bpy.data.scenes.new("SS_Broadleaf")
if bpy.context.window: bpy.context.window.scene = sc   # (no window when run with blender -b)
for n in ("broadleaf", "broadleaf_low"):   # rebuild just the trees; leave any lights set up for judging
    o = bpy.data.objects.get(n)
    if o: me = o.data; bpy.data.objects.remove(o, do_unlink=True); bpy.data.meshes.remove(me)

def h3(v):  # deterministic per-vertex hash in [-.5, .5]
    k = f"{v.x:.3f},{v.y:.3f},{v.z:.3f}"; h = 2166136261
    for ch in k: h = ((h ^ ord(ch)) * 16777619) & 0xffffffff
    return (h >> 9) / 8388608 - .5

BARK, DARK, MID, OLIVE, LIGHT = (.27, .20, .14, 1), (.21, .31, .07, 1), (.29, .42, .09, 1), (.33, .44, .10, 1), (.39, .50, .11, 1)
PAL = [BARK, DARK, MID, OLIVE, LIGHT]
# crown lumps: centre (Blender, Z up), radius, colour, detail (2 = 80 tris, 1 = 20).
# Lopsided on purpose (Joe, 2 Dec): two matching dark lumps low on either side read as a person with
# arms at their sides, and repeat across a field. So: lumps at different heights and depths, only
# one dark one, small sprigs breaking the outline. Instances spin at random, so asymmetry varies the forest.
LUMPS = [((0, 0, 8.6), 3.9, MID, 2),          # the body of the crown
         ((-1.4, .6, 11.3), 2.4, LIGHT, 2),   # lit cap, off-centre
         ((2.0, -.6, 10.5), 2.0, OLIVE, 2),   # second shoulder, higher on the other side
         ((3.3, .5, 8.6), 2.0, MID, 2),       # side lump, mid height
         ((-3.2, -.9, 7.6), 2.3, DARK, 2),    # the one dark lump, low on one side only
         ((.7, 2.7, 6.9), 1.8, OLIVE, 1),     # tucked low at the back
         ((1.1, -3.0, 7.6), 1.4, LIGHT, 1),   # small sprig poking out the front
         ((3.2, -1.2, 11.6), 1.0, LIGHT, 1),  # small sprig at the top edge
         ((-3.4, 1.4, 10.1), 1.1, OLIVE, 1)]  # small sprig high on the dark side
CROWN_C = Vector((0, 0, 8.8))
FAR_MIN_R = 1.6   # the far version keeps only the lumps big enough to change the outline at a distance
JIT = .14   # per-vertex wobble: enough to feel hand-made, not enough to read as rubble

def build(name, far, sides):
    bm = bmesh.new(); ci = bm.faces.layers.int.new("ci"); nrm = {}
    r0, r1, H = .66, .38, 7.0   # chunky: the two-value light needs a trunk wide enough to split
    ang = [i * 2 * math.pi / sides for i in range(sides)]
    ring0 = [bm.verts.new((r0 * math.cos(a), r0 * math.sin(a), 0)) for a in ang]
    ring1 = [bm.verts.new((r1 * math.cos(a), r1 * math.sin(a), H)) for a in ang]
    for v in ring0 + ring1: nrm[v] = Vector((v.co.x, v.co.y, 0)).normalized()
    for i in range(sides):
        j = (i + 1) % sides
        for tri in ((ring0[i], ring0[j], ring1[j]), (ring0[i], ring1[j], ring1[i])):
            bm.faces.new(tri)[ci] = 0
    for c, r, col, det in LUMPS:
        if far and r < FAR_MIN_R: continue
        C = Vector(c); vs = bmesh.ops.create_icosphere(bm, subdivisions=1 if far else det, radius=1.0)['verts']
        for v in vs:
            n = v.co.normalized(); s = 1 + h3(v.co + C) * 2 * JIT
            v.co = C + Vector((n.x * r * 1.12 * s, n.y * r * 1.06 * s, n.z * r * .88 * s))
            # the crown lights as one round blob: lump normal blended toward the crown centre's
            nrm[v] = (n * .55 + (v.co - CROWN_C).normalized() * .45).normalized()
        for f in {f for v in vs for f in v.link_faces}: f[ci] = PAL.index(col)
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    vn = [tuple(nrm.get(v, Vector((0, 0, 1)))) for v in bm.verts]
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ca = me.color_attributes.new("Col", 'FLOAT_COLOR', 'CORNER'); idx = me.attributes["ci"].data
    for p in me.polygons:
        p.use_smooth = True
        for li in p.loop_indices: ca.data[li].color = PAL[idx[p.index].value]
    me.attributes.remove(me.attributes["ci"])
    for a in ("sharp_edge", "sharp_face"):   # bmesh leaves these; they'd split the smooth crown into facets
        if a in me.attributes: me.attributes.remove(me.attributes[a])
    me.normals_split_custom_set_from_vertices(vn)
    me.color_attributes.active_color = ca
    ob = bpy.data.objects.new(name, me); sc.collection.objects.link(ob)
    return ob

mat = bpy.data.materials.get("SS_Matte_VCol") or bpy.data.materials.new("SS_Matte_VCol")
mat.use_nodes = True; nt = mat.node_tree
bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
bsdf.inputs["Metallic"].default_value = 0.0; bsdf.inputs["Roughness"].default_value = 0.9
vc = next((n for n in nt.nodes if n.type == "VERTEX_COLOR"), None) or nt.nodes.new("ShaderNodeVertexColor")
vc.layer_name = "Col"; nt.links.new(vc.outputs["Color"], bsdf.inputs["Base Color"])

# Blender's icosphere subdivisions run one lower than three's detail: 2 = 80 tris a lump, 1 = 20
NEAR = build("broadleaf", False, 6); FAR = build("broadleaf_low", True, 3)
for o in (NEAR, FAR): o.data.materials.append(mat)
FAR.location.x = 12

def export(ob, path):
    for s in bpy.data.scenes:   # clear selection everywhere: a mesh left selected in another scene's view layer would ride along
        for vl in s.view_layers:
            for o in vl.objects:
                if o is not None: o.select_set(False, view_layer=vl)
    bpy.context.window.scene = ob.users_scene[0]; ob.select_set(True); bpy.context.view_layer.objects.active = ob
    loc = ob.location.copy(); ob.location = (0, 0, 0)
    bpy.ops.export_scene.gltf(filepath=path, use_selection=True, export_format='GLB', export_yup=True,
        export_normals=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_materials='EXPORT')
    ob.location = loc

RESULT = {o.name: len(o.data.polygons) for o in (NEAR, FAR)}
