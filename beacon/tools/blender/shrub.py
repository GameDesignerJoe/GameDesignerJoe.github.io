# Second Spring: undergrowth (ASSETS.md section 1, #36). Two kinds from Joe's drawings (7 Dec 2026), three shapes of each:
#   bush   soft rounded puffs heaped into a mound, like a small cloud (bush, bush2, bush3)
#   shrub  the same heap but ragged: leaf tufts with pointed tips breaking the outline (shrub, shrub2, shrub3)
# Each shape gets a near and a far version: <name>.glb and <name>_low.glb in beacon/assets/.
# They go round the feet of trees to close a wood: you can't see through them or roll through them.
# Run inside Blender:   exec(open(r"<repo>/beacon/tools/blender/shrub.py").read())
# or windowless:        blender -b --python beacon/tools/blender/shrub.py     (also exports, and renders a preview)
#
# THE STYLE (Joe, 7 Dec: the first go "didn't fit the style... we blend a lot of the lines together"):
# foliage in this game is one soft shape. The game lights every leaf-green corner of a model as a single round crown and pulls
# its colours most of the way to one average, so there is one lit side, one shaded side and no line per clump. So: only leaf
# greens here (no dark undersides, no bark), no per-clump lighting, colour only drifting from olive at the foot to gold on top.
# The outline is all a kind has to say what it is: round puffs for a bush, pointed tufts for a shrub.
# Colours are game-linear (the same space as aCol in index.html); the instance colour multiplies them per biome.
# To add a shape: one more line in KINDS, then its name and size in SHRUB_DIM, on the end of TKIND and in the loading list in index.html.
import bpy, bmesh, math, os, random
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__)) if "__file__" in globals() else None
ASSETS = os.path.join(os.path.dirname(os.path.dirname(HERE)), "assets") if HERE else None
BATCH = bpy.app.background

if BATCH:   # windowless: build in the one scene there is, without the factory cube, lamp and camera
    sc = bpy.context.scene
    for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
else:
    sc = bpy.data.scenes.get("SS_Shrub") or bpy.data.scenes.new("SS_Shrub")
    if bpy.context.window: bpy.context.window.scene = sc

def h3(v, salt=0):  # deterministic per-vertex hash in [-.5, .5]
    k = f"{v.x:.3f},{v.y:.3f},{v.z:.3f},{salt}"; h = 2166136261
    for ch in k: h = ((h ^ ord(ch)) * 16777619) & 0xffffffff
    return (h >> 9) / 8388608 - .5

# the tree greens, and a gold for the top. All of them pass the game's "is this a leaf" test (green well above red and blue)
# Darker and greener than the trees (Joe, 7 Dec: the second go "looked identical to the grass"): undergrowth is seen against the bright
# meadow, not the sky, so it has to sit a step below it. The planting brush drifts the hue of each one on top of this.
DARK, MID, OLIVE, LIGHT, GOLD = (.12, .21, .065, 1), (.15, .26, .075, 1), (.185, .29, .08, 1), (.23, .34, .085, 1), (.29, .39, .095, 1)
PAL = [DARK, MID, OLIVE, LIGHT, GOLD]
TIER = {"core": [MID], 0: [DARK, MID, MID], 1: [MID, OLIVE, OLIVE], 2: [LIGHT, GOLD]}   # olive at the foot, gold on top
SINK = -.5   # nothing goes lower than this: the game seats them .3 into the ground, the rest is spare for a slope

# name: (seed, width, depth, height, ragged). The sizes are copied into SHRUB_DIM in index.html (they set the collision and shadow)
KINDS = {
    "bush":   (11, 7.0, 4.6, 4.6, False),   # the drawing's front view: a broad three-tier heap
    "bush2":  (23, 4.8, 4.2, 5.0, False),   # narrower and taller
    "bush3":  (37, 8.4, 5.0, 3.7, False),   # long and low
    "shrub":  (5, 6.6, 4.2, 3.7, True),
    "shrub2": (17, 4.4, 3.8, 3.9, True),
    "shrub3": (29, 7.8, 4.6, 3.0, True),
}

def mound(seed, W, D, H):
    """A heap of lumps: a core, a ring round the foot, a smaller ring halfway up, one or two on top, off-centre."""
    R = random.Random(seed); L = []
    def lump(x, y, z, r, tier):
        L.append(((x, y, z), (r * R.uniform(1.05, 1.25), r * R.uniform(.95, 1.1), r * R.uniform(.85, 1.0)), tier))
    L.append(((0, 0, H * .34), (W * .4, D * .4, H * .52), "core"))
    nb = max(4, round((W + D) / 2.2)); rb = H * .34; a0 = R.uniform(0, 6.28)
    for i in range(nb):
        a = a0 + 2 * math.pi * i / nb + R.uniform(-.3, .3)
        lump(math.cos(a) * (W / 2 - rb), math.sin(a) * (D / 2 - rb * .9), rb * R.uniform(.55, .8), rb * R.uniform(.85, 1.1), 0)
    nm = max(2, nb - 3); rm = H * .3; a0 = R.uniform(0, 6.28)
    for i in range(nm):
        a = a0 + 2 * math.pi * i / nm + R.uniform(-.3, .3)
        lump(math.cos(a) * (W / 2 - rm) * .55, math.sin(a) * (D / 2 - rm) * .55, H * .52 * R.uniform(.9, 1.1), rm * R.uniform(.9, 1.1), 1)
    ox = R.uniform(-.18, .18) * W; side = 1 if ox < 0 else -1
    lump(ox, R.uniform(-.1, .1) * D, H * .7, H * .3, 2)
    lump(ox + side * W * .2, R.uniform(-.12, .12) * D, H * .6, H * .24, 2)
    return [(c, rad, R.choice(TIER[t])) for c, rad, t in L]

