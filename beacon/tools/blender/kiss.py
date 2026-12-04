# Second Spring: The Kiss, rebuilt to Joe's reference (ASSETS.md "Done": The Kiss, ♻️). Run inside Blender:
#   g = {"__file__": p}; exec(compile(open(p).read(), p, "exec"), g)
# or windowless: blender -b --factory-startup --python bg_export.py -- kiss.py kiss.glb
# Builds scene "SS_Kiss", object "kiss". World size (landmarks are not scaled): a low plinth 1.5 m tall, 4.6 m in radius at
# its step, and the pair 18 m tall on it, so 19.5 m in all (the game's top is 19 m with half a metre sunk).
# To the reference (a cubist stone pair, four views): two people kissing, his head bowed to her, hers lifted to him;
# his arms round her back at the waist, hers up round his neck. From the hips down the two bodies are ONE block that
# meets the plinth whole (no legs, no feet: long robes or legs read as a single mass), narrowing a little at the knees
# and swelling at the hips, which sit about halfway up. Lean, not bulbous.
# Sharp cuts, soft material: the body is modelled as one metaball form (both figures in one family, so they fuse),
# meshed, then reduced to large planar facets, the reference's chisel cuts. The facets keep their edges, but each
# corner's normal is bent part way toward its neighbours' (SOFT), so the light turns softly across them like matte
# stone, not the hard glitter of tilted triangles. One flat warm stone colour; no baked shade (LOOK.md).
# The plinth: a concrete step, a cream drum with a deep-green band and a green-framed plaque on the front (+Z), a pale lip.
# (The first Kiss is kept as tools/blender/src/kiss_source.glb: ?oldkiss in the game.)
# No two parts share a face plane facing the same way (see tools/zfight.py). Origin at the plinth's ground centre.
import bpy, bmesh, math
from mathutils import Vector, Quaternion
def V(*a): return Vector(a[0] if len(a) == 1 else a)

sc = bpy.data.scenes.get("SS_Kiss") or bpy.data.scenes.new("SS_Kiss")
if bpy.context.window: bpy.context.window.scene = sc   # (no window when run with blender -b)
for n in ("kiss", "KissPair", "kiss_fig"):
    o = bpy.data.objects.get(n)
    if o: bpy.data.objects.remove(o, do_unlink=True)

STONE, CREAM, GREEN, CONC, CREAM2 = (.68, .64, .57, 1), (.80, .74, .56, 1), (.06, .16, .08, 1), (.44, .42, .36, 1), (.86, .82, .70, 1)
PAL = [STONE, CREAM, GREEN, CONC, CREAM2]
def G(v): return V((v[0], -v[2], v[1]))   # game -> Blender
Y0 = 1.5          # the plinth's top
K = .575          # a lone metaball at stiffness 2 and threshold .6 shows at .575 of its radius
FACETS = 900      # triangles in the reduced pair: big chisel cuts (the landmark budget is 15k; this is about the reference's count)
SOFT = .35        # how far each corner's normal bends from its facet toward its neighbours (0 hard facets, 1 smooth)

class Body:
    def __init__(s, name):
        s.mb = bpy.data.metaballs.new(name); s.mb.resolution = s.mb.render_resolution = .14; s.mb.threshold = .6
        s.ob = bpy.data.objects.new(name, s.mb); sc.collection.objects.link(s.ob)
    def ball(s, c, r):
        e = s.mb.elements.new(type='BALL'); e.co = G(V(c) + V((0, Y0, 0))); e.radius = r / K; e.stiffness = 2
    def bone(s, a, b, r):
        a, b = G(V(a) + V((0, Y0, 0))), G(V(b) + V((0, Y0, 0))); d = b - a
        e = s.mb.elements.new(type='CAPSULE'); e.co = (a + b) / 2; e.radius = r / K; e.stiffness = 2
        e.size_x = d.length / 2; e.rotation = V((1, 0, 0)).rotation_difference(d.normalized())
    def limb(s, pts):
        for (a, ra), (b, rb) in zip(pts, pts[1:]): s.bone(a, b, (ra + rb) / 2)
    def blob(s, c, radii, lean=0.0):   # an ellipsoid at c (y above the plinth), radii in game x, y, z; lean: degrees about game Z (+ tips its top to -X)
        e = s.mb.elements.new(type='ELLIPSOID'); e.co = G(V(c) + V((0, Y0, 0))); e.radius = 1 / K; e.stiffness = 2
        e.size_x, e.size_y, e.size_z = radii[0], radii[2], radii[1]
        e.rotation = Quaternion((0, -1, 0), math.radians(lean))

