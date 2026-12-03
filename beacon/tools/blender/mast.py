# Second Spring: radio mast (ASSETS.md #7). Run inside Blender:
#   g = {"__file__": p}; exec(compile(open(p).read(), p, "exec"), g)
# Builds scene "SS_Mast"; export() writes a GLB. Ten of them, one per hilltop, each playing a song.
# A small station, not just a pole (Joe: "think of an outhouse with a pole and some radio equipment round it"):
#   - a chunky three-legged lattice tower, banded cream and deep green bay by bay (the palette's answer to red/white
#     aviation stripes), panel antennas near the top, a dish halfway up, a lamp housing under the game's red blink
#   - a shack a person could walk into: tall and narrow like an outhouse, cream walls, green lean-to roof,
#     a salmon door with a little window, an antenna pole with a yagi off its back corner
#   - a second, bigger dish on a stand, two equipment cabinets, a cable drum, a cable tray from shack to tower
#   - concrete footings that run 1.5 m below ground, so the hilltop's slope never shows a gap
# Sizes are BEFORE the game's 1.25 mast scale. The red glow sits at game y 21 = 16.8 here, just above the lamp box.
# Built thing: flat-shaded. Origin at the tower's foot; front (the shack door) faces +Z in the game (-Y in Blender).
# Game-linear colours (aCol space). Written in game coordinates (Y up), converted to Blender.
import bpy, bmesh, math
from mathutils import Vector, Matrix

sc = bpy.data.scenes.get("SS_Mast") or bpy.data.scenes.new("SS_Mast")
if bpy.context.window: bpy.context.window.scene = sc   # (no window when run with blender -b)
o = bpy.data.objects.get("mast")
if o: me = o.data; bpy.data.objects.remove(o, do_unlink=True); bpy.data.meshes.remove(me)

CREAM, GREEN, SALMON, DISH, DISHIN, DARK, CONC, DRUM = (
    (.80, .74, .56, 1), (.06, .16, .08, 1), (.76, .44, .35, 1), (.76, .74, .66, 1), (.58, .57, .52, 1),
    (.10, .10, .12, 1), (.44, .42, .36, 1), (.56, .36, .28, 1))
PAL = [CREAM, GREEN, SALMON, DISH, DISHIN, DARK, CONC, DRUM]

def G(p): return Vector((p.x, -p.z, p.y))   # game -> Blender
V = lambda x, y, z: Vector((x, y, z))
UP = V(0, 1, 0)

