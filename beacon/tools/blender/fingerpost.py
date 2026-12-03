# Second Spring: fingerpost and "You are here" board (ASSETS.md #11). Run inside Blender:
#   g = {"__file__": p}; exec(compile(open(p).read(), p, "exec"), g)
# Builds scene "SS_Fingerpost" with three models; export() writes each as its own GLB:
#   finger_post  the post: cream, green bands, a green cap and ball finial, a concrete footing
#   finger_arm   one arm: a cream board with a deep-green edge and a pointed tip. The game sets one per destination, turned to
#                point at it, and lays the lettering (still drawn in code) on both faces
#   board        the "You are here" board: two cream posts, a deep-green back with a cream frame round the map, a little green
#                gable roof. The map itself is still the game's own canvas, laid on the front
# LOOK.md signage: cream structure, deep-green trim. Flat-shaded, game-linear colours. World size (signs aren't scaled).
# Origins at ground centre (the arm's at its middle). Fronts face +Z in the game (-Y in Blender); the arm points along +X.
# Places the game relies on: arms reach from x .1 to 2.0 off the post at y 2.95 / 2.45 / 1.95, so the post is .2 wide and
# clear of them; the board's map plane is 3.6 square at y 2.6, z .08, so the back's front face is at z .06.
import bpy, bmesh, math
from mathutils import Vector

sc = bpy.data.scenes.get("SS_Fingerpost") or bpy.data.scenes.new("SS_Fingerpost")
if bpy.context.window: bpy.context.window.scene = sc   # (no window when run with blender -b)
for nm in ("finger_post", "finger_arm", "board"):
    o = bpy.data.objects.get(nm)
    if o: me = o.data; bpy.data.objects.remove(o, do_unlink=True); bpy.data.meshes.remove(me)

CREAM, GREEN, CONC, FACE = (.80, .74, .56, 1), (.06, .16, .08, 1), (.44, .42, .36, 1), (.82, .79, .68, 1)
PAL = [CREAM, GREEN, CONC, FACE]

def G(x, y, z): return Vector((x, -z, y))   # game -> Blender

class Mesh:
    def __init__(s): s.bm = bmesh.new(); s.ci = s.bm.faces.layers.int.new("ci")
    def face(s, vs, col): f = s.bm.faces.new(vs); f[s.ci] = PAL.index(col); return f
    def box(s, xa, xb, ya, yb, za, zb, col):
        P = [s.bm.verts.new(G(x, y, z)) for x in (xa, xb) for y in (ya, yb) for z in (za, zb)]
        for q in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)): s.face([P[i] for i in q], col)
    def prism(s, pts, za, zb, col, side=None):   # an extruded outline (x, y), front face at zb
        A = [s.bm.verts.new(G(x, y, za)) for (x, y) in pts]; B = [s.bm.verts.new(G(x, y, zb)) for (x, y) in pts]
        for i in range(len(pts)): j = (i + 1) % len(pts); s.face([A[i], A[j], B[j], B[i]], side or col)
        s.face(B, col); s.face(A[::-1], col)
    def ball(s, cx, cy, cz, r, col):
        res = bmesh.ops.create_icosphere(s.bm, subdivisions=1, radius=r)
        bmesh.ops.translate(s.bm, vec=G(cx, cy, cz), verts=res['verts'])
        for f in {f for v in res['verts'] for f in v.link_faces}: f[s.ci] = PAL.index(col)
    def finish(s, name):
        bm = s.bm; bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bmesh.ops.triangulate(bm, faces=bm.faces[:])
        me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
        ca = me.color_attributes.new("Col", 'FLOAT_COLOR', 'CORNER'); idx = me.attributes["ci"].data
        for p in me.polygons:
            p.use_smooth = False
            for li in p.loop_indices: ca.data[li].color = PAL[idx[p.index].value]
        me.attributes.remove(me.attributes["ci"]); me.color_attributes.active_color = ca
        ob = bpy.data.objects.new(name, me); sc.collection.objects.link(ob); ob.data.materials.append(mat); return ob

