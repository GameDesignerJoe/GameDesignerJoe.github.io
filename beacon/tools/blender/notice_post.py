# Second Spring: notice post (ASSETS.md #5). Run inside Blender:
#   g = {"__file__": p}; exec(compile(open(p).read(), p, "exec"), g)
# Builds scene "SS_NoticePost"; export() writes a GLB. One version: 34 of them, never a forest.
# The thing players steer to, so it must read from 50 m: LOOK.md's signage colours (cream structure, deep green
# trim), a deep-green board inside a cream frame so the cream paper pops, a gable roof, a lamp housing on top.
# The paper and the lamp's glow stay in the game's code (they're shown/hidden as notes are taken); this model
# must leave them where they were: board front face at game z = .13 under the paper, glow above the roof at y 2.7.
# Built thing, so flat-shaded. Origin at ground centre, front facing -Y in Blender (= +Z in the game).
# Game-linear colours (aCol space).
import bpy, bmesh, math
from mathutils import Vector, Matrix

sc = bpy.data.scenes.get("SS_NoticePost") or bpy.data.scenes.new("SS_NoticePost")
if bpy.context.window: bpy.context.window.scene = sc   # (no window when run with blender -b)
o = bpy.data.objects.get("notice_post")
if o: me = o.data; bpy.data.objects.remove(o, do_unlink=True); bpy.data.meshes.remove(me)

CREAM, GREEN, FELT, LAMP = (.80, .74, .56, 1), (.06, .16, .08, 1), (.09, .21, .11, 1), (.70, .66, .52, 1)
PAL = [CREAM, GREEN, FELT, LAMP]

def G(x, y, z):  # game coordinates (Y up, front +Z) -> Blender (Z up, front -Y)
    return (x, -z, y)

def build(name):
    bm = bmesh.new(); ci = bm.faces.layers.int.new("ci")
    def box(cx, cy, cz, w, h, d, col, bottom=True):   # centre and size in game coordinates
        before = set(bm.faces)
        r = bmesh.ops.create_cube(bm, size=1.0)
        bmesh.ops.transform(bm, matrix=Matrix.Diagonal((w, d, h, 1)), verts=r['verts'])
        bmesh.ops.translate(bm, vec=Vector(G(cx, cy, cz)), verts=r['verts'])
        new = [f for f in bm.faces if f not in before]
        if not bottom: bmesh.ops.delete(bm, geom=[f for f in new if f.normal.z < -.9], context='FACES'); new = [f for f in bm.faces if f not in before]
        for f in new: f[ci] = PAL.index(col)
    # two square posts (chunkier than the old 14 cm stake), standing slightly behind the board
    # posts stand just outside the frame, so the cream border shows all the way round
    for sx in (-.72, .72): box(sx, 1.1, .06, .16, 2.2, .16, GREEN, bottom=False)
    # cream frame, then the deep-green board proud of it: board front face at z = .13, right under the paper (z .13-.15)
    box(0, 1.75, .07, 1.28, 1.0, .08, CREAM)
    box(0, 1.75, .115, 1.0, .76, .03, FELT)
    # a green rail under the board, tying the posts together
    box(0, 1.2, .06, 1.44, .08, .1, GREEN)
    # gable roof: a ridge over the board, eaves out front and back
    W, D, y0, y1 = .92, .32, 2.24, 2.46
    v = [bm.verts.new(G(*p)) for p in [(-W, y0, .06 - D), (W, y0, .06 - D), (W, y1, .06), (-W, y1, .06), (-W, y0, .06 + D), (W, y0, .06 + D)]]
    for quad in ((v[0], v[3], v[2], v[1]), (v[4], v[5], v[2], v[3])):   # back slope, front slope
        bm.faces.new(quad)[ci] = 1
    for tri in ((v[0], v[4], v[3]), (v[1], v[2], v[5])):                  # gable ends
        bm.faces.new(tri)[ci] = 1
    bm.faces.new((v[0], v[1], v[5], v[4]))[ci] = 1                          # underside
    box(0, 2.2, .06, 1.6, .06, .2, CREAM)                                   # cream fascia under the roof
    # lamp housing on the ridge: the glow (y 2.7) sits just in front of it
    box(0, 2.56, .1, .2, .2, .2, LAMP)
    box(0, 2.69, .1, .28, .05, .28, GREEN)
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

NEAR = build("notice_post"); NEAR.data.materials.append(mat)

# stand-ins for the paper and the glow, for previews only (never exported)
def preview_extras():
    out = []
    for nm, loc, size, col in (("pv_paper", G(.08, 1.74, .14), (.5, .02, .62), (.86, .84, .76, 1)), ("pv_glow", G(0, 2.7, .2), (.16, .16, .16), (.5, 1, .7, 1))):
        o = bpy.data.objects.get(nm)
        if not o:
            m = bpy.data.meshes.new(nm); bmm = bmesh.new(); bmesh.ops.create_cube(bmm, size=1.0); bmm.to_mesh(m); bmm.free()
            o = bpy.data.objects.new(nm, m); sc.collection.objects.link(o)
            mt = bpy.data.materials.new(nm); mt.use_nodes = True
            b = next(n for n in mt.node_tree.nodes if n.type == "BSDF_PRINCIPLED"); b.inputs["Base Color"].default_value = col
            if nm == "pv_glow": b.inputs["Emission Color"].default_value = col; b.inputs["Emission Strength"].default_value = 6
            m.materials.append(mt)
        # bake size and place into the mesh (object stays at the origin), so a preview placement that turns the post
        # turns the paper and glow with it
        m = o.data; bmm = bmesh.new(); bmesh.ops.create_cube(bmm, size=1.0)
        tilt = Matrix.Rotation(math.radians(4) if nm == "pv_paper" else 0, 4, 'Y')
        bmesh.ops.transform(bmm, matrix=Matrix.Translation(Vector(loc)) @ tilt @ Matrix.Diagonal((*size, 1)), verts=bmm.verts)
        bmm.to_mesh(m); bmm.free(); o.location = (0, 0, 0); o.scale = (1, 1, 1); out.append(o)
    return out

def export(ob, path):
    for s in bpy.data.scenes:   # clear selection everywhere: a mesh left selected in another scene's view layer would ride along
        for vl in s.view_layers:
            for o in vl.objects:
                if o is not None: o.select_set(False, view_layer=vl)
    bpy.context.window.scene = ob.users_scene[0]; ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.export_scene.gltf(filepath=path, use_selection=True, export_format='GLB', export_yup=True,
        export_normals=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_materials='EXPORT')

RESULT = {"notice_post": len(NEAR.data.polygons)}
