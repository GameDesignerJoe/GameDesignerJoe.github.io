# Second Spring: walk stop (ASSETS.md #15). Run inside Blender:
#   g = {"__file__": p}; exec(compile(open(p).read(), p, "exec"), g)
# or windowless: blender -b --factory-startup --python bg_export.py -- stop.py stop.glb
# Builds scene "SS_Stop". A shelter where dog walks started, and one post to wait at: the walker came here, the dogs were
# clipped on, off they went. Sizes are BEFORE the game's humanScale (2), same plan as the old in-code stop (back wall at
# z = -0.9, front posts at x = +-2.5, the bench along the back, the post at (3.6, 0.6)), so its colliders still fit.
# Built to LOOK.md: a cream back wall framed in deep green, a green roof sloping to the back with a cream fascia, a green
# bench, a timetable board, a stop flag on a pole, and the waiting post: green, a cream hook, a salmon lead left on it,
# a water bowl at its foot. Flat-shaded. No two parts share a face plane facing the same way (see tools/zfight.py).
# Origin at the pad's ground centre; the open front faces +Z in the game.
import bpy, bmesh, math, random
from mathutils import Vector, Matrix
def V(*a): return Vector(a[0] if len(a) == 1 else a)

sc = bpy.data.scenes.get("SS_Stop") or bpy.data.scenes.new("SS_Stop")
if bpy.context.window: bpy.context.window.scene = sc   # (no window when run with blender -b)
o = bpy.data.objects.get("stop")
if o: me = o.data; bpy.data.objects.remove(o, do_unlink=True); bpy.data.meshes.remove(me)

CREAM, GREEN, SALMON, DARK, CONC, GRASS, GRASS2, CREAM2 = (
    (.80, .74, .56, 1), (.06, .16, .08, 1), (.76, .44, .35, 1), (.10, .10, .12, 1), (.44, .42, .36, 1),
    (.56, .52, .22, 1), (.44, .44, .17, 1), (.86, .82, .70, 1))
PAL = [CREAM, GREEN, SALMON, DARK, CONC, GRASS, GRASS2, CREAM2]

def G(v): return V((v.x, -v.z, v.y))   # game -> Blender

