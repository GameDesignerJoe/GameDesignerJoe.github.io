# Second Spring: the Hall (ASSETS.md #17). Run inside Blender:
#   g = {"__file__": p}; exec(compile(open(p).read(), p, "exec"), g)
# or windowless: blender -b --factory-startup --python bg_export.py -- hall.py hall.glb
# Builds scene "SS_Hall". The one building made for everybody at once, as in the key art: a cream hall behind the gate with
# a small tower. World size (landmarks are not scaled), same plan as the old in-code hall: the main hall x +-26, z -18..6,
# wings either side to x +-42, the tower over the left wing at (-33, -6), a porch on seven columns along the front, steps,
# the 86 x 64 forecourt. So its colliders and the lamp on the spire still fit. Only the building: the food trucks, tables
# for two and the bunting round the forecourt stay in code (they belong to the village kit, #20).
# Built to LOOK.md: cream walls, salmon roofs with deep-green ridge caps, a whole front wall of dark glass behind cream
# mullions, green doors, a green round window in the gable, a clock that says ten to two. Flat-shaded.
# No two parts share a face plane facing the same way (see tools/zfight.py).
# Origin at the forecourt's ground centre; the front faces +Z in the game.
import bpy, bmesh, math
from mathutils import Vector
def V(*a): return Vector(a[0] if len(a) == 1 else a)

sc = bpy.data.scenes.get("SS_Hall") or bpy.data.scenes.new("SS_Hall")
if bpy.context.window: bpy.context.window.scene = sc   # (no window when run with blender -b)
o = bpy.data.objects.get("hall")
if o: me = o.data; bpy.data.objects.remove(o, do_unlink=True); bpy.data.meshes.remove(me)

CREAM, GREEN, SALMON, DARK, CONC, CREAM2 = (
    (.80, .74, .56, 1), (.06, .16, .08, 1), (.76, .44, .35, 1), (.10, .10, .12, 1), (.44, .42, .36, 1), (.86, .82, .70, 1))
PAL = [CREAM, GREEN, SALMON, DARK, CONC, CREAM2]

def G(v): return V((v.x, -v.z, v.y))   # game -> Blender

FL = .4   # forecourt top

