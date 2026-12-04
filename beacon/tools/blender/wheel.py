# Second Spring: the big wheel (ASSETS.md #16). Run inside Blender:
#   g = {"__file__": p}; exec(compile(open(p).read(), p, "exec"), g)
# or windowless: blender -b --factory-startup --python bg_export.py -- wheel.py wheel.glb
# Builds scene "SS_Wheel". The ferris wheel from the key art, at world size (landmarks are not scaled): same plan as the
# old in-code wheel (radius 38, hub 45 m up, rims at z = +-2.4, A-frame feet at (+-17, +-8), a 44 x 20 platform), so its
# colliders and its lamp still fit. Built to LOOK.md: chunky. Thick cream rims, fat spokes, a deep-green inner ring, a
# salmon hub on a green axle, cream A-frame legs with green braces, and big boxy pastel cabins with cream roofs hung
# between the rims. Three cabins are missing (rides for two; nobody came). A ticket booth on the platform.
# Flat-shaded. No two parts share a face plane facing the same way (see tools/zfight.py).
# Origin at the platform's ground centre; the wheel's face looks along +Z in the game.
import bpy, bmesh, math
from mathutils import Vector
def V(*a): return Vector(a[0] if len(a) == 1 else a)

sc = bpy.data.scenes.get("SS_Wheel") or bpy.data.scenes.new("SS_Wheel")
if bpy.context.window: bpy.context.window.scene = sc   # (no window when run with blender -b)
o = bpy.data.objects.get("wheel")
if o: me = o.data; bpy.data.objects.remove(o, do_unlink=True); bpy.data.meshes.remove(me)

CREAM, GREEN, SALMON, DARK, CONC, CREAM2, YEL, SAGE, PEACH = (
    (.80, .74, .56, 1), (.06, .16, .08, 1), (.76, .44, .35, 1), (.10, .10, .12, 1), (.44, .42, .36, 1),
    (.86, .82, .70, 1), (.86, .70, .30, 1), (.50, .60, .34, 1), (.88, .56, .34, 1))
PAL = [CREAM, GREEN, SALMON, DARK, CONC, CREAM2, YEL, SAGE, PEACH]
CABIN = [YEL, SAGE, SALMON, PEACH]

def G(v): return V((v.x, -v.z, v.y))   # game -> Blender

R, HH = 38.0, 45.0          # wheel radius (rim centreline) and hub height
RZ = 2.4                    # the two rims sit at z = +-RZ
NSEG = 64                   # segments round a rim
SLOTS, MISSING = 18, (3, 4, 11)

