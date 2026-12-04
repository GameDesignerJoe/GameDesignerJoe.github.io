# Second Spring: the far trees. Builds the two cheap stand-ins every tree kind uses away from the camera:
#   <kind>_low  past CONFIG.treeLodDist (220 m): one faceted crown and a trunk, about a quarter of the old low tree
#   <kind>_far  past CONFIG.treeFarDist (~600 m): two crossed flat cards, the tree's outline in its own colours
# for broadleaf, conifer, birch and aspen. (These replace the low trees broadleaf.py, conifer.py and birch.py used to
# make; those scripts still build the near trees.) Measured Dec 2026: 85% of the forest's triangles each frame were the
# far versions, ~14,000 of them, so every triangle cut here is cut thousands of times.
# The game gives every leafy corner a round crown normal (glbTree's aRound) and the crown's average colour, so at a
# distance a 20-sided crown lights exactly like the near tree's lumpy one: only the outline is left to get right.
# The cards are wound both ways (the tree material draws front faces only) and crossed, so no turn shows one edge-on.
# Colours are the near trees' own, game-linear (aCol space); the biome's instance colour multiplies them.
# Windowless: blender -b --factory-startup --python fartrees.py -- <assets dir>   (writes all eight GLBs)
import bpy, bmesh, math, os, sys
from mathutils import Vector

KINDS = {   # bark, crown dark / mid / light (from broadleaf.py, conifer.py, birch.py)
    "broadleaf": [(.27, .20, .14, 1), (.29, .42, .09, 1), (.33, .44, .10, 1), (.39, .50, .11, 1)],
    "conifer":   [(.24, .17, .13, 1), (.13, .27, .12, 1), (.16, .30, .11, 1), (.19, .34, .13, 1)],
    "birch":     [(.66, .63, .56, 1), (.40, .55, .12, 1), (.46, .58, .13, 1), (.54, .64, .15, 1)],
    "aspen":     [(.66, .63, .56, 1), (.60, .55, .07, 1), (.66, .52, .06, 1), (.74, .64, .09, 1)]}

sc = bpy.context.scene
for o in [o for o in sc.objects if o.name.endswith(("_low", "_far")) or o.type in ('CAMERA', 'LIGHT') or o.name == "Cube"]:
    bpy.data.objects.remove(o, do_unlink=True)

def finish(name, bm, ci, pal, nrm):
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
    ob = bpy.data.objects.new(name, me); sc.collection.objects.link(ob); return ob

def trunk(bm, ci, nrm, r0, r1, z1):   # three sides, no caps: at 220 m a trunk is a dark line
    ang = [i * 2 * math.pi / 3 + .3 for i in range(3)]
    a0 = [bm.verts.new((r0 * math.cos(a), r0 * math.sin(a), 0)) for a in ang]
    a1 = [bm.verts.new((r1 * math.cos(a), r1 * math.sin(a), z1)) for a in ang]
    for v in a0 + a1: nrm[v] = Vector((v.co.x, v.co.y, 0)).normalized()
    for i in range(3):
        j = (i + 1) % 3
        for tri in ((a0[i], a0[j], a1[j]), (a0[i], a1[j], a1[i])): bm.faces.new(tri)[ci] = 0

def blob(bm, ci, nrm, c, r, col, sub=1):   # an icosahedron (20 faces), stretched to the crown's size
    C = Vector(c); vs = bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1.0)['verts']
    for v in vs:
        n = v.co.normalized(); v.co = C + Vector((n.x * r[0], n.y * r[1], n.z * r[2])); nrm[v] = n
    for f in {f for v in vs for f in v.link_faces}: f[ci] = col

def octa(bm, ci, nrm, c, r, col):   # eight faces: a small second lump that breaks the outline
    C = Vector(c); P = [bm.verts.new(C + Vector(d)) for d in ((r[0], 0, 0), (0, r[1], 0), (-r[0], 0, 0), (0, -r[1], 0), (0, 0, r[2]), (0, 0, -r[2]))]
    for v in P: nrm[v] = (v.co - C).normalized()
    for i in range(4):
        j = (i + 1) % 4; bm.faces.new((P[i], P[j], P[4]))[ci] = col; bm.faces.new((P[j], P[i], P[5]))[ci] = col

def cone_tier(bm, ci, nrm, z, r, h, rot, col, pts=3):   # a conifer tier: alternating bough points and notches round a tip
    tip = bm.verts.new((0, 0, z + h)); nrm[tip] = Vector((0, 0, 1)); ring = []
    for k in range(pts * 2):
        a = rot + k * math.pi / pts; out = k % 2 == 0; rr = r * (1 if out else .7)
        v = bm.verts.new((rr * math.cos(a), rr * math.sin(a), z - (.4 if out else -.2))); ring.append(v)
        nrm[v] = (Vector((math.cos(a), math.sin(a), 0)) * h + Vector((0, 0, r))).normalized()
    for k in range(len(ring)): bm.faces.new((ring[k], ring[(k + 1) % len(ring)], tip))[ci] = col

