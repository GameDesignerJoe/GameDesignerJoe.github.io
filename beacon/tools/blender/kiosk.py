# Second Spring: the charging kiosk (ASSETS.md, service side). Run inside Blender:
#   g = {"__file__": p}; exec(compile(open(p).read(), p, "exec"), g)
# or windowless: blender -b --factory-startup --python bg_export.py -- kiosk.py kiosk.glb
# Builds scene "SS_Kiosk". Supply: where the Companions topped up. Sizes are BEFORE the game's humanScale (2), same plan
# as the old in-code one: three charging posts at x = -2.4, 0, 2.4 (0.8 square, 2.4 tall), screens facing +Z, under a
# canopy 7.6 x 2.6 at y 3.1 held on two posts at the back (x = +-3.6, z = -1), on an 8 x 3 concrete pad. So the colliders
# (the three posts) still fit.
# Built to LOOK.md: cream posts with green caps, dark screens each with a little lit charge bar (each a different
# length: whoever was charging left at different times), a green holster and a dark cable looped down to the pad, a
# green canopy with a cream fascia and dark panels on top, yellow bay lines on the pad. Flat-shaded.
# No two parts share a face plane facing the same way (see tools/zfight.py). Origin at the pad's ground centre.
import bpy, bmesh, math
from mathutils import Vector, Matrix
def V(*a): return Vector(a[0] if len(a) == 1 else a)

sc = bpy.data.scenes.get("SS_Kiosk") or bpy.data.scenes.new("SS_Kiosk")
if bpy.context.window: bpy.context.window.scene = sc   # (no window when run with blender -b)
o = bpy.data.objects.get("kiosk")
if o: me = o.data; bpy.data.objects.remove(o, do_unlink=True); bpy.data.meshes.remove(me)

CREAM, GREEN, SALMON, DARK, CONC, CREAM2, YEL, LIT = (
    (.80, .74, .56, 1), (.06, .16, .08, 1), (.76, .44, .35, 1), (.10, .10, .12, 1), (.44, .42, .36, 1), (.86, .82, .70, 1),
    (.86, .70, .30, 1), (1.0, .76, .34, 1))
PAL = [CREAM, GREEN, SALMON, DARK, CONC, CREAM2, YEL, LIT]

def G(v): return V((v.x, -v.z, v.y))   # game -> Blender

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

    box(-4.0, 4.0, -.4, .05, -1.5, 1.5, CONC)                                     # the pad
    for x in (-1.2, 1.2, -3.7, 3.7): box(x - .06, x + .06, .05, .062, -.2, 1.5, YEL)   # bay lines
    for x, charge in ((-2.4, .9), (0, .35), (2.4, .6)):                            # the three posts
        box(x - .4, x + .4, .05, 2.2, -.4, .4, CREAM)
        box(x - .46, x + .46, 2.2, 2.4, -.46, .46, GREEN)                         # cap
        box(x - .28, x + .28, 1.25, 1.8, .4, .46, DARK)                           # screen
        box(x - .2, x - .2 + .4 * charge, 1.36, 1.44, .46, .48, LIT)              # its charge bar
        box(x + .14, x + .34, .75, 1.1, .4, .56, GREEN)                           # holster
        pts = [V((x + .24, .8, .5)), V((x + .36, .35, .8)), V((x + .2, .13, 1.05)), V((x - .15, .13, 1.0))]
        for a, b in zip(pts, pts[1:]): beam(a, b, .1, .1, DARK, hint=(1, 0, 0) if abs((b - a).normalized().y) > .9 else (0, 1, 0))   # cable, looped to the pad
    # the canopy: a green roof with a cream fascia along the front, dark panels on top, held up at the back
    box(-3.8, 3.8, 3.0, 3.22, -1.3, 1.3, GREEN)
    box(-3.84, 3.84, 2.92, 3.3, 1.3, 1.4, CREAM2)
    for x in (-2.55, 0, 2.55): box(x - 1.15, x + 1.15, 3.22, 3.28, -1.1, 1.1, DARK)
    for sx in (-1, 1): box(sx * 3.6 - .1, sx * 3.6 + .1, .05, 3.0, -1.1, -.9, GREEN)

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

NEAR = build("kiosk"); NEAR.data.materials.append(mat)
RESULT = {"kiosk": len(NEAR.data.polygons), "dims": tuple(round(d, 2) for d in NEAR.dimensions)}