P = Body("KissPair")
# ---- the block, hips down: his half (-X) and hers (+X), fused; it starts under the plinth's top so it meets it whole ----
for (y, hx, hr, sx, sr, z) in ((-.6, -1.2, 1.55, 1.2, 1.5, 1.85), (1.6, -1.15, 1.5, 1.15, 1.45, 1.8), (3.8, -1.1, 1.38, 1.1, 1.32, 1.65),
                               (5.8, -1.1, 1.34, 1.1, 1.28, 1.6), (7.6, -1.2, 1.48, 1.2, 1.42, 1.7), (9.0, -1.3, 1.55, 1.3, 1.5, 1.75)):
    P.blob((hx, y, 0), (hr, 1.45, z)); P.blob((sx, y, 0), (sr, 1.45, z * .97))
P.blob((-1.85, 9.3, -.2), (1.1, 1.3, 1.5)); P.blob((1.85, 9.2, -.2), (1.05, 1.25, 1.45))   # the hips and seats, halfway up
# ---- him: torso, shoulders, neck, head bowed to her ----
P.blob((-1.35, 10.9, 0), (1.12, 1.2, 1.25), 4)                 # waist
P.blob((-1.2, 12.7, 0), (1.25, 1.55, 1.55), -6)                # chest
for s in (1, -1): P.ball((-1.35, 14.25, s * 1.4), .72)         # shoulders
P.limb([((-1.3, 14.2, 0), .7), ((-.95, 15.2, 0), .6)])        # neck
P.blob((-.75, 16.2, .1), (.9, 1.15, .82), -42)              # head
P.blob((-.05, 15.75, .1), (.32, .48, .4), -42)                 # brow, nose and jaw, pressed to hers
# ---- her: torso, shoulders, neck, head lifted to him; a little smaller ----
P.blob((1.3, 10.8, 0), (.98, 1.15, 1.1), -6)                   # waist
P.blob((1.15, 12.4, 0), (1.12, 1.4, 1.35), 8)                  # chest
for s in (1, -1): P.ball((1.3, 13.8, s * 1.2), .62)         # shoulders
P.limb([((1.25, 13.7, 0), .58), ((.9, 14.6, 0), .5)])         # neck
P.blob((.62, 15.6, -.1), (.84, 1.05, .78), 44)               # head
P.blob((1.2, 15.95, -.1), (.78, .9, .85), 44)                 # her hair, gathered behind
P.blob((.0, 15.75, -.1), (.3, .42, .38), 44)                  # nose and lips
# ---- the arms: his round her back at the waist, hers round his neck ----
P.limb([((-1.35, 14.25, 1.4), .55), ((.1, 12.0, 1.7), .46), ((2.05, 11.6, .85), .42), ((2.3, 11.5, .2), .46)])
P.limb([((-1.35, 14.25, -1.4), .55), ((-.05, 11.7, -1.7), .46), ((1.95, 11.2, -.9), .42), ((2.2, 11.1, -.25), .46)])
P.limb([((1.3, 13.8, -1.2), .48), ((-.3, 15.0, -1.6), .4), ((-1.65, 14.9, -.75), .37), ((-1.95, 14.8, -.2), .4)])
P.limb([((1.3, 13.8, 1.2), .48), ((-.2, 15.2, 1.6), .4), ((-1.6, 15.2, .7), .37), ((-1.85, 15.1, .15), .4)])

# ---- mesh it, cut it into big facets ----
dg = sc.view_layers[0].depsgraph; dg.update()
me0 = bpy.data.meshes.new_from_object(P.ob.evaluated_get(dg))
tmp = bpy.data.objects.new("kiss_fig", me0); sc.collection.objects.link(tmp)
n0 = sum(len(p.vertices) - 2 for p in me0.polygons)
md = tmp.modifiers.new("dec", 'DECIMATE'); md.ratio = min(1, FACETS / max(n0, 1)); md.use_collapse_triangulate = True
dg.update(); fig = bpy.data.meshes.new_from_object(tmp.evaluated_get(dg))
bpy.data.objects.remove(tmp, do_unlink=True); bpy.data.meshes.remove(me0)
mb = P.ob.data; bpy.data.objects.remove(P.ob, do_unlink=True); bpy.data.metaballs.remove(mb)

bm = bmesh.new(); ci = bm.faces.layers.int.new("ci")
bm.from_mesh(fig); bpy.data.meshes.remove(fig)
# merge near-flat neighbours into big planes: the chisel cuts
bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(9), verts=bm.verts[:], edges=bm.edges[:])
for f in bm.faces: f[ci] = 0
# whatever of the block lies under the plinth's top is hidden in the plinth: drop the faces wholly below it
bmesh.ops.delete(bm, geom=[f for f in bm.faces if max(v.co.z for v in f.verts) < Y0 - .3], context='FACES')

