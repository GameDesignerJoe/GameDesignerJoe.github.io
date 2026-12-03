# Second Spring: video house (ASSETS.md #14). Run inside Blender:
#   g = {"__file__": p}; exec(compile(open(p).read(), p, "exec"), g)
# or windowless: blender -b --factory-startup --python bg_export.py -- house.py house.glb
# Builds scene "SS_House". A little house in a thicket with every light on; one of three, each holding a music video on a
# tablet. World size (not humanScaled), same plan as the old in-code house so its colliders, the tablet, the porch light,
# the room lights and the telephone wire (which ends at the ridge, 5.2 m up) all still fit: 8 x 6 m inside, the back wall
# at z = -3, side walls at x = +-4, the table at the back with the tablet on it (the tablet and every glow stay in code).
# The front is open under a lintel between two short wall stubs, so you can walk in and see the tablet from outside.
# Built to LOOK.md: cream walls, deep-green roof and trim, warm lit windows with green frames and window boxes, a concrete
# plinth and step, a chimney; inside a table, an armchair, a rug, a standard lamp; olive bushes pressed round it.
# No two parts share a face plane facing the same way (z-fighting: see tools/zfight.py).
# Origin at the floor's ground centre; the open front faces +Z in the game (-Y in Blender).
import bpy, bmesh, math, random
from mathutils import Vector, Matrix
def V(*a): return Vector(a[0] if len(a) == 1 else a)

sc = bpy.data.scenes.get("SS_House") or bpy.data.scenes.new("SS_House")
if bpy.context.window: bpy.context.window.scene = sc   # (no window when run with blender -b)
o = bpy.data.objects.get("house")
if o: me = o.data; bpy.data.objects.remove(o, do_unlink=True); bpy.data.meshes.remove(me)

CREAM, GREEN, SALMON, DARK, CONC, LIT, BUSH, BUSH2, CREAM2 = (
    (.80, .74, .56, 1), (.06, .16, .08, 1), (.76, .44, .35, 1), (.10, .10, .12, 1), (.44, .42, .36, 1),
    (1.0, .76, .34, 1), (.16, .22, .08, 1), (.30, .33, .12, 1), (.86, .82, .70, 1))
PAL = [CREAM, GREEN, SALMON, DARK, CONC, LIT, BUSH, BUSH2, CREAM2]

def G(v): return V((v.x, -v.z, v.y))   # game -> Blender

