# Second Spring: the garden (ASSETS.md #19). Run inside Blender:
#   g = {"__file__": p}; exec(compile(open(p).read(), p, "exec"), g)
# or windowless: blender -b --factory-startup --python bg_export.py -- garden.py garden.glb
# Builds scene "SS_Garden". Everything in it is about one thing, said as politely as a flower says it. World size
# (landmarks are not scaled), same plan as the old in-code garden: gravel rings at r 4.5-7.5 and 31-34.5, four straight
# paths between them, three rings of flowers (r 11, 17.5, 24) parted where the paths cross, one big open flower in the
# middle 16 m up, a bee on a wire that never quite arrives, beehives in pairs on the diagonals at r 28.5, a twin-stem
# arch at each way in at r 33, and the glasshouse at (-46, 0). So the colliders still fit.
# Built to LOOK.md: flat colours, chunky; cream hives with a yellow middle box and green roofs, green arches grown into
# one, flowers in salmon, cream, yellow, peach, violet and pink, olive stems, a cream-walled glasshouse with green ribs.
# Petal lumps are jittered by a hash of their own position (no randomness, same shape every build).
# No two parts share a face plane facing the same way (see tools/zfight.py).
# Origin at the garden's ground centre.
import bpy, bmesh, math
from mathutils import Vector, Matrix
def V(*a): return Vector(a[0] if len(a) == 1 else a)

sc = bpy.data.scenes.get("SS_Garden") or bpy.data.scenes.new("SS_Garden")
if bpy.context.window: bpy.context.window.scene = sc   # (no window when run with blender -b)
o = bpy.data.objects.get("garden")
if o: me = o.data; bpy.data.objects.remove(o, do_unlink=True); bpy.data.meshes.remove(me)

CREAM, GREEN, SALMON, DARK, CREAM2, YEL, PEACH, VIOLET, PINK, STEM, PATH, GLASS = (
    (.80, .74, .56, 1), (.06, .16, .08, 1), (.76, .44, .35, 1), (.10, .10, .12, 1), (.86, .82, .70, 1),
    (.86, .70, .30, 1), (.88, .56, .34, 1), (.42, .35, .55, 1), (.84, .52, .56, 1), (.30, .38, .16, 1),
    (.66, .60, .46, 1), (.66, .74, .66, 1))
PAL = [CREAM, GREEN, SALMON, DARK, CREAM2, YEL, PEACH, VIOLET, PINK, STEM, PATH, GLASS]
PET = [SALMON, CREAM2, YEL, PEACH, VIOLET, PINK]

def G(v): return V((v.x, -v.z, v.y))   # game -> Blender
def hsh(v): return (math.sin(v.x * 12.9898 + v.y * 78.233 + v.z * 37.719) * 43758.5453) % 1.0

def Mt(x, y, z): return Matrix.Translation((x, y, z))
def My(a): return Matrix.Rotation(a, 4, 'Y')
def Mz(a): return Matrix.Rotation(a, 4, 'Z')
def Ms(sx, sy, sz): return Matrix.Diagonal((sx, sy, sz, 1))

