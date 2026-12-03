# Second Spring: exercise yard (ASSETS.md #13). Run inside Blender:
#   g = {"__file__": p}; exec(compile(open(p).read(), p, "exec"), g)
# or windowless: blender -b --factory-startup --python bg_export.py -- yard.py yard.glb
# Builds scene "SS_Yard". Fenced grass, a human-height fountain, one ball: the yard was made for people, so everything
# in it is at their size and nobody uses it. Sizes are BEFORE the game's humanScale (2), same plan as the old in-code yard
# (14 x 14 fence, the gate on +x where the note post stands, fountain at (-3, -3), ball, bench, treadmill).
# Built to LOOK.md: cream posts, deep-green rails and caps, a cream-and-green gate left open, a concrete fountain with a
# cream bowl, a salmon ball, a green bench, a treadmill with grass growing through the belt. Flat-shaded throughout.
# No two parts share a face plane facing the same way (z-fighting: see tools/zfight.py): rails end on post faces,
# details sit proud. Origin at the yard's ground centre; the gate faces +X in the game.
import bpy, bmesh, math, random
from mathutils import Vector, Matrix
def V(*a): return Vector(a[0] if len(a) == 1 else a)

sc = bpy.data.scenes.get("SS_Yard") or bpy.data.scenes.new("SS_Yard")
if bpy.context.window: bpy.context.window.scene = sc   # (no window when run with blender -b)
o = bpy.data.objects.get("yard")
if o: me = o.data; bpy.data.objects.remove(o, do_unlink=True); bpy.data.meshes.remove(me)

CREAM, GREEN, SALMON, DARK, CONC, GRASS, GRASS2, CREAM2 = (
    (.80, .74, .56, 1), (.06, .16, .08, 1), (.76, .44, .35, 1), (.10, .10, .12, 1), (.44, .42, .36, 1),
    (.56, .52, .22, 1), (.44, .44, .17, 1), (.86, .82, .70, 1))
PAL = [CREAM, GREEN, SALMON, DARK, CONC, GRASS, GRASS2, CREAM2]

def G(v): return V((v.x, -v.z, v.y))   # game -> Blender

H = 7.0                    # half the fence square
rnd = random.Random(13)