def build(name):
    bm = bmesh.new(); ci = bm.faces.layers.int.new("ci")
    def face(vs, col):
        f = bm.faces.new(vs); f[ci] = PAL.index(col); return f
    def quads(Q, col):   # eight corners as (x0/x1) x (y0/y1) x (z0/z1) -> six faces
        for q in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)): face([Q[i] for i in q], col)
    def box(xa, xb, ya, yb, za, zb, col):
        quads([bm.verts.new(G(V((x, y, z)))) for x in (xa, xb) for y in (ya, yb) for z in (za, zb)], col)
    def beam(p1, p2, w, d, col, hint=(0, 0, 1)):   # a square-section bar from p1 to p2: w across, d along the hint
        p1, p2 = V(p1), V(p2); a = (p2 - p1).normalized(); u = V(hint).cross(a).normalized(); v = a.cross(u).normalized()
        Q = []
        for s in (-1, 1):
            for t in (-1, 1):
                for e in (p1, p2): Q.append(bm.verts.new(G(e + u * (s * w / 2) + v * (t * d / 2))))
        # order: (s,t,end) -> reuse quads(): indices x=s, y=t, z=end
        quads(Q, col)
    def ring(r0, r1, z0, z1, n, col, cy=HH):   # a square-section annulus in the XY plane round the hub
        L = []
        for k in range(n):
            c, s = math.cos(k * 2 * math.pi / n), math.sin(k * 2 * math.pi / n)
            L.append([bm.verts.new(G(V((r * c, cy + r * s, z)))) for (r, z) in ((r0, z0), (r1, z0), (r1, z1), (r0, z1))])
        for k in range(n):
            A, B = L[k], L[(k + 1) % n]
            for j in range(4):
                jj = (j + 1) % 4; face([A[j], B[j], B[jj], A[jj]], col)
    def zcyl(cx, cy, r, z0, z1, n, col):   # a prism lying along z
        A = [bm.verts.new(G(V((cx + r * math.cos((k + .5) * 2 * math.pi / n), cy + r * math.sin((k + .5) * 2 * math.pi / n), z0)))) for k in range(n)]
        B = [bm.verts.new(G(V((cx + r * math.cos((k + .5) * 2 * math.pi / n), cy + r * math.sin((k + .5) * 2 * math.pi / n), z1)))) for k in range(n)]
        for k in range(n): m = (k + 1) % n; face([A[k], A[m], B[m], B[k]], col)
        face(A[::-1], col); face(B, col)

    # ================= the wheel =================
    for sz in (-1, 1):
        z = sz * RZ
        ring(R - 1.5, R + 1.5, z - 1.0, z + 1.0, NSEG, CREAM)               # the rim: thick and cream
        ring(R * .7 - .5, R * .7 + .5, z - .6, z + .6, 40, CREAM2)          # the inner ring
        for i in range(12):                                                  # fat spokes, hub to rim
            a = (i + .5) * 2 * math.pi / 12; c, s = math.cos(a), math.sin(a)
            beam((2.6 * c, HH + 2.6 * s, z), ((R - .6) * c, HH + (R - .6) * s, z), 1.2, 1.2, CREAM2)
    zcyl(0, HH, 3.6, -3.9, 3.9, 14, SALMON)                                   # the hub
    zcyl(0, HH, 1.6, -5.9, 5.9, 10, GREEN)                                    # the axle, through it

    # ================= the cabins: big pastel boxes riding on the rim =================
    for i in range(SLOTS):
        a = i * 2 * math.pi / SLOTS; bx, byy = R * math.cos(a), HH + R * math.sin(a)
        if i in MISSING:                                                     # nobody came: just the bracket
            zcyl(bx, byy, .5, -3.7, 3.7, 6, GREEN); continue
        col = CABIN[i % 4]; Yt = byy + 2.2
        box(bx - 3.6, bx + 3.6, Yt, Yt + .6, -4.1, 4.1, CREAM)              # roof, overhanging
        box(bx - 3.2, bx + 3.2, Yt - 5.4, Yt, -3.7, 3.7, col)               # body
        box(bx - 2.6, bx + 2.6, Yt - 3.4, Yt - 1.2, -3.74, 3.74, DARK)      # window band, front and back
        box(bx - 3.24, bx + 3.24, Yt - 3.4, Yt - 1.2, -2.6, 2.6, DARK)      # windows at the ends
        box(bx - 3.3, bx + 3.3, Yt - 5.46, Yt - 4.7, -3.8, 3.8, CREAM)       # a cream skirt round the floor

    # ================= the A-frame legs =================
    for sz in (-1, 1):
        top = (0, HH, sz * 4.7)
        for sx in (-1, 1): beam((sx * 17, -1.0, sz * 8), top, 1.8, 1.8, CREAM, hint=(0, 1, 0))
        for y in (16.0, 30.0):   # green braces between the two legs on this side
            f = (y + 1.0) / (HH + 1.0); x = 17 * (1 - f) - .2; z = sz * (8 + (4.7 - 8) * f)
            beam((-x, y, z), (x, y, z), .8, .8, GREEN, hint=(0, 0, 1))

    # ================= the platform, steps and a ticket booth =================
    box(-22, 22, -1.3, 1.2, -10, 10, CONC)                                    # platform
    for k in range(3): box(-4, 4, -.6 + k * .6, k * .6, 10, 10 + (3 - k) * 1.0, GREEN)   # steps up to it
    for (xa, xb) in ((-21.4, -4.4), (4.4, 21.4)): box(xa, xb, 1.2, 1.6, 9.2, 9.6, CREAM)   # a kerb along the front edge, open at the steps
    box(12, 15, 1.2, 4.4, 4.5, 7.5, CREAM)                                    # ticket booth
    box(11.7, 15.3, 4.4, 4.8, 4.2, 7.8, GREEN)                                # its roof
    box(12.6, 14.4, 2.6, 3.8, 7.5, 7.53, DARK)                                # its window
    box(11.98, 15.02, 2.2, 2.4, 4.48, 7.52, SALMON)                           # a stripe round it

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

NEAR = build("wheel"); NEAR.data.materials.append(mat)

def export(ob, path):
    for s in bpy.data.scenes:   # clear selection everywhere: a mesh left selected in another scene's view layer would ride along
        for vl in s.view_layers:
            for o in vl.objects:
                if o is not None: o.select_set(False, view_layer=vl)
    bpy.context.window.scene = ob.users_scene[0]; ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.export_scene.gltf(filepath=path, use_selection=True, export_format='GLB', export_yup=True,
        export_normals=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_materials='EXPORT')

RESULT = {"wheel": len(NEAR.data.polygons), "dims": tuple(round(d, 2) for d in NEAR.dimensions)}
