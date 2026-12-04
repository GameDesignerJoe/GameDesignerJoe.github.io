# Second Spring: the data hall and the lift head (ASSETS.md, service side). Run inside Blender:
#   g = {"__file__": p}; exec(compile(open(p).read(), p, "exec"), g)
# or windowless: blender -b --factory-startup --python bg_export.py -- datahall.py data.glb
# Builds scene "SS_Data". Computing, and the way down: one small place on the Companions' side, as the old in-code one was.
# Sizes are BEFORE the game's humanScale (2), same plan: the data hall 11 x 7 at the origin (front at z = 3.5), its
# antenna at (4.8, -2.8) whose green lamp stays in code at y 8.1; the lift head beside it at x = -13, 9 x 7, its doors on
# the front at z = 3.5 where the "LIFT 3 · down only" sign (a texture, in code, at z 3.56) and its red lamp hang above
# them. So the colliders, the sign and the lamps still fit.
# Built to LOOK.md: a grey-cream hall on a concrete plinth with a green parapet, chunky dark louvre bands, a green door,
# three cream roof units with dark fan wells, a green antenna with a small dish; the lift head a heavy concrete block, its
# great dark doors shut (they have not opened since), a yellow and dark hazard band, a ramp with yellow kerbs.
# Flat-shaded. No two parts share a face plane facing the same way (see tools/zfight.py). Origin at the hall's ground centre.
import bpy, bmesh, math
from mathutils import Vector, Matrix
def V(*a): return Vector(a[0] if len(a) == 1 else a)

sc = bpy.data.scenes.get("SS_Data") or bpy.data.scenes.new("SS_Data")
if bpy.context.window: bpy.context.window.scene = sc   # (no window when run with blender -b)
o = bpy.data.objects.get("data")
if o: me = o.data; bpy.data.objects.remove(o, do_unlink=True); bpy.data.meshes.remove(me)

CREAM, GREEN, SALMON, DARK, CONC, CREAM2, SERV, LIFT, YEL = (
    (.80, .74, .56, 1), (.06, .16, .08, 1), (.76, .44, .35, 1), (.10, .10, .12, 1), (.44, .42, .36, 1), (.86, .82, .70, 1),
    (.64, .62, .54, 1), (.54, .52, .46, 1), (.86, .70, .30, 1))
PAL = [CREAM, GREEN, SALMON, DARK, CONC, CREAM2, SERV, LIFT, YEL]

def G(v): return V((v.x, -v.z, v.y))   # game -> Blender

def build(name):
    bm = bmesh.new(); ci = bm.faces.layers.int.new("ci")
    def face(vs, col):
        f = bm.faces.new(vs); f[ci] = PAL.index(col); return f
    def quads(Q, col):
        for q in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)): face([Q[i] for i in q], col)
    def box(xa, xb, ya, yb, za, zb, col, M=None):
        M = M or Matrix.Identity(4)
        quads([bm.verts.new(G(M @ V((x, y, z)))) for x in (xa, xb) for y in (ya, yb) for z in (za, zb)], col)
    def prism(cx, cz, r0, r1, y0, y1, n, col, rot=.5):
        A = [bm.verts.new(G(V((cx + r0 * math.cos((k + rot) * 2 * math.pi / n), y0, cz + r0 * math.sin((k + rot) * 2 * math.pi / n))))) for k in range(n)]
        B = [bm.verts.new(G(V((cx + r1 * math.cos((k + rot) * 2 * math.pi / n), y1, cz + r1 * math.sin((k + rot) * 2 * math.pi / n))))) for k in range(n)]
        for k in range(n): m = (k + 1) % n; face([A[k], A[m], B[m], B[k]], col)
        face(A[::-1], col); face(B, col)

    # ================= the data hall =================
    box(-5.9, 5.9, -.4, .1, -3.9, 3.9, CONC)                                      # plinth
    box(-5.5, 5.5, .1, 4.0, -3.5, 3.5, SERV)                                      # the hall
    box(-5.6, 5.6, 4.0, 4.4, -3.6, 3.6, GREEN)                                    # parapet
    for y in (.9, 2.0, 3.1): box(-4.9, 4.9, y, y + .55, 3.5, 3.6, DARK)           # louvre bands across the front
    for y in (1.2, 2.6): box(-4.9, 4.9, y, y + .6, -3.6, -3.5, DARK)              # and the back
    box(5.5, 5.58, .1, 2.6, -1.0, .4, GREEN)                                      # a door at the east end
    for x in (-3.2, 0, 3.2):                                                      # roof units, fans turning somewhere under the grilles
        box(x - 1.0, x + 1.0, 4.4, 5.2, -1.0, 1.0, CREAM)
        prism(x, 0, .72, .72, 5.2, 5.28, 10, DARK)
    # the antenna: a green mast with a little dish, its lamp (in code) at the top
    box(4.75, 4.85, 4.4, 7.95, -2.85, -2.75, GREEN)
    box(4.6, 5.0, 4.4, 4.7, -3.0, -2.6, GREEN)                                    # its foot
    prism(4.8, -2.55, .55, .2, 6.3, 6.6, 8, CREAM2)                               # a small dish, pointed up
    # ================= the lift head: where everyone went down =================
    LX = -13
    box(LX - 4.5, LX + 4.5, -.6, 7.2, -3.5, 3.0, LIFT)                             # the concrete block
    for sx in (-1, 1): box(min(LX + sx * 3.1, LX + sx * 4.5), max(LX + sx * 3.1, LX + sx * 4.5), -.6, 7.2, 3.0, 3.5, LIFT)   # piers either side of the doors
    box(LX - 3.1, LX + 3.1, 4.2, 7.2, 3.0, 3.5, LIFT)                              # the wall over them
    box(LX - 4.7, LX + 4.7, 7.2, 7.6, -3.7, 3.7, CONC)                             # its cap
    box(LX - 3.1, LX + 3.1, -.1, 4.2, 2.9, 3.2, DARK)                             # the doors, set in
    box(LX - .06, LX + .06, -.1, 4.2, 3.2, 3.22, CONC)                            # the seam between them
    box(LX - 3.4, LX + 3.4, 4.0, 4.4, 3.22, 3.62, CONC)                           # the lintel
    for i in range(8):                                                            # the hazard band, yellow and dark
        x0 = LX - 3.4 + i * .85
        box(x0, x0 + .85, 4.5, 4.85, 3.5, 3.56, YEL if i % 2 == 0 else DARK)
    box(LX - 3.5, LX + 3.5, -.3, .05, 3.0, 9.4, CONC)                              # the ramp
    for sx in (-1, 1): box(LX + sx * 3.5 - .3, LX + sx * 3.5 + .3, .05, .6, 3.5, 9.4, YEL)   # its kerbs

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

NEAR = build("data"); NEAR.data.materials.append(mat)
RESULT = {"data": len(NEAR.data.polygons), "dims": tuple(round(d, 2) for d in NEAR.dimensions)}