def build(name):
    bm = bmesh.new(); ci = bm.faces.layers.int.new("ci")
    def face(vs, col):
        f = bm.faces.new(vs); f[ci] = PAL.index(col); return f
    def obox(c, ax, ay, az, sx, sy, sz, col):   # a box centred at c with game-space axes ax/ay/az and full sizes
        ax, ay, az = ax.normalized() * sx / 2, ay.normalized() * sy / 2, az.normalized() * sz / 2
        P = [bm.verts.new(G(c + i * ax + j * ay + k * az)) for i in (-1, 1) for j in (-1, 1) for k in (-1, 1)]
        for q in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)): face([P[i] for i in q], col)
    def box(cx, cy, cz, w, h, d, col, rot=0.0):   # axis box in game coords, turned about game Y
        ax = V(math.cos(rot), 0, -math.sin(rot)); az = V(math.sin(rot), 0, math.cos(rot))
        obox(V(cx, cy, cz), ax, UP, az, w, h, d, col)
    def beam(a, b, w, col, h=None):   # a square-section member from a to b
        d = b - a; ref = UP if abs(d.normalized().y) < .9 else V(1, 0, 0)
        u = d.cross(ref).normalized(); v = d.cross(u).normalized()
        obox((a + b) / 2, d, u, v, d.length, w, h or w, col)
    def cyl(c, axis, r, length, n, col, cap=None):   # a closed cylinder along axis
        axis = axis.normalized(); ref = UP if abs(axis.y) < .9 else V(1, 0, 0)
        u = axis.cross(ref).normalized(); v = axis.cross(u).normalized()
        ring = lambda t: [bm.verts.new(G(c + axis * t + (u * math.cos(k * 2 * math.pi / n) + v * math.sin(k * 2 * math.pi / n)) * r)) for k in range(n)]
        A, B = ring(-length / 2), ring(length / 2)
        for k in range(n): m = (k + 1) % n; face([A[k], A[m], B[m], B[k]], col)
        face(A[::-1], cap or col); face(B, cap or col)
    def dish(c, nrm, r, depth, n=12):   # a shallow bowl opening along nrm; pale back, darker inside, a feed arm and horn
        nrm = nrm.normalized(); ref = UP if abs(nrm.y) < .9 else V(1, 0, 0)
        u = nrm.cross(ref).normalized(); v = nrm.cross(u).normalized()
        ring = lambda rr, t: [c + nrm * t + (u * math.cos(k * 2 * math.pi / n) + v * math.sin(k * 2 * math.pi / n)) * rr for k in range(n)]
        for side, col, off in ((1, DISHIN, 0.0), (-1, DISH, -.07)):   # inner surface, then the back a little behind it
            ctr = bm.verts.new(G(c + nrm * off)); mid = [bm.verts.new(G(p + nrm * off)) for p in ring(r * .55, depth * .3)]
            rim = [bm.verts.new(G(p + nrm * off)) for p in ring(r, depth)]
            for k in range(n):
                m = (k + 1) % n
                face(([ctr, mid[k], mid[m]] if side > 0 else [ctr, mid[m], mid[k]]), col)
                face(([mid[k], rim[k], rim[m], mid[m]] if side > 0 else [mid[k], mid[m], rim[m], rim[k]]), col)
            if side > 0: inner_rim = rim
            else: outer_rim = rim
        for k in range(n): m = (k + 1) % n; face([inner_rim[k], outer_rim[k], outer_rim[m], inner_rim[m]], DISH)   # the rim lip
        foc = c + nrm * (depth + r * .55)
        beam(c + nrm * .02, foc, .09, GREEN); box_at = foc
        obox(box_at, u, v, nrm, .22, .22, .26, GREEN)
        return c - nrm * .07   # the back centre, for the mount
    # ---------------- the tower ----------------
    H, R0, R1, NB = 16.2, 1.3, .42, 6
    ang = [math.pi / 2 + k * 2 * math.pi / 3 for k in range(3)]
    def leg(k, y):
        r = R0 + (R1 - R0) * y / H; return V(r * math.cos(ang[k]), y, r * math.sin(ang[k]))
    ys = [H * i / NB for i in range(NB + 1)]
    for i in range(NB):
        col = CREAM if i % 2 == 0 else GREEN
        for k in range(3):
            beam(leg(k, ys[i]), leg(k, ys[i + 1]), .40, col)   # legs, end to end: overlapping them made the two colours z-fight
            beam(leg(k, ys[i + 1]), leg((k + 1) % 3, ys[i + 1]), .28, col)                                              # ring
            a, b = (leg(k, ys[i]), leg((k + 1) % 3, ys[i + 1])) if i % 2 == 0 else (leg((k + 1) % 3, ys[i]), leg(k, ys[i + 1]))
            beam(a, b, .24, col)                                                                                     # one diagonal a face, zigzagging
    for k in range(3):   # concrete feet
        f = leg(k, 0); box(f.x, -.6, f.z, .8, 1.9, .8, CONC)
    # cap plate, lamp housing (glow at 16.8 just above), a stub on top
    box(0, H + .06, 0, 1.0, .14, 1.0, GREEN); box(0, H + .3, 0, .32, .34, .32, CREAM); box(0, H + .5, 0, .44, .07, .44, GREEN)
    # three panel antennas near the top, one on each face
    for k in range(3):
        a = ang[k] + math.pi / 3; yc = 13.2; r = R0 + (R1 - R0) * yc / H
        nrm = V(math.cos(a), 0, math.sin(a)); c = nrm * (r * .5 + .26) + V(0, yc, 0)
        obox(c, V(-math.sin(a), 0, math.cos(a)), UP, nrm, .46, 1.5, .2, CREAM)
        beam(nrm * (r * .5) + V(0, yc, 0), c, .12, GREEN)
    # a crossarm under them, like the old one
    beam(leg(0, 11.4) + V(-1.4, 0, 0), leg(0, 11.4) + V(1.4, 0, 0), .2, GREEN)
    # dish one: halfway up, looking out to the front-left
    yc = 8.6; d1 = V(-.62, .12, .78).normalized(); base = leg(0, yc)
    back = dish(base + V(-.9, 0, .55), d1, 1.0, .32)
    beam(base, back, .16, GREEN)
    # ---------------- the shack ----------------
    SX, SZ, W, D, HF, HB = 3.5, .9, 2.2, 2.0, 3.7, 3.25   # centre, footprint, eave heights front/back
    box(SX, -.6, SZ, W + .4, 1.8, D + .4, CONC)           # plinth, down into the hill
    x0, x1, z0, z1, yb = SX - W / 2, SX + W / 2, SZ - D / 2, SZ + D / 2, .3
    P = [bm.verts.new(G(V(x, y, z))) for (x, y, z) in ((x0, yb, z1), (x1, yb, z1), (x1, yb, z0), (x0, yb, z0), (x0, HF, z1), (x1, HF, z1), (x1, HB, z0), (x0, HB, z0))]
    for q in ((0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7), (0, 3, 2, 1)): face([P[i] for i in q], CREAM)
    slope = V(0, HF - HB, D).normalized()                  # roof runs back-to-front, overhanging all round
    rc = V(SX, (HF + HB) / 2 + .1, SZ + .05)
    rn = slope.cross(V(1, 0, 0)); rn = rn if rn.y > 0 else -rn
    obox(rc, V(1, 0, 0), rn, slope, W + .5, .16, D + .7, GREEN)
    # corner trim, green, so the cream box reads as a built thing
    for (x, z, h) in ((x0, z1, HF), (x1, z1, HF), (x0, z0, HB), (x1, z0, HB)): box(x, (yb + h) / 2, z, .16, h - yb, .16, GREEN)
    # the door: salmon, a green frame, a dark little window high up (the outhouse moon, squared off)
    box(SX, yb + 1.4, z1 + .03, 1.3, 2.9, .06, GREEN)
    box(SX, yb + 1.35, z1 + .07, 1.06, 2.7, .06, SALMON)
    box(SX, yb + 2.4, z1 + .11, .34, .24, .03, DARK)
    box(SX + .38, yb + 1.3, z1 + .12, .1, .1, .06, GREEN)   # handle
    box(SX + .45, .2, z1 + .45, 1.5, .2, .6, CONC)           # a step
    box(x1 + .03, 2.3, SZ - .1, .06, .6, .8, DARK)           # side window
    # antenna pole off the back corner, with a yagi on top
    pb = V(x1 + .12, .3, z0 - .12); pt = V(x1 + .12, 7.6, z0 - .12)
    beam(pb, pt, .18, GREEN); box(pt.x, 7.62, pt.z, .26, .1, .26, GREEN)
    boom = (V(x1 + .12 - .9, 7.1, z0 - .12), V(x1 + .12 + .9, 7.1, z0 - .12)); beam(*boom, .12, CREAM)
    for t in (-.75, -.25, .25, .75):
        c = (boom[0] + boom[1]) / 2 + V(t, 0, 0); beam(c + V(0, 0, -.55 + abs(t) * .2), c + V(0, 0, .55 - abs(t) * .2), .09, CREAM)
    # cable tray from the shack's wall to the tower
    beam(V(x0 - .02, 2.6, SZ - .2), leg(2, 2.6) + V(-.1, 0, .05), .26, GREEN, .16)
    # ---------------- around it ----------------
    # dish two: bigger, on a stand on the other side of the tower, tipped at the sky
    DX, DZ = -3.3, 1.4
    box(DX, -.55, DZ, 1.0, 1.9, 1.0, CONC)
    beam(V(DX, .3, DZ), V(DX, 2.0, DZ), .3, GREEN)
    d2 = V(-.55, .72, .42).normalized(); back = dish(V(DX, 2.15, DZ) + d2 * .35, d2, 1.55, .5, 14)
    beam(V(DX, 2.0, DZ), back, .22, GREEN)
    # two equipment cabinets beside the shack
    for (z, h) in ((.25, 1.5), (1.0, 1.2)):
        box(x1 + .75, .3 + h / 2, z, .7, h, .6, GREEN, rot=.08); box(x1 + .75 - .36, .3 + h * .6, z, .03, h * .45, .4, CREAM, rot=.08)
        box(x1 + .75, -.5, z, .8, 1.6, .7, CONC)
    # a cable drum lying on its side by the door
    cyl(V(SX - 1.7, .5, SZ + 1.9), V(1, 0, .3), .55, .55, 10, DRUM, cap=CREAM)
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

