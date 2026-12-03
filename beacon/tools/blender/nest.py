# Second Spring: nest (ASSETS.md #6). Run inside Blender:
#   g = {"__file__": p}; exec(compile(open(p).read(), p, "exec"), g)
# Builds scene "SS_Nest"; export() writes a GLB. A pod for two in an open meadow: pillows, glasses, candles, and a
# little speaker still playing something slow. 24 of them, merged into one mesh by the game.
# Sizes are BEFORE the game's humanScale (2): the dome is 2.3 m radius here, 4.6 m in the world.
# Keeps the old dome's layout so nothing the game does around it moves: the opening spans the same angles
# (three's SphereGeometry phi 4.4 .. 2pi), pillows at the back, glasses in front, speaker to the side.
# Built to LOOK.md: cream structure, deep-green trim, a warm inside; flat colours, matte, chunky shell.
# Origin at ground centre. Written in game coordinates (Y up), converted to Blender (Z up, game +Z = Blender -Y).
import bpy, bmesh, math
from mathutils import Vector, Matrix

sc = bpy.data.scenes.get("SS_Nest") or bpy.data.scenes.new("SS_Nest")
if bpy.context.window: bpy.context.window.scene = sc   # (no window when run with blender -b)
o = bpy.data.objects.get("nest")
if o: me = o.data; bpy.data.objects.remove(o, do_unlink=True); bpy.data.meshes.remove(me)

SHELL, INSIDE, TRIM, CUSHION, PILLOW, GLASS, CANDLE, SPEAKER, GRILLE = (
    (.80, .74, .56, 1), (.80, .60, .48, 1), (.06, .16, .08, 1), (.76, .44, .35, 1), (.90, .88, .82, 1),
    (.66, .76, .80, 1), (.88, .84, .70, 1), (.16, .17, .19, 1), (.32, .32, .34, 1))
PAL = [SHELL, INSIDE, TRIM, CUSHION, PILLOW, GLASS, CANDLE, SPEAKER, GRILLE]

def G(x, y, z): return Vector((x, -z, y))   # game -> Blender

def build(name):
    bm = bmesh.new(); ci = bm.faces.layers.int.new("ci"); smooth = bm.faces.layers.int.new("sm")
    def face(vs, col, sm=0):
        f = bm.faces.new(vs); f[ci] = PAL.index(col); f[smooth] = sm; return f
    # ---- the shell: a dome with a wide doorway, thick enough to show a cream outside and a warm inside ----
    R_OUT, R_IN, SQ = 2.3, 2.1, .82             # SQ flattens the dome a little: a nest, not an igloo
    P0, P1, NP, NT = 0.0, 4.4, 11, 4             # same opening as the old dome
    def pt(r, phi, th): return G(-r * math.cos(phi) * math.sin(th), r * math.cos(th) * SQ, r * math.sin(phi) * math.sin(th))
    phis = [P0 + (P1 - P0) * i / NP for i in range(NP + 1)]; ths = [math.pi / 2 * j / NT for j in range(NT + 1)]
    def surface(r):   # one shared top point, then rings down to the base; winding is fixed by recalc below
        top = bm.verts.new(pt(r, 0, 0))
        return [[top] + [bm.verts.new(pt(r, p, t)) for t in ths[1:]] for p in phis]
    out, inn = surface(R_OUT), surface(R_IN)
    for S, col in ((out, SHELL), (inn, INSIDE)):
        for i in range(NP):
            face([S[i][0], S[i][1], S[i + 1][1]], col, 1)   # the cap round the top point
            for j in range(1, NT): face([S[i][j], S[i][j + 1], S[i + 1][j + 1], S[i + 1][j]], col, 1)
    for i in (0, NP):   # the doorway's two cut edges, trimmed green
        face([out[i][0], inn[i][0], inn[i][1], out[i][1]], TRIM)
        for j in range(1, NT): face([out[i][j], inn[i][j], inn[i][j + 1], out[i][j + 1]], TRIM)
    # ---- base: a low green ring the shell sits on, and a salmon cushion pad inside ----
    def disc(r, y0, y1, n, top_col, side_col, rot=0.0, sm=0):
        lo = [bm.verts.new(G(r * math.cos(rot + k * 2 * math.pi / n), y0, r * math.sin(rot + k * 2 * math.pi / n))) for k in range(n)]
        hi = [bm.verts.new(G(r * math.cos(rot + k * 2 * math.pi / n), y1, r * math.sin(rot + k * 2 * math.pi / n))) for k in range(n)]
        for k in range(n):
            m = (k + 1) % n; face([lo[k], lo[m], hi[m], hi[k]], side_col, sm)
        face(hi, top_col)
    disc(2.4, -.02, .16, 12, TRIM, TRIM)
    disc(1.95, .16, .34, 12, CUSHION, CUSHION, sm=1)
    def box(cx, cy, cz, w, h, d, col, rot=0.0):
        r = bmesh.ops.create_cube(bm, size=1.0)
        M = Matrix.Translation(G(cx, cy, cz)) @ Matrix.Rotation(-rot, 4, 'Z') @ Matrix.Diagonal((w, d, h, 1))
        bmesh.ops.transform(bm, matrix=M, verts=r['verts'])
        for f in {f for v in r['verts'] for f in v.link_faces}: f[ci] = PAL.index(col); f[smooth] = 0
    # pillows at the back (the old ones were at z -.9), plump: wider and taller than before
    for sx in (-1, 1): box(sx * .52, .45, -.95, .78, .22, .5, PILLOW, rot=sx * .12)
    # two glasses on the cushion at the front, three candles, a speaker to the side (old places)
    for sx in (-1, 1): box(sx * .3, .46, .5, .11, .24, .11, GLASS)
    for (cx, cz, h) in ((-1.05, .55, .34), (-1.2, .25, .26), (-.9, .2, .2)): box(cx, .34 + h / 2, cz, .12, h, .12, CANDLE)
    # speaker, turned a little toward the pillows, with its grille on the face toward the door
    box(1.3, .56, .2, .4, .44, .34, SPEAKER, rot=-.35)
    box(1.3 + .175 * math.sin(-.35), .58, .2 + .175 * math.cos(-.35), .28, .28, .02, GRILLE, rot=-.35)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ca = me.color_attributes.new("Col", 'FLOAT_COLOR', 'CORNER'); idx = me.attributes["ci"].data; sm = me.attributes["sm"].data
    for p in me.polygons:
        p.use_smooth = bool(sm[p.index].value)   # the shell and cushion smooth, the built bits flat
        for li in p.loop_indices: ca.data[li].color = PAL[idx[p.index].value]
    for a in ("ci", "sm", "sharp_edge"):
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

NEAR = build("nest"); NEAR.data.materials.append(mat)

def export(ob, path):
    for s in bpy.data.scenes:   # clear selection everywhere: a mesh left selected in another scene's view layer would ride along
        for vl in s.view_layers:
            for o in vl.objects:
                if o is not None: o.select_set(False, view_layer=vl)
    bpy.context.window.scene = ob.users_scene[0]; ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.export_scene.gltf(filepath=path, use_selection=True, export_format='GLB', export_yup=True,
        export_normals=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_materials='EXPORT')

RESULT = {"nest": len(NEAR.data.polygons)}