rnd = random.Random(15)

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

    # ================= the shelter =================
    box(-3.2, 3.2, -.2, .06, -1.3, 1.5, CONC)                                                # pad
    box(-2.45, 2.45, .06, 2.5, -1.0, -.86, CREAM)                                             # back wall
    for sx in (-1, 1):
        box(min(sx * 2.45, sx * 2.6), max(sx * 2.45, sx * 2.6), .06, 2.56, -1.06, -.8, GREEN)   # back posts, either end of the wall
        box(sx * 2.5 - .08, sx * 2.5 + .08, .06, 2.72, .92, 1.08, GREEN)                     # front posts
        box(min(sx * 2.42, sx * 2.58), max(sx * 2.42, sx * 2.58), 2.2, 2.3, -.8, .92, GREEN)  # side rails tying them
    box(-2.45, 2.45, 2.5, 2.56, -1.06, -.8, GREEN)                                            # wall head
    # the roof: one green slab, high at the front, down to the back, with a cream fascia along its front edge
    RF, RB, ZF2, ZB2, RT = 2.84, 2.62, 1.45, -1.3, .12
    A = [bm.verts.new(G(V((x, y, z)))) for x in (-2.85, 2.85) for (y, z) in ((RF, ZF2), (RB, ZB2), (RB + RT, ZB2), (RF + RT, ZF2))]
    for q in ((0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)): face([A[i] for i in q], GREEN)
    box(-2.9, 2.9, RF - .12, RF + RT + .03, ZF2, ZF2 + .08, CREAM)
    # inside: the bench along the wall, a timetable board above it
    for x in (-1.5, 1.5):
        box(x - .05, x + .05, .06, .5, -.8, -.2, CREAM)
    for (za, zb) in ((-.78, -.5), (-.47, -.19)): box(-1.8, 1.8, .5, .58, za, zb, GREEN)
    box(-2.0, -.6, 1.25, 2.05, -.86, -.82, GREEN); box(-1.9, -.7, 1.35, 1.95, -.82, -.80, CREAM2)   # timetable
    for k in range(5): box(-1.8, -1.0 + (k % 2) * .2, 1.45 + k * .1, 1.49 + k * .1, -.80, -.79, DARK)
    box(.4, 1.8, 1.4, 1.9, -.86, -.82, GREEN); box(.5, 1.7, 1.5, 1.8, -.82, -.80, SALMON)             # a little map
    # the stop flag: a pole at the front corner, a green disc with a cream ring
    box(-3.05, -2.95, .06, 3.3, 1.15, 1.25, CREAM)
    n = 12; FY, FZ0 = 3.0, 1.25
    def disc(cx, cy, z0, z1, r, col):
        Aa = [bm.verts.new(G(V((cx + r * math.cos(k * 2 * math.pi / n), cy + r * math.sin(k * 2 * math.pi / n), z0)))) for k in range(n)]
        Bb = [bm.verts.new(G(V((cx + r * math.cos(k * 2 * math.pi / n), cy + r * math.sin(k * 2 * math.pi / n), z1)))) for k in range(n)]
        for k in range(n): m = (k + 1) % n; face([Aa[k], Aa[m], Bb[m], Bb[k]], col)
        face(Aa[::-1], col); face(Bb, col)
    disc(-3.0, FY, FZ0, FZ0 + .06, .45, CREAM); disc(-3.0, FY, FZ0 + .06, FZ0 + .1, .34, GREEN)
    # ================= the post to wait at =================
    PX, PZ = 3.6, .6
    box(PX - .1, PX + .1, -.2, 1.3, PZ - .1, PZ + .1, GREEN)
    box(PX - .13, PX + .13, 1.3, 1.38, PZ - .13, PZ + .13, CREAM); prism(PX, PZ, .07, .07, 1.38, 1.5, 6, CREAM)
    box(PX - .04, PX + .04, 1.0, 1.08, PZ + .1, PZ + .28, CREAM2); box(PX - .04, PX + .04, 1.0, 1.16, PZ + .24, PZ + .3, CREAM2)   # the hook
    box(PX - .03, PX + .03, .5, 1.0, PZ + .22, PZ + .27, SALMON)                             # the lead, left on it
    box(PX - .03, PX + .03, .44, .52, PZ + .12, PZ + .44, SALMON); box(PX - .03, PX + .03, .44, .7, PZ + .38, PZ + .44, SALMON)
    prism(PX + .45, PZ + .35, .2, .26, 0, .12, 10, GREEN); prism(PX + .45, PZ + .35, .18, .18, .12, .13, 10, DARK)  # a water bowl
    prism(2.95, 1.35, .22, .22, .06, .85, 8, GREEN); prism(2.95, 1.35, .25, .25, .85, .93, 8, CREAM)    # a bin by the front post
    tuft(PX - .25, PZ - .3, 4, .45); tuft(-3.3, 1.5, 4, .5); tuft(3.4, -1.4, 5, .55); tuft(-3.4, -1.2, 3, .4)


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

NEAR = build("stop"); NEAR.data.materials.append(mat)

def export(ob, path):
    for s in bpy.data.scenes:   # clear selection everywhere: a mesh left selected in another scene's view layer would ride along
        for vl in s.view_layers:
            for o in vl.objects:
                if o is not None: o.select_set(False, view_layer=vl)
    bpy.context.window.scene = ob.users_scene[0]; ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.export_scene.gltf(filepath=path, use_selection=True, export_format='GLB', export_yup=True,
        export_normals=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_materials='EXPORT')

RESULT = {"stop": len(NEAR.data.polygons), "dims": tuple(round(d, 2) for d in NEAR.dimensions)}
