# Second Spring: the bandstand (ASSETS.md #18). Run inside Blender:
#   g = {"__file__": p}; exec(compile(open(p).read(), p, "exec"), g)
# or windowless: blender -b --factory-startup --python bg_export.py -- bandstand.py bandstand.glb
# Builds scene "SS_Bandstand". Dancing nightly, in theory: a little octagonal bandstand beside the Hall, the band's chairs
# set out and nobody in them, a dance floor laid on the grass in front. Sizes are BEFORE the game's humanScale (2), same
# plan as the old in-code bandstand: deck radius ~4.8, eight posts on a 4.2 ring (their colliders), open towards +Z where
# the dance floor runs from z 5.55 to 13.15, a lamp post at each corner of the floor at (+-4, 6) and (+-4, 13.5) whose
# glows stay in code at y 3.1. Built to LOOK.md: a cream plinth on a green skirting, a cream deck, chunky green posts, a
# cream balustrade with a green rail, a cream ceiling, a two-tier deep-green roof with a cream band and a salmon finial;
# inside two speakers, four chairs, two music stands, a bass drum; a cream and salmon checkered floor in a green frame,
# string lights between the lamp posts. Flat-shaded. No two parts share a face plane facing the same way (tools/zfight.py).
# Origin at the deck's ground centre; the open side and the floor face +Z in the game.
import bpy, bmesh, math
from mathutils import Vector
def V(*a): return Vector(a[0] if len(a) == 1 else a)

sc = bpy.data.scenes.get("SS_Bandstand") or bpy.data.scenes.new("SS_Bandstand")
if bpy.context.window: bpy.context.window.scene = sc   # (no window when run with blender -b)
o = bpy.data.objects.get("bandstand")
if o: me = o.data; bpy.data.objects.remove(o, do_unlink=True); bpy.data.meshes.remove(me)

CREAM, GREEN, SALMON, DARK, CONC, CREAM2 = (
    (.80, .74, .56, 1), (.06, .16, .08, 1), (.76, .44, .35, 1), (.10, .10, .12, 1), (.44, .42, .36, 1), (.86, .82, .70, 1))
PAL = [CREAM, GREEN, SALMON, DARK, CONC, CREAM2]

def G(v): return V((v.x, -v.z, v.y))   # game -> Blender

R8 = 4.9          # plinth circumradius (corners at 22.5 + k*45 degrees, so a flat face looks straight down +Z)
DECK = .65        # deck top
CEIL = 3.45       # ceiling underside