def build(name):
    bm = bmesh.new(); ci = bm.faces.layers.int.new("ci")
    def face(vs, col):
        f = bm.faces.new(vs); f[ci] = PAL.index(col); return f
    def quads(Q, col):
        for q in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)): face([Q[i] for i in q], col)
    def box(xa, xb, ya, yb, za, zb, col, M=None):
        M = M or Matrix.Identity(4)
        quads([bm.verts.new(G(M @ V((x, y, z)))) for x in (xa, xb) for y in (ya, yb) for z in (za, zb)], col)
    def beam(p1, p2, w, d, col, hint=(0, 1, 0)):
        p1, p2 = V(p1), V(p2); a = (p2 - p1).normalized(); u = V(hint).cross(a).normalized(); v = a.cross(u).normalized()
        quads([bm.verts.new(G(e + u * (s * w / 2) + v * (t * d / 2))) for s in (-1, 1) for t in (-1, 1) for e in (p1, p2)], col)
    def prism(cx, cz, r0, r1, y0, y1, n, col, rot=.5, M=None):
        M = M or Matrix.Identity(4)
        A = [bm.verts.new(G(M @ V((cx + r0 * math.cos((k + rot) * 2 * math.pi / n), y0, cz + r0 * math.sin((k + rot) * 2 * math.pi / n))))) for k in range(n)]
        B = [bm.verts.new(G(M @ V((cx + r1 * math.cos((k + rot) * 2 * math.pi / n), y1, cz + r1 * math.sin((k + rot) * 2 * math.pi / n))))) for k in range(n)]
        for k in range(n): m = (k + 1) % n; face([A[k], A[m], B[m], B[k]], col)
        face(A[::-1], col); face(B, col)
    def lump(M, col, sub=1, jit=.18):   # an icosphere, jittered by a hash of position, then placed by M (game space)
        tmp = bmesh.new(); bmesh.ops.create_icosphere(tmp, subdivisions=sub, radius=1.0)
        vm = {}
        for v in tmp.verts:
            p = V(v.co); p = p * (1 + (hsh(M @ p) - .5) * jit); vm[v] = bm.verts.new(G(M @ p))
        for f in tmp.faces: face([vm[v] for v in f.verts], col)
        tmp.free()
    def annulus(r0, r1, y0, y1, n, col):   # a flat ring path
        L = [[bm.verts.new(G(V((r * math.cos(k * 2 * math.pi / n), y, r * math.sin(k * 2 * math.pi / n))))) for (r, y) in ((r0, y0), (r1, y0), (r1, y1), (r0, y1))] for k in range(n)]
        for k in range(n):
            A, B = L[k], L[(k + 1) % n]
            for j in range(4): jj = (j + 1) % 4; face([A[j], B[j], B[jj], A[jj]], col)

    # ================= paths =================
    annulus(31, 34.5, -.05, .12, 64, PATH); annulus(4.5, 7.5, -.05, .12, 32, PATH)
    for k in range(4): box(-1.5, 1.5, -.08, .1, 7.2, 31.3, PATH, M=My(k * math.pi / 2))

    # ================= three rings of flowers =================
    for ri, (R, n) in enumerate(((11, 20), (17.5, 30), (24, 40))):
        for i in range(n):
            a = i / n * 2 * math.pi + ri * .2
            if abs(math.sin(a * 2)) < .16: continue                          # parted where the paths cross
            x, z = math.cos(a) * R, math.sin(a) * R; c = PET[(i + ri * 2) % 6]; h = 1 + ((i * 7 + ri * 3) % 5) * .22
            prism(x, z, .16, .11, 0, h + .3, 5, STEM)
            lump(Mt(x, h + .5, z) @ My(a) @ Ms(1.2, .7, 1.2), c, sub=1, jit=.3)
            lump(Mt(x, h + .9, z) @ Ms(.38, .3, .38), PEACH if c == YEL else YEL, sub=0, jit=0)

    # ================= the big flower, open, in the middle =================
    prism(0, 0, .8, .5, 0, 15.4, 8, STEM)
    for sx in (-1, 1): lump(Mt(sx * 2.6, 6, 0) @ Mz(sx * .5) @ Ms(3, .3, 1.3), STEM, sub=1, jit=.1)   # two leaves
    for i in range(9):
        a = i / 9 * 2 * math.pi
        lump(My(-a) @ Mt(3.6, 15.6, 0) @ Mz(.28) @ Ms(2.8, .5, 1.5), SALMON if i % 2 else PINK, sub=1, jit=.12)
    lump(Mt(0, 16, 0) @ Ms(2.1, 1.45, 2.1), YEL, sub=1, jit=.08)

    # ================= the bee, on a wire, never quite arriving =================
    beam((1.5, 15.6, 1), (8.6, 21, 4.9), .2, .2, DARK)
    B0 = Mt(9.6, 21.4, 5.3) @ My(-.5) @ Mz(.3)
    lump(B0 @ Mt(-1.0, 0, 0) @ Ms(.75, .85, .85), YEL, sub=1, jit=0)
    lump(B0 @ Ms(.55, 1.0, 1.0), DARK, sub=1, jit=0)
    lump(B0 @ Mt(1.0, 0, 0) @ Ms(.8, .9, .9), YEL, sub=1, jit=0)
    lump(B0 @ Mt(1.75, .1, 0) @ Ms(.5, .55, .55), DARK, sub=1, jit=0)   # head
    for sz in (-1, 1): lump(B0 @ Mt(-.1, 1.1, sz * 1.0) @ Matrix.Rotation(sz * .5, 4, 'X') @ Ms(1.1, .08, .7), CREAM2, sub=1, jit=0)   # wings

    # ================= hives, always in pairs =================
    for k in range(4):
        a = k * math.pi / 2 + math.pi / 4
        for s in (-1, 1):
            x = math.cos(a) * 28.5 - math.sin(a) * s * 1.5; z = math.sin(a) * 28.5 + math.cos(a) * s * 1.5
            M = Mt(x, 0, z) @ My(-a)
            box(-.55, .55, 0, .5, -.55, .55, GREEN, M=M)                       # stand
            for t in range(3): box(-.85, .85, .5 + t * .85, 1.3 + t * .85, -.85, .85, YEL if t == 1 else CREAM, M=M)
            box(-1.0, 1.0, 3.05, 3.25, -1.0, 1.0, GREEN, M=M)                  # roof
            box(-1.0, 1.0, 3.25, 3.55, -.15, .15, GREEN, M=M)                  # its ridge
            box(.85, .88, .58, .7, -.4, .4, DARK, M=M)                         # the way in

    # ================= an arch at each way in: two stems grown into one =================
    for k in range(4):
        M = My(k * math.pi / 2) @ Mt(0, 0, 33)
        for sx in (-1, 1): prism(sx * 2.4, 0, .3, .24, 0, 5.05, 6, GREEN, M=M)
        pts = [M @ V((math.cos(j / 8 * math.pi) * 2.4, 5 + math.sin(j / 8 * math.pi) * 2.4, 0)) for j in range(9)]
        for j in range(8): beam(pts[j], pts[j + 1], .42, .42, GREEN, hint=tuple(M.to_3x3() @ V((0, 0, 1))))
        for i in range(7):
            t = (i + .5) / 7 * math.pi
            lump(M @ Mt(math.cos(t) * 2.4, 5 + math.sin(t) * 2.4, 0) @ Ms(.85, .75, .85), PET[(i + k) % 6], sub=1, jit=.3)

    # ================= the glasshouse, where the seedlings are brought on =================
    GX = -46
    prism(GX, 0, 8.3, 8.3, -.1, .9, 16, CREAM, rot=0)                          # low cream wall
    NR, NA = 5, 16                                                            # dome: rings x segments
    rings = []
    for r in range(NR + 1):
        ph = r / NR * math.pi / 2
        if r == NR: rings.append([bm.verts.new(G(V((GX, .9 + 7.9, 0))))]); break
        rings.append([bm.verts.new(G(V((GX + 8 * math.cos(ph) * math.cos(k * 2 * math.pi / NA), .9 + 7.9 * math.sin(ph), 8 * math.cos(ph) * math.sin(k * 2 * math.pi / NA))))) for k in range(NA)])
    for r in range(NR):
        A, B = rings[r], rings[r + 1]
        for k in range(NA):
            m = (k + 1) % NA
            if len(B) == 1: face([A[k], A[m], B[0]], GLASS)
            else: face([A[k], A[m], B[m], B[k]], GLASS)
    for k in range(0, NA, 2):                                                 # green ribs over it
        th = k * 2 * math.pi / NA
        P = [V((GX + 8.15 * math.cos(r / NR * math.pi / 2) * math.cos(th), .9 + 8.05 * math.sin(r / NR * math.pi / 2), 8.15 * math.cos(r / NR * math.pi / 2) * math.sin(th))) for r in range(NR + 1)]
        for r in range(NR): beam(P[r], P[r + 1], .3, .3, GREEN, hint=(-math.sin(th), 0, math.cos(th)))
    box(GX + 7.7, GX + 8.6, 0, 3.6, -1.4, 1.4, GREEN)                          # door frame, facing the garden
    box(GX + 8.6, GX + 8.66, .3, 3.2, -1.0, 1.0, DARK)                          # the door's glass, dark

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

NEAR = build("garden"); NEAR.data.materials.append(mat)

def export(ob, path):
    for s in bpy.data.scenes:   # clear selection everywhere: a mesh left selected in another scene's view layer would ride along
        for vl in s.view_layers:
            for o in vl.objects:
                if o is not None: o.select_set(False, view_layer=vl)
    bpy.context.window.scene = ob.users_scene[0]; ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.export_scene.gltf(filepath=path, use_selection=True, export_format='GLB', export_yup=True,
        export_normals=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_materials='EXPORT')

RESULT = {"garden": len(NEAR.data.polygons), "dims": tuple(round(d, 2) for d in NEAR.dimensions)}