def build(name):
    bm = bmesh.new(); ci = bm.faces.layers.int.new("ci")
    def face(vs, col):
        f = bm.faces.new(vs); f[ci] = PAL.index(col); return f
    def box(xa, xb, ya, yb, za, zb, col, rot=0.0, about=(0, 0)):   # axis box, optionally turned about game Y round a point
        c, s = math.cos(rot), math.sin(rot)
        def P(x, y, z):
            x, z = x - about[0], z - about[1]; return G(V((about[0] + x * c + z * s, y, about[1] - x * s + z * c)))
        Q = [bm.verts.new(P(x, y, z)) for x in (xa, xb) for y in (ya, yb) for z in (za, zb)]
        for q in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)): face([Q[i] for i in q], col)
    def prism(cx, cz, r0, r1, y0, y1, n, col, top=None):   # an n-sided upright prism (or frustum, r0 at the bottom)
        A = [bm.verts.new(G(V(cx + r0 * math.cos((k + .5) * 2 * math.pi / n), y0, cz + r0 * math.sin((k + .5) * 2 * math.pi / n)))) for k in range(n)]
        B = [bm.verts.new(G(V(cx + r1 * math.cos((k + .5) * 2 * math.pi / n), y1, cz + r1 * math.sin((k + .5) * 2 * math.pi / n)))) for k in range(n)]
        for k in range(n): m = (k + 1) % n; face([A[k], A[m], B[m], B[k]], col)
        face(A[::-1], col); face(B, top or col)
    def tuft(cx, cz, n, h, y=0.0):
        for k in range(n):
            a = rnd.random() * 6.28; lean = .15 + rnd.random() * .45; L = h * (.6 + rnd.random() * .6)
            base = V((cx + math.cos(a) * .06, y, cz + math.sin(a) * .06)); tip = base + V((math.cos(a) * math.sin(lean), math.cos(lean), math.sin(a) * math.sin(lean))) * L
            side = V((-math.sin(a), 0, math.cos(a))) * .05; back = V((math.cos(a), 0, math.sin(a))) * -.04
            a1, b1, c1, t = (bm.verts.new(G(base - side)), bm.verts.new(G(base + side)), bm.verts.new(G(base + back)), bm.verts.new(G(tip)))
            col = GRASS if rnd.random() < .6 else GRASS2
            face([a1, b1, t], col); face([b1, c1, t], col); face([c1, a1, t], col); face([a1, c1, b1], col)   # a thin wedge

    # ================= the fence =================
    # posts along each side; on +x the gate posts stand at z = +-1.2 in place of the middle one
    PW, RW = .08, .035                     # post and rail half-widths
    side_pts = [-H + 2 * H * j / 6 for j in range(7)]
    def post(x, z, tall=False):
        top = 1.45 if tall else 1.15; w = .11 if tall else PW
        box(x - w, x + w, -.2, top, z - w, z + w, CREAM)
        box(x - w - .03, x + w + .03, top, top + .07, z - w - .03, z + w + .03, GREEN)     # a cap
        if tall: prism(x, z, .07, .07, top + .07, top + .19, 6, GREEN)                    # and a knob on the gate posts
    def rail(a, b):                        # two green rails from post face to post face, a and b are (x, z, half-width)
        (xa, za, wa), (xb, zb, wb) = a, b
        for y in (.5, .95):
            if xa == xb: box(xa - RW, xa + RW, y - .04, y + .04, min(za, zb) + (wa if za < zb else wb), max(za, zb) - (wb if za < zb else wa), GREEN)
            else: box(min(xa, xb) + (wa if xa < xb else wb), max(xa, xb) - (wb if xa < xb else wa), y - .04, y + .04, za - RW, za + RW, GREEN)
    posts = set()
    for t in side_pts:
        for p in ((-H, t), (t, -H), (t, H)): posts.add(p)
        if abs(t) > 1.5: posts.add((H, t))
    for (x, z) in posts: post(x, z)
    gp = [(H, -1.2), (H, 1.2)]
    for (x, z) in gp: post(x, z, True)
    pts = lambda L: [(x, z, PW) for (x, z) in L]
    for i in range(6):
        a, b = side_pts[i], side_pts[i + 1]
        rail((-H, a, PW), (-H, b, PW)); rail((a, -H, PW), (b, -H, PW)); rail((a, H, PW), (b, H, PW))
        if a > 1.5 or b < -1.5: rail((H, a, PW), (H, b, PW))
    rail((H, side_pts[2], PW), (H, -1.2, .11)); rail((H, 1.2, .11), (H, side_pts[4], PW))
    # the gate: cream top and bottom rails, green bars, hinged on the -z gate post and left open into the yard
    hz = -1.2 + .11; L = 2.4 - .22; ang = math.radians(-72); about = (H, hz)
    box(H - .045, H + .045, .2, .29, hz, hz + L, CREAM, ang, about)
    box(H - .045, H + .045, 1.05, 1.14, hz, hz + L, CREAM, ang, about)
    for k in range(7):
        z = hz + .06 + k * (L - .12) / 6
        box(H - .025, H + .025, .29, 1.05, z - .03, z + .03, GREEN, ang, about)
    box(H - .05, H + .05, .55, .65, hz + L - .1, hz + L - .02, GREEN, ang, about)          # the latch
    # a little gravel apron at the gate, and tufts along the fence where the mower can't reach
    box(H - .6, H + .6, -.2, .03, -.9, .9, CONC)
    for (x, z) in list(posts)[::2]: tuft(x + rnd.uniform(-.25, .25), z + rnd.uniform(-.25, .25), 3, .45)

    # ================= the fountain: a drinking fountain at exactly person height =================
    FX, FZ = -3.0, -3.0
    prism(FX, FZ, .46, .40, 0, .12, 8, CONC)                    # footing
    prism(FX, FZ, .26, .22, .12, 1.0, 8, CONC)                  # pedestal
    prism(FX, FZ, .30, .50, 1.0, 1.16, 8, CREAM)                # bowl
    prism(FX, FZ, .38, .38, 1.16, 1.18, 8, DARK)                # water standing in it
    box(FX - .03, FX + .03, 1.18, 1.36, FZ - .03, FZ + .03, GREEN)            # the spout
    box(FX - .03, FX + .03, 1.30, 1.36, FZ + .03, FZ + .16, GREEN)
    box(FX - .05, FX + .05, .98, 1.06, FZ + .48, FZ + .55, SALMON)            # the push button, on the yard side
    box(FX - .06, FX + .06, .70, .82, FZ + .22, FZ + .26, GREEN)              # a little plate on the pedestal
    tuft(FX + .55, FZ - .2, 4, .4); tuft(FX - .4, FZ + .5, 3, .35)

    # ================= the ball: one, salmon, lying where it stopped =================
    r = bmesh.ops.create_icosphere(bm, subdivisions=2, radius=.55, matrix=Matrix.Translation(G(V((2.2, .5, 1.4)))))
    for f in {f for v in r["verts"] for f in v.link_faces}:
        cz = f.calc_center_median().z
        f[ci] = PAL.index(CREAM2 if abs(cz - .5) < .07 else SALMON)                          # a pale band round its middle

    # ================= the bench, facing into the yard =================
    BX, BZ = 2.0, -4.6
    for sx in (-1, 1):
        box(BX + sx - .05, BX + sx + .05, 0, .45, BZ - .25, BZ + .23, CREAM)                 # legs
        box(BX + sx - .05, BX + sx + .05, .45, 1.0, BZ - .25, BZ - .17, CREAM)               # back uprights
    for (za, zb) in ((-.24, -.02), (.0, .22)): box(BX - 1.2, BX + 1.2, .45, .52, BZ + za, BZ + zb, GREEN)
    for (ya, yb) in ((.66, .76), (.84, .94)): box(BX - 1.2, BX + 1.2, ya, yb, BZ - .32, BZ - .25, GREEN)
    tuft(BX - 1.3, BZ + .1, 3, .35)

    # ================= the treadmill nobody has walked on =================
    TX0, TX1, TZ0, TZ1 = -4.4, -2.8, 3.05, 3.75
    box(TX0, TX1, 0, .22, TZ0, TZ1, DARK)                                                    # deck and belt
    box(TX0 + .02, TX1 + .04, .02, .28, TZ0 - .08, TZ0, GREEN)                               # side rails
    box(TX0 + .02, TX1 + .04, .02, .28, TZ1, TZ1 + .08, GREEN)
    box(TX1 + .04, TX1 + .12, .0, .14, TZ0 + .05, TZ1 - .05, CONC)                           # the step at the back
    for z in (TZ0 - .04, TZ1 + .04):
        box(TX0 + .1, TX0 + .18, .28, 1.3, z - .035, z + .035, CREAM)                        # uprights
        box(TX0 + .3, TX0 + .9, 1.0, 1.06, z - .03, z + .03, GREEN)                          # handrails
        box(TX0 + .18, TX0 + .3, 1.0, 1.06, z - .03, z + .03, GREEN)
    box(TX0 + .02, TX0 + .3, 1.3, 1.5, TZ0 - .12, TZ1 + .12, CREAM)                          # console
    box(TX0 + .3, TX0 + .32, 1.36, 1.46, TZ0 + .12, TZ1 - .12, DARK)                         # its screen, dark
    box(TX0 + .3, TX0 + .33, 1.33, 1.37, TZ1 - .08, TZ1 - .02, SALMON)                       # a stop key
    tuft(TX0 + .7, TZ0 + .35, 5, .55, .22); tuft(TX1 - .35, TZ0 + .2, 4, .45, .22); tuft(TX1 + .3, TZ1 + .2, 4, .5)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ca = me.color_attributes.new("Col", 'FLOAT_COLOR', 'CORNER'); idx = me.attributes["ci"].data
    for p in me.polygons:
        p.use_smooth = False
        for li in p.loop_indices: ca.data[li].color = PAL[idx[p.index].value]
    for a in ("ci", "sharp_edge", "sharp_face"):
        if a in me.attributes: me.attributes.remove(me.attributes[a])
    me.color_attributes.active_color = ca
    ob = bpy.data.objects.new(name, me); sc.collection.objects.link(ob)
    return ob

mat = bpy.data.materials.get("SS_Matte_VCol") or bpy.data.materials.new("SS_Matte_VCol")
mat.use_nodes = True; nt = mat.node_tree
bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
bsdf.inputs["Metallic"].default_value = 0.0; bsdf.inputs["Roughness"].default_value = 0.9
vc = next((n for n in nt.nodes if n.type == "VERTEX_COLOR"), None) or nt.nodes.new("ShaderNodeVertexColor")
vc.layer_name = "Col"; nt.links.new(vc.outputs["Color"], bsdf.inputs["Base Color"])

NEAR = build("yard"); NEAR.data.materials.append(mat)

def export(ob, path):
    for s in bpy.data.scenes:   # clear selection everywhere: a mesh left selected in another scene's view layer would ride along
        for vl in s.view_layers:
            for o in vl.objects:
                if o is not None: o.select_set(False, view_layer=vl)
    bpy.context.window.scene = ob.users_scene[0]; ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.export_scene.gltf(filepath=path, use_selection=True, export_format='GLB', export_yup=True,
        export_normals=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_materials='EXPORT')

RESULT = {"yard": len(NEAR.data.polygons), "dims": tuple(round(d, 2) for d in NEAR.dimensions)}