NEAR = build("mast"); NEAR.data.materials.append(mat)

# stand-in for the game's red blink, for previews only (never exported)
def preview_extras():
    nm = "pv_lamp"; o = bpy.data.objects.get(nm)
    if not o:
        m = bpy.data.meshes.new(nm); b = bmesh.new(); bmesh.ops.create_icosphere(b, subdivisions=2, radius=.22)
        bmesh.ops.translate(b, vec=Vector((0, 0, 16.8)), verts=b.verts); b.to_mesh(m); b.free()   # baked in: preview copies sit at z 0
        o = bpy.data.objects.new(nm, m); sc.collection.objects.link(o)
        mt = bpy.data.materials.new(nm); mt.use_nodes = True
        bb = next(n for n in mt.node_tree.nodes if n.type == "BSDF_PRINCIPLED"); bb.inputs["Base Color"].default_value = (1, .23, .16, 1)
        bb.inputs["Emission Color"].default_value = (1, .23, .16, 1); bb.inputs["Emission Strength"].default_value = 8; m.materials.append(mt)
    o.location = (0, 0, 16.8); return o

def export(ob, path):
    for s in bpy.data.scenes:   # clear selection everywhere: a mesh left selected in another scene's view layer would ride along
        for vl in s.view_layers:
            for o in vl.objects:
                if o is not None: o.select_set(False, view_layer=vl)
    bpy.context.window.scene = ob.users_scene[0]; ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.export_scene.gltf(filepath=path, use_selection=True, export_format='GLB', export_yup=True,
        export_normals=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_materials='EXPORT')

RESULT = {"mast": len(NEAR.data.polygons), "dims": tuple(round(d, 2) for d in NEAR.dimensions)}