XW, ZB, ZF, T = 4.15, -3.15, 3.15, .3     # outer wall faces (side x, back z, front z) and wall thickness
FL, EAVE = .2, 3.4                         # floor top, wall top
RY, RT, RX, RZ = 5.45, .22, 4.75, 3.7      # ridge top, roof thickness, eave line x, roof overhang z
rnd = random.Random(14)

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
    def slab(pts2, za, zb, col):   # a polygon in game x/y, extruded along z (gables, roof slabs)
        A = [bm.verts.new(G(V((x, y, za)))) for (x, y) in pts2]; B = [bm.verts.new(G(V((x, y, zb)))) for (x, y) in pts2]
        n = len(pts2)
        for k in range(n): m = (k + 1) % n; face([A[k], A[m], B[m], B[k]], col)
        face(A[::-1], col); face(B, col)
    def blob(cx, cy, cz, sx, sy, sz, col, col2):   # a lumpy bush: a squashed icosphere, faces in two greens
        r = bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1, matrix=Matrix.Identity(4))
        for v in r["verts"]:
            k = .85 + rnd.random() * .3; p = V((v.co.x * sx * k + cx, v.co.z * sy * k + cy, v.co.y * sz * k + cz)); v.co = G(p)
        for f in {f for v in r["verts"] for f in v.link_faces}: f[ci] = PAL.index(col if rnd.random() < .65 else col2)
    def window(cx, cz, rot, y0, y1, w, box_=True):   # a lit window on a wall's outer face at (cx, cz), facing rot (0 = +z)
        a = (cx, cz); x0, x1 = cx - w / 2, cx + w / 2; fw = .1
        box(x0 + fw, x1 - fw, y0 + fw, y1 - fw, cz, cz + .04, LIT, rot, a)                     # the pane, lit from inside
        box(x0, x1, y0, y0 + fw, cz, cz + .08, GREEN, rot, a); box(x0, x1, y1 - fw, y1, cz, cz + .08, GREEN, rot, a)   # frame
        box(x0, x0 + fw, y0 + fw, y1 - fw, cz, cz + .08, GREEN, rot, a); box(x1 - fw, x1, y0 + fw, y1 - fw, cz, cz + .08, GREEN, rot, a)
        box(cx - .03, cx + .03, y0 + fw, y1 - fw, cz, cz + .07, GREEN, rot, a)                 # glazing bars
        box(x0 + fw, cx - .03, (y0 + y1) / 2 - .03, (y0 + y1) / 2 + .03, cz, cz + .07, GREEN, rot, a)
        box(cx + .03, x1 - fw, (y0 + y1) / 2 - .03, (y0 + y1) / 2 + .03, cz, cz + .07, GREEN, rot, a)
        if box_:                                                                            # a window box with flowers
            box(x0 + .05, x1 - .05, y0 - .32, y0 - .02, cz, cz + .3, GREEN, rot, a)
            for k in range(4):
                fx = x0 + .25 + k * (w - .5) / 3
                box(fx - .09, fx + .09, y0 - .02, y0 + .14, cz + .08, cz + .24, SALMON if k % 2 == 0 else CREAM2, rot, a)

    # ================= the shell =================
    box(-XW - .25, XW + .25, -.4, FL, ZB - .25, ZF + .3, CONC)                                 # plinth
    box(-1.3, 1.3, -.4, .05, ZF + .3, ZF + .95, CONC)                                         # front step
    box(-XW, XW, FL, EAVE, ZB, ZB + T, CREAM)                                                 # back wall
    box(-XW, -XW + T, FL, EAVE, ZB + T, ZF, CREAM); box(XW - T, XW, FL, EAVE, ZB + T, ZF, CREAM)   # side walls
    OP = 2.6                                                                                  # half-width of the open front
    box(-XW + T, -OP, FL, EAVE, ZF - T, ZF, CREAM); box(OP, XW - T, FL, EAVE, ZF - T, ZF, CREAM)  # front wall stubs
    box(-OP, OP, 2.95, EAVE, ZF - T, ZF, CREAM)                                               # lintel
    box(-OP, -OP + .12, FL, 2.83, ZF - T - .04, ZF + .04, GREEN); box(OP - .12, OP, FL, 2.83, ZF - T - .04, ZF + .04, GREEN)  # door posts
    box(-OP, OP, 2.83, 2.95, ZF - T - .04, ZF + .04, GREEN)                       # and the head over them
    # gables front and back, under the roof
    under = lambda x: RY - RT - (RY - RT - EAVE - .04) * abs(x) / RX - .03
    gab = [(-XW, EAVE), (XW, EAVE), (XW, under(XW)), (0, under(0)), (-XW, under(XW))]
    slab(gab, ZB, ZB + T, CREAM); slab(gab, ZF - T, ZF, CREAM)
    # roof: two green slabs meeting at the ridge, a cream ridge cap
    slab([(0, RY - RT), (RX, EAVE + .04), (RX, EAVE + .04 + RT), (0, RY)], -RZ, RZ, GREEN)
    slab([(0, RY), (-RX, EAVE + .04 + RT), (-RX, EAVE + .04), (0, RY - RT)], -RZ, RZ, GREEN)
    box(-.14, .14, RY - .06, RY + .1, -RZ - .05, RZ + .05, CREAM)
    box(2.0, 2.6, 3.6, 6.3, -1.9, -1.3, CONC); box(1.94, 2.66, 6.3, 6.45, -1.96, -1.24, GREEN)   # chimney and its cap
    box(-.08, .08, RY + .1, RY + .45, -.08, .08, GREEN); box(-.25, .25, RY + .45, RY + .55, -.04, .04, CREAM2)   # where the phone line lands
    # ================= windows, every one lit =================
    for sx in (-1, 1):
        for zc in (-1.45, 1.3): window(sx * XW, zc, math.pi / 2 * sx, 1.3, 2.6, 1.3)
    window(-2.2, ZB, math.pi, 1.3, 2.6, 1.3); window(2.3, ZB, math.pi, 1.5, 2.4, .9, False)
    window(0, ZF, 0, 3.75, 4.55, .8, False)                                                  # the little one in the front gable
    box(-.16, .16, 2.55, 2.75, ZF + .04, ZF + .2, GREEN); box(-.1, .1, 2.6, 2.7, ZF + .2, ZF + .24, LIT)   # porch lamp under the lintel
    # ================= inside =================
    box(-.95, .95, .94, 1.06, -2.22, -1.18, CREAM2)                                           # the table the tablet is on
    for (x, z) in ((-.8, -2.1), (.8, -2.1), (-.8, -1.3), (.8, -1.3)): box(x - .05, x + .05, FL, .94, z - .05, z + .05, GREEN)
    box(-1.6, 1.6, FL, FL + .02, -1.9, .6, SALMON)                                            # rug
    AX, AZ = -2.5, -.2                                                                        # an armchair turned to the table
    box(AX - .5, AX + .5, FL, .62, AZ - .45, AZ + .45, SALMON, -.7, (AX, AZ))
    box(AX - .5, AX + .5, .62, 1.45, AZ + .25, AZ + .45, SALMON, -.7, (AX, AZ))
    for sx in (-1, 1): box(AX + sx * .5 - (.14 if sx > 0 else 0), AX + sx * .5 + (0 if sx > 0 else .14), .62, .9, AZ - .45, AZ + .25, SALMON, -.7, (AX, AZ))
    box(2.9, 3.1, FL, FL + .06, -2.1, -1.9, GREEN); box(2.97, 3.03, FL + .06, 1.9, -2.03, -1.97, GREEN)   # standard lamp
    box(2.75, 3.25, 1.9, 2.25, -2.25, -1.75, LIT)
    box(XW - T - .45, XW - T, FL, 1.0, .4, 2.2, GREEN); box(XW - T - .45, XW - T - .02, 1.0, 1.04, .45, 2.15, CREAM2)   # a low cupboard
    # ================= the thicket pressed round it =================
    for (x, z, s, h) in ((-5.7, -2.2, 1.3, 1.1), (-5.9, 1.4, 1.1, .9), (5.8, -1.0, 1.4, 1.2), (5.6, 2.6, 1.0, .8),
                         (-2.6, -4.6, 1.5, 1.1), (1.2, -4.8, 1.3, 1.3), (4.4, -4.3, 1.1, .9), (-4.9, 3.9, .8, .7), (4.8, 4.2, .9, .8)):
        for k in range(3):                                                                     # each bush a clump of three lumps
            a = rnd.random() * 6.28; d = s * .45 * (k > 0)
            blob(x + math.cos(a) * d, h * (.55 if k == 0 else .4), z + math.sin(a) * d, s * (1 if k == 0 else .7), h * (1 if k == 0 else .75), s * .9 * (1 if k == 0 else .7), BUSH, BUSH2)
    return bm

def finish(bm, name):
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

NEAR = finish(build("house"), "house"); NEAR.data.materials.append(mat)

def export(ob, path):
    for s in bpy.data.scenes:   # clear selection everywhere: a mesh left selected in another scene's view layer would ride along
        for vl in s.view_layers:
            for o in vl.objects:
                if o is not None: o.select_set(False, view_layer=vl)
    bpy.context.window.scene = ob.users_scene[0]; ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.export_scene.gltf(filepath=path, use_selection=True, export_format='GLB', export_yup=True,
        export_normals=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_materials='EXPORT')

RESULT = {"house": len(NEAR.data.polygons), "dims": tuple(round(d, 2) for d in NEAR.dimensions)}
