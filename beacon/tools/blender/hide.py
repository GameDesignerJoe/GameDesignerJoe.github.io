# Second Spring: observation hide (ASSETS.md #10). Run inside Blender:
#   g = {"__file__": p}; exec(compile(open(p).read(), p, "exec"), g)
# Builds scene "SS_Hide"; export() writes a GLB. Six of them, out at the tips of the woods' leaves, where nobody is meant to look.
# The keepers' blind: a hut on stilts with a slit to watch through, screened with a fringe of reeds, and a lift at the back
# instead of stairs ("nothing that uses it has ever needed stairs"). Inside: a console, a scope, a screen left on.
# Sizes are BEFORE the game's humanScale (2). Keeps the old one's plan so the game's colliders and the notice inside still fit:
# floor top at y 2.98 (the keepers' log stands on it at x -.2, z .2), walls at x +-1.7 and z +-1.5, the slit in the front
# wall between y 3.9 and 4.45, the lift on the back at z -2.55.
# LOOK.md: cream frame (stilts, braces, rails, slit frame), olive walls so it sits back into the wood, a deep-green roof,
# olive-gold reed fringe breaking the outline. Flat-shaded. Origin at ground centre; the slit faces +Z in the game (-Y in Blender).
import bpy, bmesh, math, random
from mathutils import Vector

sc = bpy.data.scenes.get("SS_Hide") or bpy.data.scenes.new("SS_Hide")
if bpy.context.window: bpy.context.window.scene = sc   # (no window when run with blender -b)
o = bpy.data.objects.get("hide")
if o: me = o.data; bpy.data.objects.remove(o, do_unlink=True); bpy.data.meshes.remove(me)

CREAM, WALL, GREEN, REED, REED2, DARK, SALMON, SCREEN, FLOOR = (
    (.80, .74, .56, 1), (.30, .33, .15, 1), (.06, .16, .08, 1), (.56, .52, .22, 1), (.44, .44, .17, 1),
    (.10, .10, .12, 1), (.76, .44, .35, 1), (.45, .85, .62, 1), (.36, .28, .22, 1))
PAL = [CREAM, WALL, GREEN, REED, REED2, DARK, SALMON, SCREEN, FLOOR]

def G(p): return Vector((p.x, -p.z, p.y))   # game -> Blender
V = lambda x, y, z: Vector((x, y, z))
UP = V(0, 1, 0)