def build(name, K, far):
    old = bpy.data.objects.get(name)
    if old: me = old.data; bpy.data.objects.remove(old, do_unlink=True); bpy.data.meshes.remove(me)
    seed, W, D, H, ragged = K; lumps = mound(seed, W, D, H)
    bm = bmesh.new(); ci = bm.faces.layers.int.new("ci"); nrm = {}; CR = Vector((0, 0, H * .4))
    jit = .15 if ragged else .05
    for li, (c, rad, col) in enumerate(lumps):
        C = Vector(c); vs = bmesh.ops.create_icosphere(bm, subdivisions=1 if far or li == 0 else 2, radius=1.0)['verts']
        for v in vs:
            n = v.co.normalized(); s = 1 + h3(n + C) * 2 * jit
            # a shrub's leaf tips: about half the corners below each lump's crown reach out and droop a little
            pt = 1.42 if (ragged and li and -.6 < n.z < .55 and h3(n + C, 7) > -.05) else 1
            v.co = C + Vector((n.x * rad[0] * s * pt, n.y * rad[1] * s * pt, n.z * rad[2] * s - (rad[2] * .2 if pt > 1 else 0)))
            v.co.z = max(v.co.z, SINK); nrm[v] = (v.co - CR).normalized()
        for f in {f for v in vs for f in v.link_faces}: f[ci] = PAL.index(col) + 100 * li
    # faces nobody can see: flattened under the ground, or buried deep inside another lump. "Deep" matters: the second go trimmed any
    # face whose middle was inside a neighbour and left holes you could see through (Joe, 7 Dec), because a lump's real surface sits
    # inside its ideal egg (flat facets cut across it, most on the coarse ones, and the wobble pulls corners in). So every corner
    # of the face must be inside the part of the neighbour that is solid whatever the facets do.
    solid = [((.72 if (far or i == 0) else .88) - jit - .06) ** 2 for i in range(len(lumps))]
    def hidden(f):
        if all(v.co.z <= SINK + 1e-4 for v in f.verts): return True
        own = f[ci] // 100
        return any(i != own and all(sum(((v.co[a] - c[a]) / rad[a]) ** 2 for a in range(3)) < solid[i] for v in f.verts) for i, (c, rad, _) in enumerate(lumps))
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if hidden(f)], context='FACES')
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    vn = [tuple(nrm.get(v, Vector((0, 0, 1)))) for v in bm.verts]
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ca = me.color_attributes.new("Col", 'FLOAT_COLOR', 'CORNER'); idx = me.attributes["ci"].data
    for p in me.polygons:
        p.use_smooth = True
        for l in p.loop_indices: ca.data[l].color = PAL[idx[p.index].value % 100]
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
for i, (k, K) in enumerate(KINDS.items()):
    for far in (False, True):
        nm = k + ("_low" if far else ""); ob = build(nm, K, far); ob.data.materials.append(mat)
        ob.location = (i * 12, 12 if far else 0, 0); OBJS[nm] = ob

def export(ob, path):
    for s in bpy.data.scenes:   # clear selection everywhere: a mesh left selected in another scene's view layer would ride along
        for vl in s.view_layers:
            for o in vl.objects:
                if o is not None: o.select_set(False, view_layer=vl)
    if bpy.context.window: bpy.context.window.scene = ob.users_scene[0]
    ob.select_set(True); bpy.context.view_layer.objects.active = ob
    loc = ob.location.copy(); ob.location = (0, 0, 0)
    bpy.ops.export_scene.gltf(filepath=path, use_selection=True, export_format='GLB', export_yup=True,
        export_normals=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_materials='EXPORT')
    ob.location = loc

RESULT = {n: len(o.data.polygons) for n, o in OBJS.items()}
print("SHRUB tris", RESULT)

if BATCH and ASSETS:
    for n, o in OBJS.items(): export(o, os.path.join(ASSETS, n + ".glb"))
    out = os.environ.get("SS_PREVIEW")
    if out:   # the three bushes, then the three shrubs, from the front. Blender shades per facet; the game blends them into one soft shape
        pp = os.path.join(HERE, "preview.py"); pg = {"__file__": pp}; exec(compile(open(pp).read(), pp, "exec"), pg)
        for o in OBJS.values(): o.location = (0, 0, 0)
        names = [k for k in KINDS]
        pg["preview"]([(k, [((i - 2.5) * 9.5, 0, 1, 1, 0)]) for i, k in enumerate(names)], out, size=(1920, 560), cam_dist=64, cam_h=2.6, look_h=2.2)
