# Second Spring: resident pod (ASSETS.md #9). Run inside Blender:
#   g = {"__file__": p}; exec(compile(open(p).read(), p, "exec"), g)
# Builds scene "SS_Pod"; export() writes a GLB. One dome home; the game sets six in an arc for each residents' quarter
# (doors facing the lamp in the middle) and three, sized up and down, for the pods by the lake.
# Sizes are BEFORE the game's humanScale (2): the dome is 2.3 m radius here, the same as the old one, so the arcs still fit.
# Built to LOOK.md: a cream dome, deep-green trim (base ring, door, porthole rims, vent), a little arched porch at the
# front so the silhouette isn't just a bowl, a salmon lead hanging on the hook by the door ("a lead hook by every door").
# The dome smooth, the built bits flat. Origin at the dome's ground centre; the door faces +Z in the game (-Y in Blender).
import bpy, bmesh, math
from mathutils import Vector

sc = bpy.data.scenes.get("SS_Pod") or bpy.data.scenes.new("SS_Pod")
if bpy.context.window: bpy.context.window.scene = sc   # (no window when run with blender -b)
o = bpy.data.objects.get("pod")
if o: me = o.data; bpy.data.objects.remove(o, do_unlink=True); bpy.data.meshes.remove(me)

SHELL, GREEN, SALMON, DARK, CONC, CREAM2 = (
    (.80, .74, .56, 1), (.06, .16, .08, 1), (.76, .44, .35, 1), (.10, .10, .12, 1), (.44, .42, .36, 1), (.86, .82, .70, 1))
PAL = [SHELL, GREEN, SALMON, DARK, CONC, CREAM2]

def G(x, y, z): return Vector((x, -z, y))   # game -> Blender

R, SQ = 2.3, .86   # dome radius, and how much it's squashed

