# Second Spring: the cooling towers (ASSETS.md, service side). Run inside Blender:
#   g = {"__file__": p}; exec(compile(open(p).read(), p, "exec"), g)
# or windowless: blender -b --factory-startup --python bg_export.py -- cooling.py cooling.glb
# Builds scene "SS_Cooling". Power: the Companions' side of things, behind a planted bank. World size (landmarks are not
# scaled), same plan as the old in-code one: two hyperboloid towers at x = +-44 (35 m across the foot, 19 at the waist
# 60 m up, 88 m tall), a striped chimney at (0, 46) to 126 m, the plant house at (0, -44). So the colliders and the
# lamp on the chimney still fit.
# Built to LOOK.md: flat-shaded cream concrete shells (the facets give the light something to land on, where the old one
# painted fake stripes into its colours), each standing on a ring of raked concrete legs, a cream lip at the top and one
# of them steaming; the chimney in salmon and cream bands with two green galleries; a cream plant house with a green
# roof edge, dark windows and a roll-up door, and two fat green pipes out to the towers.
# No two parts share a face plane facing the same way (see tools/zfight.py). Origin at the ground centre.
import bpy, bmesh, math
from mathutils import Vector, Matrix
def V(*a): return Vector(a[0] if len(a) == 1 else a)

sc = bpy.data.scenes.get("SS_Cooling") or bpy.data.scenes.new("SS_Cooling")
if bpy.context.window: bpy.context.window.scene = sc   # (no window when run with blender -b)
o = bpy.data.objects.get("cooling")
if o: me = o.data; bpy.data.objects.remove(o, do_unlink=True); bpy.data.meshes.remove(me)

CREAM, GREEN, SALMON, DARK, CONC, CREAM2, SHELL = (
    (.80, .74, .56, 1), (.06, .16, .08, 1), (.76, .44, .35, 1), (.10, .10, .12, 1), (.44, .42, .36, 1), (.86, .82, .70, 1),
    (.72, .68, .56, 1))
PAL = [CREAM, GREEN, SALMON, DARK, CONC, CREAM2, SHELL]

def G(v): return V((v.x, -v.z, v.y))   # game -> Blender
def hsh(v): return (math.sin(v.x * 12.9898 + v.y * 78.233 + v.z * 37.719) * 43758.5453) % 1.0
def R(y): return 19 * math.sqrt(1 + ((y - 60) / 38) ** 2)   # the old tower's profile

