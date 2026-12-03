# Second Spring: conifer (ASSETS.md #2). Run inside Blender:
#   g = {"__file__": p}; exec(compile(open(p).read(), p, "exec"), g)
# Builds scene "SS_Conifer" with near and far versions; export() writes a GLB.
# Built to LOOK.md: flat per-tier colours, matte, no baked light. Each tier is a smooth-shaded cone so the
# two-value light splits it into one lit side and one shadow side. Colours are game-linear (aCol space);
# the biome's instance colour multiplies them (belts, spruce, snow...), so they stay near the old tree's range.
# Lessons from the broadleaf (Joe, 2 Dec): no symmetric silhouette, no dark-at-the-bottom pattern
# repeating across a forest. So tiers sit off-centre, the tip leans, and tier colours don't step dark to light.
import bpy, bmesh, math, os
from mathutils import Vector

sc = bpy.data.scenes.get("SS_Conifer") or bpy.data.scenes.new("SS_Conifer")
if bpy.context.window: bpy.context.window.scene = sc   # (no window when run with blender -b)
for n in ("conifer", "conifer_low"):
    o = bpy.data.objects.get(n)
    if o: me = o.data; bpy.data.objects.remove(o, do_unlink=True); bpy.data.meshes.remove(me)

def h1(*a):  # deterministic hash in [-.5, .5]
    k = ",".join(f"{x:.3f}" for x in a); h = 2166136261
    for ch in k: h = ((h ^ ord(ch)) * 16777619) & 0xffffffff
    return (h >> 9) / 8388608 - .5

BARK, DARK, MID, OLIVE, LIGHT = (.24, .17, .13, 1), (.09, .20, .09, 1), (.13, .27, .12, 1), (.16, .30, .11, 1), (.19, .34, .13, 1)
PAL = [BARK, DARK, MID, OLIVE, LIGHT]
# tiers: base height (Blender Z up), radius, height, centre offset x/y, colour. Tip at about 15 m like the old tree
TIERS = [(3.2, 3.9, 4.6, .35, -.2, MID),
         (5.9, 3.3, 4.2, -.4, .3, DARK),
         (8.4, 2.6, 3.8, .3, .35, OLIVE),
         (10.6, 1.9, 3.4, -.2, -.3, MID),
         (12.5, 1.1, 2.8, .1, 0, LIGHT)]
DROOP, LIFT, INNER = .4, .2, .7   # bough tips hang down, the notches between them sit up and in: a ragged skirt

def build(name, far):
    bm = bmesh.new(); ci = bm.faces.layers.int.new("ci"); nrm = {}
    sides = 3 if far else 6
    r0, r1, H = .5, .26, 13.0   # trunk: mostly hidden, but the stub under the first tier must read as wood
    ang = [i * 2 * math.pi / sides for i in range(sides)]
    ring0 = [bm.verts.new((r0 * math.cos(a), r0 * math.sin(a), 0)) for a in ang]
    ring1 = [bm.verts.new((r1 * math.cos(a), r1 * math.sin(a), H)) for a in ang]
    for v in ring0 + ring1: nrm[v] = Vector((v.co.x, v.co.y, 0)).normalized()
    for i in range(sides):
        j = (i + 1) % sides
        for tri in ((ring0[i], ring0[j], ring1[j]), (ring0[i], ring1[j], ring1[i])): bm.faces.new(tri)[ci] = 0
    pts = 4 if far else 6   # bough points per tier; the ring alternates point, notch
    for t, (z, r, h, ox, oy, col) in enumerate(TIERS):
        C = Vector((ox, oy, z)); rot = t * 1.1 + h1(t, 7) * .8
        tip = bm.verts.new(C + Vector((h1(t, 1) * .5, h1(t, 2) * .5, h)))   # the tip leans a little off the axis
        ring, cap = [], []
        for k in range(pts * 2):
            a = rot + k * math.pi / pts; out = k % 2 == 0
            rr = r * (1 if out else INNER) * (1 + h1(t, k) * .24)
            p = C + Vector((rr * math.cos(a), rr * math.sin(a), -DROOP if out else LIFT))
            v = bm.verts.new(p); ring.append(v)
            # smooth cone normal: square to the slope, so a tier splits into one lit side and one shadow side
            nrm[v] = (Vector((math.cos(a), math.sin(a), 0)) * h + Vector((0, 0, r))).normalized()
            if not far: c = bm.verts.new(p); nrm[c] = Vector((0, 0, -1)); cap.append(c)
        nrm[tip] = Vector((0, 0, 1))
        n = len(ring)
        for k in range(n): bm.faces.new((ring[k], ring[(k + 1) % n], tip))[ci] = PAL.index(col)
        if cap:   # underside, seen when the drone flies low under the boughs
            mid = bm.verts.new(C + Vector((0, 0, LIFT * .5))); nrm[mid] = Vector((0, 0, -1))
            for k in range(n): bm.faces.new((cap[(k + 1) % n], cap[k], mid))[ci] = PAL.index(col)
    vn = [tuple(nrm.get(v, Vector((0, 0, 1)))) for v in bm.verts]
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ca = me.color_attributes.new("Col", 'FLOAT_COLOR', 'CORNER'); idx = me.attributes["ci"].data
    for p in me.polygons:
        p.use_smooth = True
        for li in p.loop_indices: ca.data[li].color = PAL[idx[p.index].value]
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

NEAR = build("conifer", False); FAR = build("conifer_low", True)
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