def build(name):
    bm = bmesh.new(); ci = bm.faces.layers.int.new("ci"); sm = bm.faces.layers.int.new("sm")
    def face(vs, col, smooth=0):
        f = bm.faces.new(vs); f[ci] = PAL.index(col); f[sm] = smooth; return f
    def box(xa, xb, ya, yb, za, zb, col, rot=0.0, about=(0, 0)):   # axis box, optionally turned about game Y round a point
        c, s = math.cos(rot), math.sin(rot)
        def P(x, y, z):
            x, z = x - about[0], z - about[1]; return G(about[0] + x * c + z * s, y, about[1] - x * s + z * c)
        V = [bm.verts.new(P(x, y, z)) for x in (xa, xb) for y in (ya, yb) for z in (za, zb)]
        for q in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)): face([V[i] for i in q], col)
    def disc(cx, cy, cz, nrm, r, depth, n, col, rim=None):   # a short cylinder along nrm (a porthole, a vent)
        nrm = nrm.normalized(); ref = Vector((0, 1, 0)) if abs(nrm.y) < .9 else Vector((1, 0, 0))
        u = nrm.cross(ref).normalized(); v = nrm.cross(u).normalized(); c0 = Vector((cx, cy, cz))
        ring = lambda t: [bm.verts.new(G(*(c0 + nrm * t + (u * math.cos(k * 2 * math.pi / n) + v * math.sin(k * 2 * math.pi / n)) * r))) for k in range(n)]
        A, B = ring(-depth), ring(depth)
        for k in range(n): m = (k + 1) % n; face([A[k], A[m], B[m], B[k]], rim or col)
        face(A[::-1], rim or col); face(B, col)
    # ---- the dome: rings from the top down to the ground ----
    NP, NT = 16, 5
    top = bm.verts.new(G(0, R * SQ, 0))
    rings = [[bm.verts.new(G(R * math.sin(t) * math.cos(p), R * math.cos(t) * SQ, R * math.sin(t) * math.sin(p)))
              for p in [k * 2 * math.pi / NP for k in range(NP)]] for t in [math.pi / 2 * j / NT for j in range(1, NT + 1)]]
    for k in range(NP):
        m = (k + 1) % NP; face([top, rings[0][m], rings[0][k]], SHELL, 1)
        for j in range(NT - 1): face([rings[j][k], rings[j][m], rings[j + 1][m], rings[j + 1][k]], SHELL, 1)
    face(rings[-1][::-1], SHELL)   # floor, so it's closed
    # green base ring
    n = 16; lo = [bm.verts.new(G((R + .08) * math.cos(k * 2 * math.pi / n), -.1, (R + .08) * math.sin(k * 2 * math.pi / n))) for k in range(n)]
    hi = [bm.verts.new(G((R + .08) * math.cos(k * 2 * math.pi / n), .22, (R + .08) * math.sin(k * 2 * math.pi / n))) for k in range(n)]
    for k in range(n): m = (k + 1) % n; face([lo[k], lo[m], hi[m], hi[k]], GREEN)
    face(hi, GREEN)
    # ---- the porch: an arch pushed out of the front of the dome ----
    W2, WH, Z0, Z1, NA = .62, 1.1, 1.0, 2.75, 6
    prof = [(-W2, -.1), (-W2, WH)] + [(-W2 * math.cos(math.pi * i / NA), WH + W2 * math.sin(math.pi * i / NA)) for i in range(1, NA)] + [(W2, WH), (W2, -.1)]
    back = [bm.verts.new(G(x, y, Z0)) for (x, y) in prof]; front = [bm.verts.new(G(x, y, Z1)) for (x, y) in prof]
    for i in range(len(prof) - 1): face([back[i], back[i + 1], front[i + 1], front[i]], SHELL)
    face(front[::-1], SHELL); face(back, SHELL); face([back[-1], back[0], front[0], front[-1]], SHELL)
    # green arch trim round the porch mouth
    for i in range(len(prof) - 1):
        (xa, ya), (xb, yb) = prof[i], prof[i + 1]
        a = Vector((xa, ya)); b = Vector((xb, yb)); d = (b - a); nn = Vector((-d.y, d.x)).normalized() * .1
        q = [bm.verts.new(G(p.x, p.y, z)) for p in (a, b, b + nn, a + nn) for z in (Z1 - .02,)]
        q2 = [bm.verts.new(G(p.x, p.y, Z1 + .08)) for p in (a, b, b + nn, a + nn)]
        face(q, GREEN); face(q2[::-1], GREEN)
        for k in range(4): m = (k + 1) % 4; face([q[k], q[m], q2[m], q2[k]], GREEN)
    # the door: green, a little cream porthole, a handle; a concrete step
    box(-.42, .42, 0, 1.6, Z1, Z1 + .06, GREEN)
    disc(0, 1.22, Z1 + .08, Vector((0, 0, 1)), .17, .03, 10, CREAM2, rim=GREEN)
    box(.26, .34, .72, .8, Z1 + .06, Z1 + .14, CREAM2)
    box(-.8, .8, -.25, .08, Z1, Z1 + .55, CONC)
    # two portholes on the dome's flanks, and a vent on top
    for a in (math.radians(25), math.radians(155)):
        y = 1.1; rr = math.sqrt(max(R * R - (y / SQ) ** 2, 0)) + .02; nrm = Vector((math.cos(a), .3, math.sin(a)))
        disc(rr * math.cos(a), y, rr * math.sin(a), nrm, .28, .07, 10, DARK, rim=GREEN)
    disc(-.7, R * SQ - .1, -.5, Vector((0, 1, 0)), .16, .35, 8, GREEN)
    disc(-.7, R * SQ + .27, -.5, Vector((0, 1, 0)), .24, .04, 8, GREEN)
    # the lead hook beside the door, out on the path: a green post, a cream bracket, a salmon lead hanging in a loop
    hx, hz = 1.15, 3.3
    box(hx - .08, hx + .08, -.3, 1.35, hz - .08, hz + .08, GREEN)
    box(hx - .1, hx + .1, 1.35, 1.43, hz - .1, hz + .1, GREEN)
    box(hx - .04, hx + .04, 1.0, 1.08, hz + .08, hz + .26, CREAM2); box(hx - .04, hx + .04, 1.0, 1.16, hz + .22, hz + .28, CREAM2)
    box(hx - .03, hx + .03, .55, 1.06, hz + .2, hz + .25, SALMON)                     # the lead, hanging
    box(hx - .03, hx + .03, .5, .58, hz + .1, hz + .4, SALMON)                         # its loop handle
    box(hx - .03, hx + .03, .5, .72, hz + .36, hz + .42, SALMON)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ca = me.color_attributes.new("Col", 'FLOAT_COLOR', 'CORNER'); idx = me.attributes["ci"].data; smd = me.attributes["sm"].data
    for p in me.polygons:
        p.use_smooth = bool(smd[p.index].value)
        for li in p.loop_indices: ca.data[li].color = PAL[idx[p.index].value]
    for a in ("ci", "sm", "sharp_edge", "sharp_face"):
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

NEAR = build("pod"); NEAR.data.materials.append(mat)

def export(ob, path):
    for s in bpy.data.scenes:   # clear selection everywhere: a mesh left selected in another scene's view layer would ride along
        for vl in s.view_layers:
            for o in vl.objects:
                if o is not None: o.select_set(False, view_layer=vl)
    bpy.context.window.scene = ob.users_scene[0]; ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.export_scene.gltf(filepath=path, use_selection=True, export_format='GLB', export_yup=True,
        export_normals=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_materials='EXPORT')

RESULT = {"pod": len(NEAR.data.polygons), "dims": tuple(round(d, 2) for d in NEAR.dimensions)}
