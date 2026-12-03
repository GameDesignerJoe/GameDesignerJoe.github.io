# Second Spring: snack stop (ASSETS.md #12). Run inside Blender:
#   g = {"__file__": p}; exec(compile(open(p).read(), p, "exec"), g)
# Builds scene "SS_Snack"; export() writes a GLB. Three of them, along the paths near the Hall.
# "A snack dispenser, and one exercise bike nobody rode." The dispenser is a feeder in the pet-shop sense: a hopper of kibble
# you can see through a window, a chute, a bowl on the ground, one big button. Beside it, three metres off, an exercise bike
# with a folded towel still on the bars and grass growing up through it.
# Sizes are BEFORE the game's humanScale (2). Keeps the old layout: dispenser at the origin (collider r .8), bike at x 3
# (collider r .6), the notice post the game stands at z 3.4 in front, left clear.
# LOOK.md: cream structure, deep-green trim, salmon accents (kibble, button, towel), olive-gold grass. Flat-shaded.
# Origin at ground centre; the front faces +Z in the game (-Y in Blender).
import bpy, bmesh, math, random
from mathutils import Vector

sc = bpy.data.scenes.get("SS_Snack") or bpy.data.scenes.new("SS_Snack")
if bpy.context.window: bpy.context.window.scene = sc   # (no window when run with blender -b)
o = bpy.data.objects.get("snack")
if o: me = o.data; bpy.data.objects.remove(o, do_unlink=True); bpy.data.meshes.remove(me)

CREAM, GREEN, SALMON, DARK, CONC, KIBBLE, GRASS, GRASS2 = (
    (.80, .74, .56, 1), (.06, .16, .08, 1), (.76, .44, .35, 1), (.10, .10, .12, 1), (.44, .42, .36, 1),
    (.55, .30, .18, 1), (.56, .52, .22, 1), (.44, .44, .17, 1))
PAL = [CREAM, GREEN, SALMON, DARK, CONC, KIBBLE, GRASS, GRASS2]

def G(p): return Vector((p.x, -p.z, p.y))   # game -> Blender
V = lambda x, y, z: Vector((x, y, z))
UP = V(0, 1, 0)