def low(kind):
    pal = KINDS[kind]; bm = bmesh.new(); ci = bm.faces.layers.int.new("ci"); nrm = {}
    if kind == "broadleaf":   # the near crown is a big lump with a lit cap off-centre and one dark lump low on one side
        trunk(bm, ci, nrm, .66, .38, 7.0)
        blob(bm, ci, nrm, (.2, 0, 8.8), (4.6, 4.2, 3.7), 2)
        octa(bm, ci, nrm, (-1.3, .5, 11.4), (2.3, 2.2, 1.9), 3)
    elif kind == "conifer":   # five tiers become three, tip at 15 m as before
        trunk(bm, ci, nrm, .5, .3, 3.6)
        cone_tier(bm, ci, nrm, 3.0, 3.9, 5.4, .2, 2)
        cone_tier(bm, ci, nrm, 6.8, 3.0, 4.9, 1.3, 1)
        cone_tier(bm, ci, nrm, 10.3, 2.0, 4.9, .6, 3)
    else:   # birch, aspen: a tall slender trunk under an upright crown
        trunk(bm, ci, nrm, .42, .22, 10.0)
        blob(bm, ci, nrm, (0, 0, 12.0), (2.8, 2.7, 3.7), 2)
    return finish(kind + "_low", bm, ci, pal, nrm)

def card(bm, ci, nrm, poly, col, turn):   # one flat shape in the tree's vertical plane, wound both ways
    c, s = math.cos(turn), math.sin(turn)
    for side in (1, -1):   # its own corners each way (bmesh won't put two faces on the same corners)
        V = [bm.verts.new((x * c, x * s, z)) for x, z in poly]
        for v in V: nrm[v] = Vector((-s, c, 0)) * side
        bm.faces.new(V if side > 0 else V[::-1])[ci] = col

def far(kind):
    pal = KINDS[kind]; bm = bmesh.new(); ci = bm.faces.layers.int.new("ci"); nrm = {}
    if kind == "broadleaf":
        crown = [(-4.6, 7.0), (-2.6, 12.0), (2.4, 12.6), (4.8, 8.0), (0, 4.9)]; stem = [(-.6, 0), (.6, 0), (0, 5.8)]
    elif kind == "conifer":
        crown = [(-3.9, 2.6), (3.9, 2.6), (0, 15.2)]; stem = None   # at 600 m the stub under the boughs is gone
    else:
        crown = [(-2.8, 10.0), (-1.4, 15.0), (1.6, 15.6), (2.8, 11.0), (0, 8.2)]; stem = [(-.45, 0), (.45, 0), (0, 9.0)]
    for turn in (0, math.pi / 2):
        card(bm, ci, nrm, crown, 2, turn)
        if stem: card(bm, ci, nrm, stem, 0, turn)
    return finish(kind + "_far", bm, ci, pal, nrm)

mat = bpy.data.materials.get("SS_Matte_VCol") or bpy.data.materials.new("SS_Matte_VCol")
mat.use_nodes = True; nt = mat.node_tree
bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
bsdf.inputs["Metallic"].default_value = 0.0; bsdf.inputs["Roughness"].default_value = 0.9
vc = next((n for n in nt.nodes if n.type == "VERTEX_COLOR"), None) or nt.nodes.new("ShaderNodeVertexColor")
vc.layer_name = "Col"; nt.links.new(vc.outputs["Color"], bsdf.inputs["Base Color"])

OBJS = {}
for i, k in enumerate(KINDS):
    for j, fn in enumerate((low, far)):
        ob = fn(k); ob.data.materials.append(mat); ob.location = (i * 14, j * 14, 0); OBJS[ob.name] = ob
RESULT = {n: len(o.data.polygons) for n, o in OBJS.items()}
print("RESULT", RESULT)

def export_all(folder):
    for n, ob in OBJS.items():
        for o in sc.objects: o.select_set(False)
        loc = ob.location.copy(); ob.location = (0, 0, 0); ob.select_set(True); bpy.context.view_layer.objects.active = ob
        bpy.ops.export_scene.gltf(filepath=os.path.join(folder, n + ".glb"), use_selection=True, export_format='GLB', export_yup=True,
            export_normals=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_materials='EXPORT')
        ob.location = loc

if "--" in sys.argv and len(sys.argv) > sys.argv.index("--") + 1: export_all(sys.argv[sys.argv.index("--") + 1])
