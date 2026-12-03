# Second Spring: birch (ASSETS.md #4), in two colourways: birch (fresh yellow-green) and aspen (gold).
# Run inside Blender:  g = {"__file__": p}; exec(compile(open(p).read(), p, "exec"), g)
# Builds scene "SS_Birch" with birch, birch_low, aspen, aspen_low; export() writes a GLB.
# Before this the birch and aspen leaves drew the broadleaf, stretched 1.7x and tinted. A tint multiplies the
# whole tree, so a white birch trunk would go orange under aspen gold. So each colourway carries its own crown
# colour and its own height, and the game takes the biome's tint and stretch back off these trees.
# Built to LOOK.md: flat colours, matte, no baked light; crowns smooth-shaded and lopsided (Joe's broadleaf note:
# no symmetric "arms", no dark-at-the-bottom pattern repeating). Game-linear colours (aCol space).
import bpy, bmesh, math, os
from mathutils import Vector

sc = bpy.data.scenes.get("SS_Birch") or bpy.data.scenes.new("SS_Birch")
if bpy.context.window: bpy.context.window.scene = sc   # (no window when run with blender -b)
for n in ("birch", "birch_low", "aspen", "aspen_low"):
    o = bpy.data.objects.get(n)
    if o: me = o.data; bpy.data.objects.remove(o, do_unlink=True); bpy.data.meshes.remove(me)

def h3(v):
    k = f"{v.x:.3f},{v.y:.3f},{v.z:.3f}"; h = 2166136261
    for ch in k: h = ((h ^ ord(ch)) * 16777619) & 0xffffffff
    return (h >> 9) / 8388608 - .5

BARK, MARK = (.66, .63, .56, 1), (.13, .12, .11, 1)   # white bark, dark bands: the birch's signature
CROWNS = {   # dark, mid, olive, light
    "birch": [(.30, .42, .09, 1), (.40, .55, .12, 1), (.46, .58, .13, 1), (.54, .64, .15, 1)],
    "aspen": [(.46, .40, .05, 1), (.60, .55, .07, 1), (.66, .52, .06, 1), (.74, .64, .09, 1)]}
# trunk: tall and slender, in bands [from, to, dark?]. About 16 m to the top of the crown before the game's size
TRUNK = [(0, 2.2, 0), (2.2, 2.6, 1), (2.6, 5.0, 0), (5.0, 5.35, 1), (5.35, 8.0, 0), (8.0, 8.3, 1), (8.3, 13.0, 0)]
FAR_TRUNK = [(0, 4.8, 0), (4.8, 5.4, 1), (5.4, 13.0, 0)]
R0, R1 = .42, .2
# crown lumps: centre, radius, colour index (0 dark .. 3 light), detail. Narrow, upright, lopsided; one dark lump
LUMPS = [((.2, 0, 11.5), 2.4, 1, 2),
         ((-.9, .4, 13.9), 1.8, 3, 2),
         ((1.2, -.3, 9.6), 1.7, 2, 2),
         ((-1.4, -.5, 10.3), 1.4, 0, 2),
         ((.6, .8, 15.6), .9, 3, 1),
         ((1.9, .5, 12.6), 1.0, 1, 1),
         ((-1.7, .9, 8.4), .9, 2, 1)]
STRETCH = (1.0, .95, 1.2)   # lumps a little taller than wide: birch crowns are upright, not round
CROWN_C = Vector((0, 0, 11.8)); FAR_MIN_R = 1.3; JIT = .12

def build(name, crown, far):
    pal = [BARK, MARK] + crown
    bm = bmesh.new(); ci = bm.faces.layers.int.new("ci"); nrm = {}
    sides = 3 if far else 5
    ang = [i * 2 * math.pi / sides for i in range(sides)]
    rad = lambda z: R0 + (R1 - R0) * z / TRUNK[-1][1]
    for z0, z1, dark in (FAR_TRUNK if far else TRUNK):
        a0 = [bm.verts.new((rad(z0) * math.cos(a), rad(z0) * math.sin(a), z0)) for a in ang]
        a1 = [bm.verts.new((rad(z1) * math.cos(a), rad(z1) * math.sin(a), z1)) for a in ang]
        for v in a0 + a1: nrm[v] = Vector((v.co.x, v.co.y, 0)).normalized()
        for i in range(sides):
            j = (i + 1) % sides
            for tri in ((a0[i], a0[j], a1[j]), (a0[i], a1[j], a1[i])): bm.faces.new(tri)[ci] = dark
    for c, r, col, det in LUMPS:
        if far and r < FAR_MIN_R: continue
        C = Vector(c); vs = bmesh.ops.create_icosphere(bm, subdivisions=1 if far else det, radius=1.0)['verts']
        for v in vs:
            n = v.co.normalized(); s = 1 + h3(v.co + C) * 2 * JIT
            v.co = C + Vector((n.x * r * STRETCH[0] * s, n.y * r * STRETCH[1] * s, n.z * r * STRETCH[2] * s))
            nrm[v] = (n * .55 + (v.co - CROWN_C).normalized() * .45).normalized()
        for f in {f for v in vs for f in v.link_faces}: f[ci] = 2 + col
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    vn = [tuple(nrm.get(v, Vector((0, 0, 1)))) for v in bm.verts]
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ca = me.color_attributes.new("Col", 'FLOAT_COLOR', 'CORNER'); idx = me.attributes["ci"].data
    for p in me.polygons:
        p.use_smooth = True
        for li in p.loop_indices: ca.data[li].color = pal[idx[p.index].value]
    me.attributes.remove(me.attributes["ci"])
    for a in ("sharp_edge", "sharp_face"):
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

OBJS = {}
for i, (k, crown) in enumerate(CROWNS.items()):
    for far in (False, True):
        nm = k + ("_low" if far else ""); ob = build(nm, crown, far); ob.data.materials.append(mat)
        ob.location.x = i * 14 + (7 if far else 0); OBJS[nm] = ob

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

RESULT = {n: len(o.data.polygons) for n, o in OBJS.items()}