def build(name):
    bm = bmesh.new(); ci = bm.faces.layers.int.new("ci"); rnd = random.Random(12)
    def face(vs, col): f = bm.faces.new(vs); f[ci] = PAL.index(col); return f
    def obox(c, ax, ay, az, sx, sy, sz, col):
        ax, ay, az = ax.normalized() * sx / 2, ay.normalized() * sy / 2, az.normalized() * sz / 2
        P = [bm.verts.new(G(c + i * ax + j * ay + k * az)) for i in (-1, 1) for j in (-1, 1) for k in (-1, 1)]
        for q in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)): face([P[i] for i in q], col)
    def box(xa, xb, ya, yb, za, zb, col): obox(V((xa + xb) / 2, (ya + yb) / 2, (za + zb) / 2), V(1, 0, 0), UP, V(0, 0, 1), xb - xa, yb - ya, zb - za, col)
    def beam(a, b, w, col):
        d = b - a; ref = UP if abs(d.normalized().y) < .9 else V(1, 0, 0)
        u = d.cross(ref).normalized(); v = d.cross(u).normalized(); obox((a + b) / 2, d, u, v, d.length, w, w, col)
    def cyl(c, axis, r, h, n, col, cap=None):
        axis = axis.normalized(); ref = UP if abs(axis.y) < .9 else V(1, 0, 0)
        u = axis.cross(ref).normalized(); v = axis.cross(u).normalized()
        ring = lambda t: [bm.verts.new(G(c + axis * t + (u * math.cos(k * 2 * math.pi / n) + v * math.sin(k * 2 * math.pi / n)) * r)) for k in range(n)]
        A, B = ring(-h / 2), ring(h / 2)
        for k in range(n): m = (k + 1) % n; face([A[k], A[m], B[m], B[k]], col)
        face(A[::-1], cap or col); face(B, cap or col)
    def frustum(y0, y1, b0, b1, d0, d1, col):   # a box wider at the top (the hopper)
        P = [bm.verts.new(G(V(sx * (b0 if y == y0 else b1), y, sz * (d0 if y == y0 else d1)))) for y in (y0, y1) for (sx, sz) in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        face(P[0:4][::-1], col); face(P[4:8], col)
        for k in range(4): m = (k + 1) % 4; face([P[k], P[m], P[4 + m], P[4 + k]], col)
    def tuft(cx, cz, n, h):
        for k in range(n):
            a = rnd.random() * 6.28; lean = .15 + rnd.random() * .45; L = h * (.6 + rnd.random() * .6)
            base = V(cx + math.cos(a) * .06, 0, cz + math.sin(a) * .06); tip = base + V(math.cos(a) * math.sin(lean), math.cos(lean), math.sin(a) * math.sin(lean)) * L
            side = V(-math.sin(a), 0, math.cos(a)) * .05
            back = V(math.cos(a), 0, math.sin(a)) * -.04
            a1, b1, c1, t = (bm.verts.new(G(base - side)), bm.verts.new(G(base + side)), bm.verts.new(G(base + back)), bm.verts.new(G(tip)))
            col = GRASS if rnd.random() < .6 else GRASS2
            face([a1, b1, t], col); face([b1, c1, t], col); face([c1, a1, t], col); face([a1, c1, b1], col)   # a thin wedge
    # ================= the dispenser =================
    box(-1.0, 1.0, -.5, .08, -.9, 1.1, CONC)                         # pad
    box(-.5, .5, .08, 1.6, -.45, .45, CREAM)                        # body
    box(-.53, .53, .08, .3, -.48, .48, GREEN)                       # green kick band
    frustum(1.6, 2.4, .45, .62, .4, .56, CREAM)                     # hopper
    # the window on the hopper's front: green frame, kibble up to two-thirds, dark glass above
    def on_hopper(y): return .4 + (.56 - .4) * (y - 1.6) / .8 + .01  # the front face's z at height y
    for (ya, yb, col, w) in ((1.68, 2.08, KIBBLE, .34), (2.08, 2.3, DARK, .37)):
        P = [bm.verts.new(G(V(sx * w, y, on_hopper(y) + .012))) for (sx, y) in ((-1, ya), (1, ya), (1, yb), (-1, yb))]; face(P, col)
    for (y, w) in ((1.65, .4), (2.33, .44)):
        box(-w, w, y - .03, y + .03, on_hopper(y) - .02, on_hopper(y) + .05, GREEN)
    box(-.68, .68, 2.4, 2.55, -.62, .62, GREEN)                     # lid
    box(-.1, .1, 2.55, 2.68, -.1, .1, GREEN); box(-.14, .14, 2.68, 2.74, -.14, .14, GREEN)
    # the front: a dark screen, one big salmon button, the chute, a bowl on the ground
    box(-.3, .3, 1.2, 1.45, .45, .48, DARK)
    cyl(V(0, .98, .5), V(0, 0, 1), .13, .08, 10, SALMON)
    box(-.16, .16, .45, .75, .45, .62, GREEN)                       # chute mouth
    beam(V(0, .5, .58), V(0, .3, .78), .2, GREEN)
    cyl(V(0, .17, .9), UP, .42, .18, 12, GREEN, cap=GREEN)            # the bowl
    cyl(V(0, .27, .9), UP, .34, .03, 12, KIBBLE)                      # what's in it
    tuft(-.85, -.7, 5, .5); tuft(.9, .8, 4, .4)
    # ================= the bike nobody rode =================
    X = 3.0
    box(X - .5, X + .5, -.4, .04, -.85, .85, CONC)
    for z in (-.6, .6): box(X - .45, X + .45, .04, .14, z - .07, z + .07, GREEN)   # feet
    beam(V(X, .1, -.6), V(X, 1.0, -.38), .12, GREEN)                 # seat post
    beam(V(X, .1, .6), V(X, 1.3, .42), .12, GREEN)                   # bar post
    beam(V(X, .5, -.48), V(X, .55, .45), .12, GREEN)                 # down tube
    cyl(V(X, .5, .35), V(1, 0, 0), .38, .1, 12, DARK, cap=DARK)       # flywheel
    cyl(V(X, .5, .35), V(1, 0, 0), .1, .16, 8, CREAM)                 # its hub
    for s in (-1, 1): beam(V(X + s * .1, .5, .35), V(X + s * .22, .5 + .16 * s, .35 + .16), .06, CREAM)   # cranks
    box(X - .17, X + .17, 1.0, 1.1, -.55, -.2, CREAM)                # seat
    beam(V(X - .32, 1.32, .44), V(X + .32, 1.32, .44), .08, CREAM)   # handlebars
    for s in (-1, 1): box(X + s * .32 - .05, X + s * .32 + .05, 1.25, 1.39, .39, .49, SALMON)   # grips
    box(X - .1, X + .1, 1.36, 1.46, .36, .5, DARK)                   # the little console, off
    box(X - .24, X + .06, 1.46, 1.54, .3, .58, SALMON)               # a towel, still folded, lying on the console
    tuft(X - .1, .42, 6, .9); tuft(X + .25, -.62, 5, .6); tuft(X - .35, .75, 4, .5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ca = me.color_attributes.new("Col", 'FLOAT_COLOR', 'CORNER'); idx = me.attributes["ci"].data
    for p in me.polygons:
        p.use_smooth = False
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

NEAR = build("snack"); NEAR.data.materials.append(mat)

def export(ob, path):
    for s in bpy.data.scenes:   # clear selection everywhere: a mesh left selected in another scene's view layer would ride along
        for vl in s.view_layers:
            for o in vl.objects:
                if o is not None: o.select_set(False, view_layer=vl)
    bpy.context.window.scene = ob.users_scene[0]; ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.export_scene.gltf(filepath=path, use_selection=True, export_format='GLB', export_yup=True,
        export_normals=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_materials='EXPORT')

RESULT = {"snack": len(NEAR.data.polygons), "dims": tuple(round(d, 2) for d in NEAR.dimensions)}