def build(name):
    bm = bmesh.new(); ci = bm.faces.layers.int.new("ci"); rnd = random.Random(7)
    def face(vs, col): f = bm.faces.new(vs); f[ci] = PAL.index(col); return f
    def obox(c, ax, ay, az, sx, sy, sz, col):
        ax, ay, az = ax.normalized() * sx / 2, ay.normalized() * sy / 2, az.normalized() * sz / 2
        P = [bm.verts.new(G(c + i * ax + j * ay + k * az)) for i in (-1, 1) for j in (-1, 1) for k in (-1, 1)]
        for q in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)): face([P[i] for i in q], col)
    def box(xa, xb, ya, yb, za, zb, col): obox(V((xa + xb) / 2, (ya + yb) / 2, (za + zb) / 2), V(1, 0, 0), UP, V(0, 0, 1), xb - xa, yb - ya, zb - za, col)
    def beam(a, b, w, col):
        d = b - a; ref = UP if abs(d.normalized().y) < .9 else V(1, 0, 0)
        u = d.cross(ref).normalized(); v = d.cross(u).normalized(); obox((a + b) / 2, d, u, v, d.length, w, w, col)
    def blade(base, length, lean, turn, col):   # one reed: a thin tapered wedge, three faces and a cap
        d = V(math.sin(lean) * math.cos(turn), -math.cos(lean), math.sin(lean) * math.sin(turn)) * length   # hangs down
        side = V(math.cos(turn + 1.57), 0, math.sin(turn + 1.57)) * .09
        a, b, c = bm.verts.new(G(base - side)), bm.verts.new(G(base + side)), bm.verts.new(G(base + V(0, .02, 0) + d.cross(side).normalized() * .05))
        t = bm.verts.new(G(base + d))
        face([a, b, t], col); face([b, c, t], col); face([c, a, t], col); face([a, c, b], col)
    # ---- stilts: four cream legs, X-braced on the sides and back ----
    L = [(-1.5, -1.3), (1.5, -1.3), (-1.5, 1.3), (1.5, 1.3)]
    for (x, z) in L:
        box(x - .13, x + .13, -.4, 2.84, z - .13, z + .13, CREAM)
        box(x - .22, x + .22, -.6, .12, z - .22, z + .22, GREEN)          # feet
    for (a, b) in ((0, 2), (1, 3), (0, 1)):                                 # left side, right side, back
        (xa, za), (xb, zb) = L[a], L[b]
        beam(V(xa, .4, za), V(xb, 2.6, zb), .12, CREAM); beam(V(xb, .4, zb), V(xa, 2.6, za), .12, CREAM)
    # ---- floor and walls ----
    box(-1.8, 1.8, 2.76, 2.98, -1.6, 1.6, CREAM)                           # deck, cream edge reads as a band
    box(-1.64, 1.64, 2.98, 3.0, -1.38, 1.38, FLOOR)   # a real 2 cm board on the deck, inside the walls (a 2 mm sheet, or one flush with the walls' outsides, z-fought)
    T = .12
    box(-1.7, 1.7, 2.98, 3.9, 1.5 - T, 1.5, WALL); box(-1.7, 1.7, 4.45, 5.25, 1.5 - T, 1.5, WALL)   # front, under and over the slit
    for x in (-1.7, -.55, .55, 1.7): box(x - .07, x + .07, 3.9, 4.45, 1.5 - T, 1.52, CREAM)         # slit posts
    box(-1.73, 1.73, 3.84, 3.92, 1.44, 1.62, CREAM); box(-1.73, 1.73, 4.43, 4.51, 1.44, 1.62, CREAM)  # slit sill and head, cream (ends kept off the side walls' faces)
    for sx in (-1, 1):
        box(sx * 1.7 - T / 2, sx * 1.7 + T / 2, 2.98, 5.25, -1.5, 1.5, WALL)
    box(-1.7, -.6, 2.98, 5.25, -1.5, -1.5 + T, WALL); box(.6, 1.7, 2.98, 5.25, -1.5, -1.5 + T, WALL); box(-.6, .6, 4.6, 5.25, -1.5, -1.5 + T, WALL)   # back, with the lift door
    for x in (-.66, .66): box(x - .07, x + .07, 2.98, 4.6, -1.56, -1.44, CREAM)                     # door frame
    box(-.73, .73, 4.56, 4.66, -1.56, -1.44, CREAM)
    # corner posts, cream, so the box reads as framed
    for (x, z) in ((-1.7, 1.5), (1.7, 1.5), (-1.7, -1.5), (1.7, -1.5)): box(x - .1, x + .1, 2.98, 5.3, z - .1, z + .1, CREAM)
    # ---- roof: a deep-green slab falling to the back, deep eave over the slit ----
    yF, yB, zF, zB = 5.62, 5.22, 2.15, -1.95
    s = V(0, yF - yB, zF - zB); rn = s.cross(V(1, 0, 0)); rn = rn if rn.y > 0 else -rn
    obox(V(0, (yF + yB) / 2, (zF + zB) / 2), V(1, 0, 0), rn, s, 4.2, .16, s.length, GREEN)
    # ---- the reed fringe: hangs off every eave, longest over the slit, and a few tufts up on the roof ----
    def along(p0, p1, n, ln, turn):
        for i in range(n):
            t = (i + rnd.random() * .6) / n; p = p0.lerp(p1, t)
            blade(p, ln * (.7 + rnd.random() * .6), .15 + rnd.random() * .35, turn + (rnd.random() - .5) * .8, REED if rnd.random() < .6 else REED2)
    along(V(-2.1, yF - .06, zF), V(2.1, yF - .06, zF), 16, 1.0, math.pi / 2)        # front: over the slit
    along(V(-2.1, yB - .06, zB), V(2.1, yB - .06, zB), 12, .7, -math.pi / 2)
    for sx in (-1, 1): along(V(sx * 2.1, yB - .02, zB), V(sx * 2.1, yF - .02, zF), 10, .75, 0 if sx > 0 else math.pi)
    for i in range(9):   # tufts on the roof, standing up
        p = V(-1.6 + rnd.random() * 3.2, 0, -1.4 + rnd.random() * 3.2); p.y = yB + (yF - yB) * (p.z - zB) / (zF - zB) + .08
        for k in range(3): blade(p, -(.5 + rnd.random() * .5), .3 + rnd.random() * .4, rnd.random() * 6.28, REED)
    # ---- inside: a console, a scope on the sill, a screen left on ----
    box(-1.5, -.3, 2.98, 3.5, .65, 1.15, DARK); box(-1.15, -.65, 3.5, 3.53, .72, 1.08, SCREEN)
    beam(V(.9, 3.95, .9), V(.9, 4.25, 1.4), .2, DARK); beam(V(.9, 2.98, .7), V(.9, 3.9, .85), .08, CREAM)
    box(.4, 1.4, 2.98, 3.4, -1.2, -.8, SALMON)   # a bench
    # ---- the lift at the back: two cream rails, a salmon car parked at the bottom, a call button ----
    for x in (-1.0, 1.0):
        box(x - .09, x + .09, -.4, 5.0, -2.64, -2.46, CREAM)
        beam(V(x, 4.9, -2.55), V(x, 4.9, -1.5), .1, CREAM)                  # ties back to the hut
    box(-.95, .95, -.1, .12, -3.35, -1.75, SALMON)                          # the car's floor
    for x in (-.9, .9): box(x - .04, x + .04, .12, 1.2, -3.3, -1.8, GREEN)  # its side rails
    box(-.9, .9, 1.16, 1.24, -3.32, -3.24, GREEN)
    box(1.12, 1.28, 1.0, 1.3, -2.62, -2.48, GREEN); box(1.15, 1.25, 1.1, 1.2, -2.48, -2.44, SALMON)   # call button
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

NEAR = build("hide"); NEAR.data.materials.append(mat)

def export(ob, path):
    for s in bpy.data.scenes:   # clear selection everywhere: a mesh left selected in another scene's view layer would ride along
        for vl in s.view_layers:
            for o in vl.objects:
                if o is not None: o.select_set(False, view_layer=vl)
    bpy.context.window.scene = ob.users_scene[0]; ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.export_scene.gltf(filepath=path, use_selection=True, export_format='GLB', export_yup=True,
        export_normals=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_materials='EXPORT')

RESULT = {"hide": len(NEAR.data.polygons), "dims": tuple(round(d, 2) for d in NEAR.dimensions)}