def build(name):
    bm = bmesh.new(); ci = bm.faces.layers.int.new("ci")
    def face(vs, col):
        f = bm.faces.new(vs); f[ci] = PAL.index(col); return f
    def quads(Q, col):   # eight corners as (x0/x1) x (y0/y1) x (z0/z1) -> six faces
        for q in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)): face([Q[i] for i in q], col)
    def box(xa, xb, ya, yb, za, zb, col):
        quads([bm.verts.new(G(V((x, y, z)))) for x in (xa, xb) for y in (ya, yb) for z in (za, zb)], col)
    def prism(cx, cz, r0, r1, y0, y1, n, col, rot=.5):   # an upright n-sided prism / frustum
        A = [bm.verts.new(G(V((cx + r0 * math.cos((k + rot) * 2 * math.pi / n), y0, cz + r0 * math.sin((k + rot) * 2 * math.pi / n))))) for k in range(n)]
        B = [bm.verts.new(G(V((cx + r1 * math.cos((k + rot) * 2 * math.pi / n), y1, cz + r1 * math.sin((k + rot) * 2 * math.pi / n))))) for k in range(n)]
        for k in range(n): m = (k + 1) % n; face([A[k], A[m], B[m], B[k]], col)
        face(A[::-1], col); face(B, col)
    def zdisc(cx, cy, r, z0, z1, n, col):   # a disc lying flat on a wall that faces +z
        A = [bm.verts.new(G(V((cx + r * math.cos(k * 2 * math.pi / n), cy + r * math.sin(k * 2 * math.pi / n), z0)))) for k in range(n)]
        B = [bm.verts.new(G(V((cx + r * math.cos(k * 2 * math.pi / n), cy + r * math.sin(k * 2 * math.pi / n), z1)))) for k in range(n)]
        for k in range(n): m = (k + 1) % n; face([A[k], A[m], B[m], B[k]], col)
        face(A[::-1], col); face(B, col)
    def gabled(cx, cz, hw, hl, y0, top, ridge, wall, ov=1.5):
        # a building with its ridge running along z: walls x cx+-hw, z cz+-hl, y0..top; gable ends up to the ridge; two roof slabs
        box(cx - hw, cx + hw, y0, top, cz - hl, cz + hl, wall)
        P = lambda u, y, v: bm.verts.new(G(V((cx + u, y, cz + v))))
        T = [P(-hw, top, -hl), P(hw, top, -hl), P(0, ridge, -hl), P(-hw, top, hl), P(hw, top, hl), P(0, ridge, hl)]
        face([T[0], T[2], T[1]], wall); face([T[3], T[4], T[5]], wall)                       # gable ends
        face([T[0], T[3], T[5], T[2]], wall); face([T[1], T[2], T[5], T[4]], wall)           # (hidden under the roof)
        sl = (ridge - top) / hw; th = .7; lift = .03
        for s in (-1, 1):
            E = top - ov * sl + lift; Rr = ridge + lift
            Q = [P(s * (hw + ov) if a else 0, (E if a else Rr) + (th if b else 0), c) for a in (0, 1) for b in (0, 1) for c in (-hl - ov, hl + ov)]
            quads(Q, SALMON)
        box(cx - .55, cx + .55, ridge + lift + th - .2, ridge + lift + th + .35, cz - hl - ov - .1, cz + hl + ov + .1, GREEN)   # ridge cap

    # ================= the forecourt =================
    box(-43, 43, -.3, FL, -26, 38, CONC)

    # ================= the main hall and its wings =================
    gabled(0, -6, 26, 12, FL, 13, 22, CREAM)
    for sx in (-1, 1): gabled(sx * 33, -6, 9, 8, FL, 9, 14, CREAM)
    # back wall: five tall windows
    for x in (-18, -9, 0, 9, 18): box(x - 1.6, x + 1.6, 3.5, 10.5, -18.06, -18, DARK)
    # wing fronts: three windows each, and a cream sill
    for sx in (-1, 1):
        for dx in (-5, 0, 5):
            x = sx * 33 + dx
            if sx < 0 and dx == 0: continue                                      # the tower stands here
            box(x - 1.3, x + 1.3, 3.2, 7.2, 2, 2.06, DARK); box(x - 1.6, x + 1.6, 2.9, 3.2, 2, 2.3, CREAM2)
    # the front: a whole wall of glass behind cream mullions, green doors in the middle, a round window in the gable
    box(-17, 17, 2.0, 10.5, 6, 6.06, DARK)
    for x in (-15, -9, 9, 15): box(x - .25, x + .25, 1.8, 10.7, 6.02, 6.16, CREAM2)
    box(-17.3, 17.3, 10.5, 11.0, 6.02, 6.2, CREAM2)                               # head over the glass
    box(-3.6, 3.6, 1.6, 8.6, 6.01, 6.12, GREEN)                                   # doors
    box(-.06, .06, 1.6, 8.6, 6.12, 6.14, DARK)                                    # the gap between them
    zdisc(0, 17.2, 2.4, 6.0, 6.1, 16, GREEN); zdisc(0, 17.2, 1.8, 6.02, 6.16, 16, DARK)

    # ================= the porch =================
    box(-29, 29, FL, 1.6, 6, 15.5, CREAM2)                                        # porch deck
    for k in range(3): box(-(18 + k), 18 + k, FL, 1.6 - k * .4, 15.5, 16.7 + k * 1.2, CREAM2)   # steps down to the forecourt
    for i in range(7):
        x = -26 + i * 26 / 3; prism(x, 13.6, .9, .75, 1.6, 12.4, 10, CREAM)       # seven columns
    box(-29, 29, 12.4, 13.3, 6, 15.2, SALMON)                                     # porch roof
    box(-29.2, 29.2, 12.1, 12.6, 14.9, 15.4, GREEN)                               # its green fascia

    # ================= the tower =================
    TX, TZ, TW = -33, -6, 3.5
    box(TX - TW, TX + TW, FL, 30, TZ - TW, TZ + TW, CREAM)
    box(TX - TW - .35, TX + TW + .35, 29.6, 30.6, TZ - TW - .35, TZ + TW + .35, GREEN)   # cornice
    for (dx, dz, w, d) in ((0, TW, 1.4, .06), (0, -TW - .06, 1.4, .06), (TW, 0, .06, 1.4), (-TW - .06, 0, .06, 1.4)):   # belfry openings
        if d == .06: box(TX - w, TX + w, 24.5, 28.2, TZ + dz, TZ + dz + d, DARK)
        else: box(TX + dx, TX + dx + w, 24.5, 28.2, TZ - d, TZ + d, DARK)
    prism(TX, TZ, (TW + .7) * math.sqrt(2), .06, 30.6, 39, 4, SALMON)            # the spire
    # the clock, ten to two
    zdisc(TX, 19.5, 2.3, TZ + TW, TZ + TW + .12, 16, CREAM2)
    def hand(ang, L, w, z0, z1):   # a clock hand from the centre, at an angle (0 = three o'clock), as a thin flat box
        c, sn = math.cos(ang), math.sin(ang); u, v = V((c, sn, 0)), V((-sn, c, 0)); o = V((TX, 19.5, 0))
        quads([bm.verts.new(G(o + u * (a_ * L) + v * (b_ * w / 2) + V((0, 0, z)))) for a_ in (-.12, 1) for b_ in (-1, 1) for z in (z0, z1)], DARK)
    hand(math.radians(150), 1.95, .28, TZ + TW + .12, TZ + TW + .18)             # minute hand on the ten
    hand(math.radians(35), 1.3, .38, TZ + TW + .18, TZ + TW + .24)               # hour hand nearly on the two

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

NEAR = build("hall"); NEAR.data.materials.append(mat)

def export(ob, path):
    for s in bpy.data.scenes:   # clear selection everywhere: a mesh left selected in another scene's view layer would ride along
        for vl in s.view_layers:
            for o in vl.objects:
                if o is not None: o.select_set(False, view_layer=vl)
    bpy.context.window.scene = ob.users_scene[0]; ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.export_scene.gltf(filepath=path, use_selection=True, export_format='GLB', export_yup=True,
        export_normals=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_materials='EXPORT')

RESULT = {"hall": len(NEAR.data.polygons), "dims": tuple(round(d, 2) for d in NEAR.dimensions)}
