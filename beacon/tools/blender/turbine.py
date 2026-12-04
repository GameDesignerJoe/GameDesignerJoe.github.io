# Second Spring: the wind turbines (ASSETS.md, service side). Run inside Blender:
#   g = {"__file__": p}; exec(compile(open(p).read(), p, "exec"), g)
# or windowless, both parts to assets/: blender -b --factory-startup --python bg_export_kit.py -- turbine.py <assets dir>
# Builds scene "SS_Turbine" with two parts (PARTS): they still turn when the wind is up, so the rotor is its own model.
#   turbine_tower  one tower and its nacelle, at world size (landmarks are not scaled): the game places three, at x = -100,
#                  0 and 100, as the old in-code turbines stood. Tower foot at the origin; the nacelle 89-93 m up,
#                  reaching from z -4 to 7, so the rotor's hub sits at (0, 91, 7.4) as before.
#   turbine_rotor  the hub and three blades, 43 m long, origin at the hub centre, turning about +Z (the game spins it).
# Built to LOOK.md: a tapering cream tower with a green band and a green door on a concrete pad, a cream nacelle with a
# green stripe and a tiny signal-red lamp on top (LOOK allows red for tiny lamps only), a cream spinner, cream blades,
# broad at the root and narrow at the tip, with salmon tips. Flat-shaded.
# No two parts share a face plane facing the same way (see tools/zfight.py).
import bpy, bmesh, math
from mathutils import Vector, Matrix
def V(*a): return Vector(a[0] if len(a) == 1 else a)

sc = bpy.data.scenes.get("SS_Turbine") or bpy.data.scenes.new("SS_Turbine")
if bpy.context.window: bpy.context.window.scene = sc   # (no window when run with blender -b)

CREAM, GREEN, SALMON, DARK, CONC, CREAM2, RED = (
    (.80, .74, .56, 1), (.06, .16, .08, 1), (.76, .44, .35, 1), (.10, .10, .12, 1), (.44, .42, .36, 1), (.86, .82, .70, 1),
    (1.0, .23, .16, 1))
PAL = [CREAM, GREEN, SALMON, DARK, CONC, CREAM2, RED]

def G(v): return V((v.x, -v.z, v.y))   # game -> Blender

class Part:
    def __init__(s): s.bm = bmesh.new(); s.ci = s.bm.faces.layers.int.new("ci")
    def face(s, vs, col):
        f = s.bm.faces.new(vs); f[s.ci] = PAL.index(col); return f
    def quads(s, Q, col):
        for q in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)): s.face([Q[i] for i in q], col)
    def box(s, xa, xb, ya, yb, za, zb, col, M=None):
        M = M or Matrix.Identity(4)
        s.quads([s.bm.verts.new(G(M @ V((x, y, z)))) for x in (xa, xb) for y in (ya, yb) for z in (za, zb)], col)
    def prism(s, cx, cz, r0, r1, y0, y1, n, col, rot=.5):
        A = [s.bm.verts.new(G(V((cx + r0 * math.cos((k + rot) * 2 * math.pi / n), y0, cz + r0 * math.sin((k + rot) * 2 * math.pi / n))))) for k in range(n)]
        B = [s.bm.verts.new(G(V((cx + r1 * math.cos((k + rot) * 2 * math.pi / n), y1, cz + r1 * math.sin((k + rot) * 2 * math.pi / n))))) for k in range(n)]
        for k in range(n): m = (k + 1) % n; s.face([A[k], A[m], B[m], B[k]], col)
        s.face(A[::-1], col); s.face(B, col)
    def zprism(s, r0, r1, z0, z1, n, col, cx=0, cy=0):   # a frustum along +Z
        A = [s.bm.verts.new(G(V((cx + r0 * math.cos(k * 2 * math.pi / n), cy + r0 * math.sin(k * 2 * math.pi / n), z0)))) for k in range(n)]
        B = [s.bm.verts.new(G(V((cx + r1 * math.cos(k * 2 * math.pi / n), cy + r1 * math.sin(k * 2 * math.pi / n), z1)))) for k in range(n)]
        for k in range(n): m = (k + 1) % n; s.face([A[k], A[m], B[m], B[k]], col)
        s.face(A[::-1], col); s.face(B, col)
    def finish(s, name):
        bm = s.bm
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bmesh.ops.triangulate(bm, faces=bm.faces[:])
        o = bpy.data.objects.get(name)
        if o: me = o.data; bpy.data.objects.remove(o, do_unlink=True); bpy.data.meshes.remove(me)
        me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
        ca = me.color_attributes.new("Col", 'FLOAT_COLOR', 'CORNER'); idx = me.attributes["ci"].data
        for p in me.polygons:
            p.use_smooth = False
            for li in p.loop_indices: ca.data[li].color = PAL[idx[p.index].value]
        for a in ("ci", "sharp_edge", "sharp_face"):
            if a in me.attributes: me.attributes.remove(me.attributes[a])
        me.color_attributes.active_color = ca
        ob = bpy.data.objects.new(name, me); sc.collection.objects.link(ob); ob.data.materials.append(mat)
        return ob