mat = bpy.data.materials.get("SS_Matte_VCol") or bpy.data.materials.new("SS_Matte_VCol")
mat.use_nodes = True; nt = mat.node_tree
bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
bsdf.inputs["Metallic"].default_value = 0.0; bsdf.inputs["Roughness"].default_value = 0.9
vc = next((n for n in nt.nodes if n.type == "VERTEX_COLOR"), None) or nt.nodes.new("ShaderNodeVertexColor")
vc.layer_name = "Col"; nt.links.new(vc.outputs["Color"], bsdf.inputs["Base Color"])

# ---- the post ----
m = Mesh()
m.box(-.1, .1, -.5, 3.25, -.1, .1, CREAM)
m.box(-.12, .12, .3, .55, -.12, .12, GREEN)                 # a green band low down
m.box(-.12, .12, 3.15, 3.3, -.12, .12, GREEN)               # and the cap
m.box(-.07, .07, 3.3, 3.42, -.07, .07, GREEN); m.ball(0, 3.55, 0, .14, GREEN)
m.box(-.3, .3, -.6, .08, -.3, .3, CONC)                     # footing
POST = m.finish("finger_post")

# ---- one arm: centred on its middle, pointing +X; the lettering plane (1.9 x .4) lies on each face at z +-.05 ----
m = Mesh()
out = [(-.98, -.25), (.95, -.25), (1.18, 0), (.95, .25), (-.98, .25)]
inn = [(-.95, -.21), (.95, -.21), (.95, .21), (-.95, .21)]
m.prism(out, -.035, .035, GREEN)                            # deep-green board, pointed
m.prism(inn, -.045, .045, FACE)                             # a cream face, just proud, under the lettering
m.box(-1.05, -.98, -.29, .29, -.05, .05, GREEN)             # a green cleat where it meets the post
ARM = m.finish("finger_arm")

# ---- the board ----
m = Mesh()
for sx in (-1, 1):
    m.box(sx * 2.22 - .11, sx * 2.22 + .11, -.5, 4.95, -.11, .11, CREAM)
    m.box(sx * 2.22 - .3, sx * 2.22 + .3, -.6, .08, -.3, .3, CONC)
    m.box(sx * 2.22 - .13, sx * 2.22 + .13, .3, .55, -.13, .13, GREEN)
m.box(-1.95, 1.95, .65, 4.55, -.06, .06, GREEN)            # the back, under the map
for (xa, xb, ya, yb) in ((-2.12, 2.12, .5, .65), (-2.12, 2.12, 4.55, 4.7), (-2.12, -1.95, .5, 4.7), (1.95, 2.12, .5, 4.7)):
    m.box(xa, xb, ya, yb, -.09, .13, CREAM)                 # cream frame round it
m.box(-1.0, 1.0, .5, .62, .13, .4, GREEN)                   # a little ledge under the map
# gable roof over the top, eaves front and back, like the notice post's
W, D, y0, y1 = 2.55, .42, 4.9, 5.35
v = [m.bm.verts.new(G(*p)) for p in [(-W, y0, -D), (W, y0, -D), (W, y1, 0), (-W, y1, 0), (-W, y0, D), (W, y0, D)]]
for q in ((v[0], v[3], v[2], v[1]), (v[4], v[5], v[2], v[3]), (v[0], v[1], v[5], v[4])): m.face(list(q), GREEN)
for t in ((v[0], v[4], v[3]), (v[1], v[2], v[5])): m.face(list(t), GREEN)
m.box(-2.4, 2.4, 4.7, 4.9, -.16, .16, CREAM)                # fascia under the roof
m.ball(0, 5.45, 0, .16, GREEN)
BOARD = m.finish("board")

def export(ob, path):
    for s in bpy.data.scenes:   # clear selection everywhere: a mesh left selected in another scene's view layer would ride along
        for vl in s.view_layers:
            for o in vl.objects:
                if o is not None: o.select_set(False, view_layer=vl)
    bpy.context.window.scene = ob.users_scene[0]; ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.export_scene.gltf(filepath=path, use_selection=True, export_format='GLB', export_yup=True,
        export_normals=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_materials='EXPORT')

RESULT = {o.name: len(o.data.polygons) for o in (POST, ARM, BOARD)}