# ======================= the plinth =======================
def face(vs, col):
    f = bm.faces.new(vs); f[ci] = PAL.index(col); return f
def prism(r0, r1, y0, y1, n, col, rot=.5):
    A = [bm.verts.new(G(V((r0 * math.cos((k + rot) * 2 * math.pi / n), y0, r0 * math.sin((k + rot) * 2 * math.pi / n))))) for k in range(n)]
    B = [bm.verts.new(G(V((r1 * math.cos((k + rot) * 2 * math.pi / n), y1, r1 * math.sin((k + rot) * 2 * math.pi / n))))) for k in range(n)]
    for k in range(n): m = (k + 1) % n; face([A[k], A[m], B[m], B[k]], col)
    face(A[::-1], col); face(B, col)
def box(xa, xb, ya, yb, za, zb, col):
    Q = [bm.verts.new(G(V((x, y, z)))) for x in (xa, xb) for y in (ya, yb) for z in (za, zb)]
    for q in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)): face([Q[i] for i in q], col)
N = 48   # rot .25 puts a flat face square to +Z, for the plaque
prism(4.6, 4.5, -.45, .3, N, CONC, rot=.25)             # the step (half a metre of it sinks into the ground in the game)
prism(4.0, 4.0, .3, 1.28, N, CREAM, rot=.25)            # the drum
prism(4.05, 4.05, .98, 1.12, N, GREEN, rot=.25)         # its band
prism(4.18, 4.1, 1.28, Y0, N, CREAM2, rot=.25)          # the lip the pair stands on
fz = 4.0 * math.cos(math.pi / N)
box(-1.2, 1.2, .42, .9, fz - .02, fz + .07, GREEN)      # the plaque: a green frame...
box(-1.02, 1.02, .5, .82, fz + .07, fz + .11, CREAM2)   # ...round a pale panel (its words are for the game to paint, if ever)

fig_faces = {f for f in bm.faces if f[ci] == 0}
bmesh.ops.recalc_face_normals(bm, faces=[f for f in bm.faces if f not in fig_faces])
bmesh.ops.triangulate(bm, faces=bm.faces[:])
for f in bm.faces: f.smooth = True
me = bpy.data.meshes.new("kiss"); bm.to_mesh(me); bm.free()
ca = me.color_attributes.new("Col", 'FLOAT_COLOR', 'CORNER'); idx = me.attributes["ci"].data
for p in me.polygons:
    for li in p.loop_indices: ca.data[li].color = PAL[idx[p.index].value]

# ---- normals: the pair's facets softened (SOFT); the plinth round at its sides, flat on its rims ----
vsum = [Vector((0, 0, 0)) for _ in me.vertices]
for p in me.polygons:
    if idx[p.index].value == 0:
        for vi in p.vertices: vsum[vi] += p.normal * p.area
nrm = [None] * len(me.loops)
for p in me.polygons:
    for li in p.loop_indices:
        vi = me.loops[li].vertex_index
        if idx[p.index].value == 0:
            sm = vsum[vi].normalized() if vsum[vi].length > 1e-9 else p.normal
            nrm[li] = (p.normal * (1 - SOFT) + sm * SOFT).normalized()
        elif abs(p.normal.z) < .3:   # a drum side: round
            co = me.vertices[vi].co; nrm[li] = Vector((co.x, co.y, 0)).normalized() if Vector((co.x, co.y)).length > 1e-6 else p.normal
            if abs(co.x) < 1.3 and co.y < -3.9 and abs(p.normal.y) > .99: nrm[li] = p.normal   # (the plaque's flat front)
        else: nrm[li] = p.normal.copy()
me.normals_split_custom_set(nrm)
me.attributes.remove(me.attributes["ci"])
me.color_attributes.active_color = ca

mat = bpy.data.materials.get("SS_Matte_VCol") or bpy.data.materials.new("SS_Matte_VCol")
mat.use_nodes = True; nt = mat.node_tree
bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
bsdf.inputs["Metallic"].default_value = 0.0; bsdf.inputs["Roughness"].default_value = 0.9
vc = next((n for n in nt.nodes if n.type == "VERTEX_COLOR"), None) or nt.nodes.new("ShaderNodeVertexColor")
vc.layer_name = "Col"; nt.links.new(vc.outputs["Color"], bsdf.inputs["Base Color"])
me.materials.append(mat)
NEAR = bpy.data.objects.new("kiss", me); sc.collection.objects.link(NEAR)
RESULT = {"kiss": sum(len(p.vertices) - 2 for p in me.polygons), "dims": tuple(round(d, 2) for d in NEAR.dimensions)}