def build(name):
    bm = bmesh.new(); ci = bm.faces.layers.int.new("ci")
    def face(vs, col):
        f = bm.faces.new(vs); f[ci] = PAL.index(col); return f
    def quads(Q, col):
        for q in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)): face([Q[i] for i in q], col)
    def box(xa, xb, ya, yb, za, zb, col):
        quads([bm.verts.new(G(V((x, y, z)))) for x in (xa, xb) for y in (ya, yb) for z in (za, zb)], col)
    def beam(p1, p2, w, d, col, hint=(0, 1, 0)):
        p1, p2 = V(p1), V(p2); a = (p2 - p1).normalized(); u = V(hint).cross(a).normalized(); v = a.cross(u).normalized()
        quads([bm.verts.new(G(e + u * (s * w / 2) + v * (t * d / 2))) for s in (-1, 1) for t in (-1, 1) for e in (p1, p2)], col)
    def prism(cx, cz, r0, r1, y0, y1, n, col, rot=.5):
        A = [bm.verts.new(G(V((cx + r0 * math.cos((k + rot) * 2 * math.pi / n), y0, cz + r0 * math.sin((k + rot) * 2 * math.pi / n))))) for k in range(n)]
        B = [bm.verts.new(G(V((cx + r1 * math.cos((k + rot) * 2 * math.pi / n), y1, cz + r1 * math.sin((k + rot) * 2 * math.pi / n))))) for k in range(n)]
        for k in range(n): m = (k + 1) % n; face([A[k], A[m], B[m], B[k]], col)
        face(A[::-1], col); face(B, col)
    def lump(M, col, sub=1, jit=.25):
        tmp = bmesh.new(); bmesh.ops.create_icosphere(tmp, subdivisions=sub, radius=1.0); vm = {}
        for v in tmp.verts:
            p = V(v.co); p = p * (1 + (hsh(M @ p) - .5) * jit); vm[v] = bm.verts.new(G(M @ p))
        for f in tmp.faces: face([vm[v] for v in f.verts], col)
        tmp.free()

    # ================= the two towers =================
    NS, Y0, Y1 = 24, 6.0, 88.0
    ys = [Y0 + (Y1 - Y0) * i / 12 for i in range(13)]
    for tx in (-44, 44):
        rings = [[bm.verts.new(G(V((tx + R(y) * math.cos((k + .5) * 2 * math.pi / NS), y, R(y) * math.sin((k + .5) * 2 * math.pi / NS))))) for k in range(NS)] for y in ys]
        for i in range(len(ys) - 1):
            for k in range(NS):
                m = (k + 1) % NS; face([rings[i][k], rings[i][m], rings[i + 1][m], rings[i + 1][k]], SHELL)
        # a cream lip round the top, standing proud of the shell
        L0 = [bm.verts.new(G(V((tx + (R(Y1) + .9) * math.cos((k + .5) * 2 * math.pi / NS), y, (R(Y1) + .9) * math.sin((k + .5) * 2 * math.pi / NS))))) for y in (Y1 - 2.2, Y1 + .5) for k in range(NS)]
        L1 = [bm.verts.new(G(V((tx + (R(Y1) - .6) * math.cos((k + .5) * 2 * math.pi / NS), y, (R(Y1) - .6) * math.sin((k + .5) * 2 * math.pi / NS))))) for y in (Y1 - 2.2, Y1 + .5) for k in range(NS)]
        for k in range(NS):
            m = (k + 1) % NS
            face([L0[k], L0[m], L0[NS + m], L0[NS + k]], CREAM2)                 # outside
            face([L1[NS + k], L1[NS + m], L1[m], L1[k]], CREAM2)                 # inside
            face([L0[NS + k], L0[NS + m], L1[NS + m], L1[NS + k]], CREAM2)       # top
            face([L1[k], L1[m], L0[m], L0[k]], CREAM2)                           # underneath
        # the legs: raked pairs, a V under every other facet
        for k in range(NS):
            a = (k + .5) * 2 * math.pi / NS; c, s = math.cos(a), math.sin(a)
            top = V((tx + (R(Y0) - .5) * c, Y0 + .3, (R(Y0) - .5) * s))
            for d in (-1, 1):
                b = (k + .5 + d * .5) * 2 * math.pi / NS
                beam(V((tx + (R(Y0) + .6) * math.cos(b), -.5, (R(Y0) + .6) * math.sin(b))), top, 1.1, 1.1, CONC)
        prism(tx, 0, R(Y0) + 2.5, R(Y0) + 2.5, -.6, .25, NS, CONC)              # the pond round its foot
    # steam off the east tower
    for (dx, dy, dz, sx) in ((0, 96, 0, 15), (5, 104, 3, 13), (12, 111, 1, 11), (20, 116, -2, 9), (27, 119, 0, 7)):
        lump(Matrix.Translation((44 + dx, dy, dz)) @ Matrix.Diagonal((sx, sx * .6, sx * .85, 1)), CREAM2, sub=1, jit=.35)

    # ================= the chimney =================
    CZ, n = 46, 12
    for i in range(12):
        y0, y1 = -.5 + i * 10.5, -.5 + (i + 1) * 10.5
        r0, r1 = 3.8 - 1.4 * y0 / 126, 3.8 - 1.4 * y1 / 126
        prism(0, CZ, r0, r1, y0, y1, n, SALMON if i % 2 else CREAM, rot=0)
    for gy in (62, 104):                                                          # galleries
        r = 3.8 - 1.4 * gy / 126
        prism(0, CZ, r + 1.4, r + 1.4, gy, gy + .5, n, GREEN, rot=.5)
        prism(0, CZ, r + 1.3, r + 1.3, gy + .5, gy + 1.6, n, GREEN, rot=.25)
    prism(0, CZ, 2.5, 2.5, 125.5, 126.6, n, DARK, rot=0)                          # its mouth

    # ================= the plant house and its pipes =================
    box(-20, 20, -.6, 11, -55, -33, CREAM)
    box(-20.4, 20.4, 11, 12, -55.4, -32.6, GREEN)                                  # roof edge
    for x in range(-16, 17, 4): box(x - 1.1, x + 1.1, 6.6, 9.2, -33, -32.94, DARK)   # high windows, facing the towers' side
    box(-4, 4, -.6, 6, -32.96, -32.9, GREEN)                                      # roll-up door
    for (sx) in (-1, 1):
        beam((sx * 19, 7, -40), (sx * 30, 7, -40), 2.2, 2.2, GREEN)               # a fat pipe out of the house...
        beam((sx * 29, 7, -40), (sx * 36, 7, -22), 2.2, 2.2, GREEN)               # ...and across to the tower
        box(sx * 29 - 1.6, sx * 29 + 1.6, -.6, 5.9, -41.6, -38.4, CONC)           # on a pier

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

NEAR = build("cooling"); NEAR.data.materials.append(mat)
RESULT = {"cooling": len(NEAR.data.polygons), "dims": tuple(round(d, 2) for d in NEAR.dimensions)}