def build(name):
    bm = bmesh.new(); ci = bm.faces.layers.int.new("ci")
    def face(vs, col):
        f = bm.faces.new(vs); f[ci] = PAL.index(col); return f
    def quads(Q, col):
        for q in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)): face([Q[i] for i in q], col)
    def box(xa, xb, ya, yb, za, zb, col):
        quads([bm.verts.new(G(V((x, y, z)))) for x in (xa, xb) for y in (ya, yb) for z in (za, zb)], col)
    def beam(p1, p2, w, d, col, hint=(0, 1, 0)):   # a bar from p1 to p2: w across, d along the hint
        p1, p2 = V(p1), V(p2); a = (p2 - p1).normalized(); u = V(hint).cross(a).normalized(); v = a.cross(u).normalized()
        quads([bm.verts.new(G(e + u * (s * w / 2) + v * (t * d / 2))) for s in (-1, 1) for t in (-1, 1) for e in (p1, p2)], col)
    def prism(cx, cz, r0, r1, y0, y1, n, col, rot=.5):
        A = [bm.verts.new(G(V((cx + r0 * math.cos((k + rot) * 2 * math.pi / n), y0, cz + r0 * math.sin((k + rot) * 2 * math.pi / n))))) for k in range(n)]
        B = [bm.verts.new(G(V((cx + r1 * math.cos((k + rot) * 2 * math.pi / n), y1, cz + r1 * math.sin((k + rot) * 2 * math.pi / n))))) for k in range(n)]
        for k in range(n): m = (k + 1) % n; face([A[k], A[m], B[m], B[k]], col)
        face(A[::-1], col); face(B, col)
    def xcyl(cx, cy, cz, r, x0, x1, n, col):   # a drum lying along x
        A = [bm.verts.new(G(V((x0, cy + r * math.cos(k * 2 * math.pi / n), cz + r * math.sin(k * 2 * math.pi / n))))) for k in range(n)]
        B = [bm.verts.new(G(V((x1, cy + r * math.cos(k * 2 * math.pi / n), cz + r * math.sin(k * 2 * math.pi / n))))) for k in range(n)]
        for k in range(n): m = (k + 1) % n; face([A[k], A[m], B[m], B[k]], col)
        face(A[::-1], col); face(B, col)

    # ================= the plinth and deck =================
    prism(0, 0, R8, R8, -.3, .55, 8, CREAM)
    prism(0, 0, R8 + .06, R8 + .06, -.2, .08, 8, GREEN)                       # green skirting
    prism(0, 0, R8 - .2, R8 - .2, .55, DECK, 8, CREAM2)                       # the deck boards, a step in from the edge
    AP = R8 * math.cos(math.pi / 8)                                           # apothem: the front face is at z = AP
    box(-1.5, 1.5, -.3, .37, AP - .1, AP + .55, CREAM2)                       # two steps up at the open side
    box(-1.4, 1.4, -.3, .17, AP - .1, AP + 1.1, CREAM2)

    # ================= posts, balustrade, ceiling =================
    PR = 4.2
    post = [V((PR * math.cos(math.radians(22.5 + k * 45)), 0, PR * math.sin(math.radians(22.5 + k * 45)))) for k in range(8)]
    for p in post: box(p.x - .14, p.x + .14, DECK, CEIL, p.z - .14, p.z + .14, GREEN)
    for k in range(8):
        a, b = post[k], post[(k + 1) % 8]
        if k == 1: continue                                                   # the bay facing +Z (posts at 67.5 and 112.5 degrees) is open
        beam(a + V((0, 1.05, 0)), b + V((0, 1.05, 0)), .12, .8, CREAM)        # balustrade panel
        beam(a + V((0, 1.55, 0)), b + V((0, 1.55, 0)), .24, .2, GREEN)        # its rail
    prism(0, 0, 5.5, 5.5, CEIL, 3.8, 8, CREAM)                                # ceiling and cream frieze

    # ================= the roof =================
    prism(0, 0, 5.75, 2.2, 3.8, 5.2, 8, GREEN)                                # lower tier, overhanging
    prism(0, 0, 2.35, 2.35, 5.2, 5.45, 8, CREAM)                              # a cream band
    prism(0, 0, 2.2, .08, 5.45, 6.5, 8, GREEN)                                # the cap
    prism(0, 0, .12, .12, 6.3, 6.9, 6, SALMON, rot=0)                         # finial stem
    prism(0, 0, .3, .3, 6.9, 7.3, 8, SALMON, rot=0)                           # finial knob

    # ================= the band, nobody in it =================
    for sx in (-1, 1): box(sx * 1.2 - .25, sx * 1.2 + .25, DECK, DECK + 1.1, -1.2, -.8, DARK)   # speakers
    for (x, z, r) in ((-2.4, .2, .5), (-.8, .9, .2), (.8, .9, -.2), (2.4, .2, -.5)):          # four chairs, in an arc, facing the floor
        c, s = math.cos(r), math.sin(r)
        def C(dx, dz): return (x + dx * c + dz * s, z - dx * s + dz * c)
        x0, z0 = C(0, 0)
        box(x0 - .25, x0 + .25, DECK + .42, DECK + .5, z0 - .25, z0 + .25, CREAM2)            # seat
        bx, bz = C(0, -.24); box(bx - .25, bx + .25, DECK + .5, DECK + 1.0, bz - .04, bz + .04, CREAM2)   # back
        for (dx, dz) in ((-.2, -.2), (.2, -.2), (-.2, .2), (.2, .2)):
            lx, lz = C(dx, dz); box(lx - .03, lx + .03, DECK, DECK + .42, lz - .03, lz + .03, DARK)
    for x in (-1.6, 1.6):                                                     # music stands
        box(x - .03, x + .03, DECK, DECK + 1.1, 1.6 - .03, 1.6 + .03, DARK)
        beam((x - .3, DECK + 1.15, 1.55), (x + .3, DECK + 1.15, 1.55), .05, .45, DARK, hint=(0, 1, -.5))
    xcyl(0, DECK + .42, -2.3, .4, -.2, .2, 12, SALMON); xcyl(0, DECK + .42, -2.3, .33, -.23, .23, 12, CREAM2)   # bass drum, its heads

    # ================= the dance floor =================
    for i in range(4):
        for k in range(4):
            x0 = -3.8 + i * 1.9; z0 = 5.55 + k * 1.9
            box(x0, x0 + 1.9, -.05, .06, z0, z0 + 1.9, CREAM2 if (i + k) % 2 else SALMON)
    for (xa, xb, za, zb) in ((-4.1, 4.1, 5.25, 5.55), (-4.1, 4.1, 13.15, 13.45), (-4.1, -3.8, 5.55, 13.15), (3.8, 4.1, 5.55, 13.15)):
        box(xa, xb, -.05, .04, za, zb, GREEN)                                 # its frame

    # ================= lamp posts and string lights =================
    tops = []
    for (x, z) in ((-4, 6), (4, 6), (-4, 13.5), (4, 13.5)):
        box(x - .09, x + .09, 0, 2.85, z - .09, z + .09, GREEN)
        box(x - .22, x + .22, 2.85, 3.35, z - .22, z + .22, CREAM2)           # lamp head (the glow sits in it)
        box(x - .28, x + .28, 3.35, 3.47, z - .28, z + .28, GREEN)            # its cap
        tops.append(V((x, 3.3, z)))
    for (a, b) in ((tops[0], tops[2]), (tops[1], tops[3]), (tops[2], tops[3]), (tops[0], tops[1])):
        n = 7; prev = None
        for j in range(n + 1):
            t = j / n; p = a.lerp(b, t) - V((0, math.sin(t * math.pi) * .7, 0))
            if prev is not None: beam(prev, p, .04, .04, DARK)   # the wire
            if 0 < j < n: box(p.x - .11, p.x + .11, p.y - .34, p.y - .12, p.z - .11, p.z + .11, CREAM2 if j % 2 else SALMON)   # a bulb
            prev = p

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

NEAR = build("bandstand"); NEAR.data.materials.append(mat)

def export(ob, path):
    for s in bpy.data.scenes:   # clear selection everywhere: a mesh left selected in another scene's view layer would ride along
        for vl in s.view_layers:
            for o in vl.objects:
                if o is not None: o.select_set(False, view_layer=vl)
    bpy.context.window.scene = ob.users_scene[0]; ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.export_scene.gltf(filepath=path, use_selection=True, export_format='GLB', export_yup=True,
        export_normals=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_materials='EXPORT')

RESULT = {"bandstand": len(NEAR.data.polygons), "dims": tuple(round(d, 2) for d in NEAR.dimensions)}
