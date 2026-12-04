# Second Spring: the dish (ASSETS.md #21). Run inside Blender:
#   g = {"__file__": p}; exec(compile(open(p).read(), p, "exec"), g)
# or windowless: blender -b --factory-startup --python bg_export.py -- dish.py dish.glb
# Builds scene "SS_Dish". Glen Radio, the broadcast centre on the east side: a radio telescope still pointed at
# something, which now plays music at dusk, every dusk. World size (landmarks are not scaled), same plan as the old
# in-code dish: a 16 x 16 pedestal 28 m tall under a crossbar, the bowl's vertex at (0, 40, 0), 35 m in radius,
# tipped 0.62 rad about x so it looks up and towards +Z, its receiver held at the focus. So its colliders still fit.
# Built to LOOK.md: a cream bowl (paler inside) with a deep-green rim, four chunky green feed legs to a salmon
# receiver, a green cradle, a cream pedestal with a green band, a door and lit windows, on a concrete plinth.
# Flat-shaded. No two parts share a face plane facing the same way (see tools/zfight.py).
# Origin at the pedestal's ground centre.
import bpy, bmesh, math
from mathutils import Vector, Matrix
def V(*a): return Vector(a[0] if len(a) == 1 else a)

sc = bpy.data.scenes.get("SS_Dish") or bpy.data.scenes.new("SS_Dish")
if bpy.context.window: bpy.context.window.scene = sc   # (no window when run with blender -b)
o = bpy.data.objects.get("dish")
if o: me = o.data; bpy.data.objects.remove(o, do_unlink=True); bpy.data.meshes.remove(me)

CREAM, GREEN, SALMON, DARK, CONC, CREAM2, LIT = (
    (.80, .74, .56, 1), (.06, .16, .08, 1), (.76, .44, .35, 1), (.10, .10, .12, 1), (.44, .42, .36, 1), (.86, .82, .70, 1),
    (1.0, .76, .34, 1))
PAL = [CREAM, GREEN, SALMON, DARK, CONC, CREAM2, LIT]

def G(v): return V((v.x, -v.z, v.y))   # game -> Blender

RB, DEPTH = 35.0, 10.4                     # bowl radius and depth
F = RB * RB / (4 * DEPTH)                  # focal length of the paraboloid
TB = Matrix.Translation((0, 40, 0)) @ Matrix.Rotation(.62, 4, 'X')   # bowl space -> game space (vertex at the origin, opening +Y)
def bowl_pt(r, a, off=0.0):               # a point on the bowl's surface, off = distance behind it (along -Y in bowl space)
    return TB @ V((r * math.cos(a), r * r / (4 * F) - off, r * math.sin(a)))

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

    # ================= plinth and pedestal =================
    box(-11, 11, -1.0, .6, -11, 11, CONC)
    box(-8, 8, .6, 28, -8, 8, CREAM)                                              # pedestal
    box(-8.3, 8.3, 25.5, 27, -8.3, 8.3, GREEN)                                    # green band near its top
    box(-1.6, 1.6, .6, 4.6, 8, 8.08, GREEN)                                       # door, facing +Z
    box(-2.0, 2.0, 4.6, 5.0, 8, 8.3, CREAM2)                                      # its lintel
    for y in (10, 17):                                                            # lit windows, two storeys, all four sides
        for k in range(4):
            M = Matrix.Rotation(k * math.pi / 2, 4, 'Y')
            for x in (-4, 4): box(x - 1.3, x + 1.3, y, y + 3, 8, 8.06, LIT, M=M)
    box(-17, 17, 28, 32.5, -3, 3, GREEN)                                          # the crossbar

    # ================= the cradle under the bowl =================
    box(-3, 3, 32.5, 37.2, -3, 3, GREEN)                                          # centre post up to the bowl's back
    for sx in (-1, 1):
        for sz in (-1, 1):
            beam((sx * 15, 32, sz * 2), bowl_pt(13, math.atan2(sz * .5, sx), .9), 1.4, 1.4, GREEN)   # arms out to the bowl's back
    box(-4, 4, 36.4, 38.2, -4, 4, GREEN, M=Matrix.Translation((0, 40, 0)) @ Matrix.Rotation(.62, 4, 'X') @ Matrix.Translation((0, -40, 0)))   # the hub plate, tipped with the bowl

    # ================= the bowl =================
    NR, NA = 8, 36
    rs = [RB * (i / NR) ** .8 for i in range(NR + 1)]
    def surf(off, col, flip):
        rings = [[bm.verts.new(G(bowl_pt(r, k * 2 * math.pi / NA, off))) for k in range(NA)] if r > 0 else [bm.verts.new(G(bowl_pt(0, 0, off)))] for r in rs]
        for i in range(NR):
            A, B = rings[i], rings[i + 1]
            for k in range(NA):
                m = (k + 1) % NA
                vs = [A[0], B[k], B[m]] if len(A) == 1 else [A[k], B[k], B[m], A[m]]
                face(vs[::-1] if flip else vs, col)
        return rings[-1]
    inner = surf(0.0, CREAM2, False)
    outer = surf(.8, CREAM, True)
    for k in range(NA): m = (k + 1) % NA; face([inner[k], outer[k], outer[m], inner[m]], GREEN)   # the rim's edge
    for k in range(NA):                                                           # a chunky green rim on top of it
        a0, a1 = k * 2 * math.pi / NA, (k + 1) * 2 * math.pi / NA
        beam(bowl_pt(RB + .5, a0, -.3), bowl_pt(RB + .5, a1, -.3), 1.3, 1.3, GREEN, hint=tuple((TB.to_3x3() @ V((0, 1, 0)))))

    # ================= feed legs and the receiver =================
    focus = TB @ V((0, F - 3, 0))
    for k in range(4):
        a = math.pi / 4 + k * math.pi / 2
        beam(bowl_pt(RB * .82, a, -.2), focus, 1.1, 1.1, GREEN)
    box(-2.6, 2.6, F - 3.0, F + 2.6, -2.6, 2.6, SALMON, M=TB)                     # the receiver
    box(-1.6, 1.6, F + 2.6, F + 3.2, -1.6, 1.6, CREAM2, M=TB)                     # its cap
    box(-1.2, 1.2, F - 3.6, F - 3.0, -1.2, 1.2, DARK, M=TB)                       # its eye, looking into the bowl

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

NEAR = build("dish"); NEAR.data.materials.append(mat)
RESULT = {"dish": len(NEAR.data.polygons), "dims": tuple(round(d, 2) for d in NEAR.dimensions)}