mat = bpy.data.materials.get("SS_Matte_VCol") or bpy.data.materials.new("SS_Matte_VCol")
mat.use_nodes = True; nt = mat.node_tree
bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
bsdf.inputs["Metallic"].default_value = 0.0; bsdf.inputs["Roughness"].default_value = 0.9
vc = next((n for n in nt.nodes if n.type == "VERTEX_COLOR"), None) or nt.nodes.new("ShaderNodeVertexColor")
vc.layer_name = "Col"; nt.links.new(vc.outputs["Color"], bsdf.inputs["Base Color"])

def tower(name):
    p = Part(); n = 16
    p.prism(0, 0, 7, 7, -3.0, .5, 8, CONC, rot=0)                                 # the pad
    p.prism(0, 0, 2.75, 1.55, -6.0, 89.2, n, CREAM)                                 # the tower, tapering
    p.prism(0, 0, 2.72, 2.66, 3.0, 5.0, n, GREEN)                                # a green band near its foot
    p.box(-.8, .8, .5, 2.9, 2.56, 2.7, GREEN)                                    # door
    p.box(-1.1, 1.1, .5, .62, 2.5, 4.0, CONC)                                    # and its step
    # nacelle: a cream housing, rounded off by a chamfered top
    p.box(-2.2, 2.2, 88.8, 92.4, -4.0, 6.6, CREAM)
    P = lambda x, y, z: p.bm.verts.new(G(V((x, y, z))))
    A = [P(x, y, z) for x in (-2.2, 2.2) for (y, z) in ((92.4, -4.0), (92.4, 6.6))]
    B = [P(x, y, z) for x in (-1.5, 1.5) for (y, z) in ((93.2, -3.6), (93.2, 6.2))]
    # A: 0 (-x,back) 1 (-x,front) 2 (+x,back) 3 (+x,front); same order for B
    p.face([A[0], A[1], B[1], B[0]], CREAM); p.face([A[3], A[2], B[2], B[3]], CREAM)
    p.face([A[1], A[3], B[3], B[1]], CREAM); p.face([A[2], A[0], B[0], B[2]], CREAM); p.face([B[0], B[1], B[3], B[2]], CREAM)
    p.face([A[0], A[2], A[3], A[1]], CREAM)
    p.box(-2.24, 2.24, 89.9, 90.6, -4.04, 6.64, GREEN)                           # the green stripe round it
    p.box(-.9, .9, 89.4, 91.8, -4.4, -4.0, DARK)                                 # the vent at the back
    p.box(-.15, .15, 93.2, 93.6, -3.2, -2.9, DARK); p.box(-.2, .2, 93.6, 93.9, -3.25, -2.85, RED)   # a tiny red lamp
    return p.finish(name)

def rotor(name):
    p = Part()
    p.zprism(1.7, 1.7, -1.0, 1.2, 12, CREAM)                                     # hub
    p.zprism(1.7, .25, 1.2, 4.0, 12, CREAM2)                                     # spinner
    for i in range(3):
        a = i * 2 * math.pi / 3 + math.pi / 2
        M = Matrix.Rotation(a - math.pi / 2, 4, 'Z')
        # a blade along +Y: root chord 2.8 at r 1.5, tip chord 0.7 at r 43, a slight sweep, salmon for its last 5 m
        segs = [(1.5, 2.8, .7, 0.0), (8, 3.0, .6, .3), (30, 1.6, .45, .6), (38, 1.0, .4, .7), (43, .6, .3, .7)]
        for j in range(len(segs) - 1):
            (r0, c0, t0, s0), (r1, c1, t1, s1) = segs[j], segs[j + 1]
            col = SALMON if r0 >= 38 else CREAM
            Q = [p.bm.verts.new(G(M @ V((sx * (c if sx < 0 else c * .6) + sw, r, tz * t)))) for sx in (-1, 1) for (r, c, t, sw) in ((r0, c0, t0, s0), (r1, c1, t1, s1)) for tz in (-1, 1)]
            # order: x(2) * y(2) * z(2) to match quads()
            p.quads([Q[0], Q[1], Q[2], Q[3], Q[4], Q[5], Q[6], Q[7]], col)
    return p.finish(name)

PARTS = [tower("turbine_tower"), rotor("turbine_rotor")]
NEAR = PARTS[0]
RESULT = {o.name: len(o.data.polygons) for o in PARTS}
