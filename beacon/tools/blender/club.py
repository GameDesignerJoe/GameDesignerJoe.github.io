# Second Spring: the club (ASSETS.md #8). Run inside Blender:
#   g = {"__file__": p}; exec(compile(open(p).read(), p, "exec"), g)
# Builds scene "SS_Club"; export() writes a GLB. Nine of them along the paths, each with one band's poster on the front.
# Was a broken wall; Joe: "four walls and a roof, a space for about 15 people, a little raised bandstand in one corner,
# a small bar in the other". So: a small flat-roofed venue. Cream walls with a deep-green parapet coping and door frame,
# a warm inside, a doorway you can see into, a canopy and a salmon sign box over the door, side windows.
# Inside: a raised salmon stage in the back-left corner (speakers, a mic, a drum), a green-topped bar in the back-right
# corner with a shelf of bottles and three stools.
# World size already (the clubs aren't scaled): people are humanScale 2, so the room is ~10 x 9 m inside, ~5.6 m to the ceiling.
# The poster stays the game's own: the front face of the front wall is at z = .25, under the poster (x -1.3, y 2.75, z .37)
# and its glow (y 4.7). The door is to the right of the poster, clear of it.
# Origin at the front wall's foot, centre; front faces +Z in the game (-Y in Blender). Flat-shaded, game-linear colours.
import bpy, bmesh, math
from mathutils import Vector

sc = bpy.data.scenes.get("SS_Club") or bpy.data.scenes.new("SS_Club")
if bpy.context.window: bpy.context.window.scene = sc   # (no window when run with blender -b)
o = bpy.data.objects.get("club")
if o: me = o.data; bpy.data.objects.remove(o, do_unlink=True); bpy.data.meshes.remove(me)

CREAM, INSIDE, GREEN, SALMON, DARK, CONC, FLOOR, STAGE, BOTTLE1, BOTTLE2 = (
    (.80, .74, .56, 1), (.74, .52, .42, 1), (.06, .16, .08, 1), (.76, .44, .35, 1), (.10, .10, .12, 1),
    (.44, .42, .36, 1), (.36, .28, .24, 1), (.62, .34, .28, 1), (.30, .50, .30, 1), (.70, .60, .30, 1))
PAL = [CREAM, INSIDE, GREEN, SALMON, DARK, CONC, FLOOR, STAGE, BOTTLE1, BOTTLE2]

def G(x, y, z): return Vector((x, -z, y))   # game -> Blender

# the shell, in game coords
X0, X1, ZF, ZB, T = -5.6, 5.6, .25, -10.0, .4       # outer faces; walls T thick
YF, YW, YR = .2, 5.8, 6.1                            # floor top, wall top (under the roof slab), roof top
DX0, DX1, DY = 1.3, 3.9, 4.3                         # doorway in the front wall
IN = (X0 + T, X1 - T, ZB + T, ZF - T)                # inside faces

def build(name):
    bm = bmesh.new(); ci = bm.faces.layers.int.new("ci")
    def box(xa, xb, ya, yb, za, zb, col, warm_inside=False):   # an axis box from corners, in game coords
        P = [bm.verts.new(G(x, y, z)) for x in (xa, xb) for y in (ya, yb) for z in (za, zb)]
        quads = {(-1, 0, 0): (0, 1, 3, 2), (1, 0, 0): (4, 6, 7, 5), (0, -1, 0): (0, 4, 5, 1), (0, 1, 0): (2, 3, 7, 6), (0, 0, -1): (0, 2, 6, 4), (0, 0, 1): (1, 5, 7, 3)}
        for n, q in quads.items():
            f = bm.faces.new([P[i] for i in q]); c = col
            if warm_inside:   # a face of a wall that looks into the room is painted warm
                cx, cz = (xa + xb) / 2 + n[0] * (xb - xa) / 2, (za + zb) / 2 + n[2] * (zb - za) / 2
                into = (n[0] > 0 and cx <= IN[0] + .01) or (n[0] < 0 and cx >= IN[1] - .01) or (n[2] > 0 and cz <= IN[2] + .01) or (n[2] < 0 and cz >= IN[3] - .01)
                if into and IN[0] - .01 <= cx <= IN[1] + .01 and IN[2] - .01 <= cz <= IN[3] + .01: c = INSIDE
            f[ci] = PAL.index(c)
    def cyl(x, z, y0, y1, r, n, col, top=None):
        lo = [bm.verts.new(G(x + r * math.cos(k * 2 * math.pi / n), y0, z + r * math.sin(k * 2 * math.pi / n))) for k in range(n)]
        hi = [bm.verts.new(G(x + r * math.cos(k * 2 * math.pi / n), y1, z + r * math.sin(k * 2 * math.pi / n))) for k in range(n)]
        for k in range(n): m = (k + 1) % n; bm.faces.new([lo[k], lo[m], hi[m], hi[k]])[ci] = PAL.index(col)
        bm.faces.new(hi)[ci] = PAL.index(top or col); bm.faces.new(lo[::-1])[ci] = PAL.index(col)
    # ---- footing and floor: down into the ground so a slope never shows a gap ----
    box(X0 - .1, X1 + .1, -1.5, YF - .02, ZB - .1, ZF + .12, CONC)   # front face kept off the door frame's (z .35)
    box(IN[0], IN[1], YF - .02, YF, IN[2], IN[3], FLOOR)
    # ---- walls ----
    W = dict(warm_inside=True)
    box(X0, X1, 0, YW, ZB, ZB + T, CREAM, **W)                       # back
    for (wx0, wx1) in ((X0, X0 + T), (X1 - T, X1)):                  # sides, each with two windows cut through
        zs = [ZB + T, -8.2, -6.6, -4.4, -2.8, ZF - T]
        for k in range(0, len(zs) - 1):
            za, zb = zs[k], zs[k + 1]
            if k in (1, 3): box(wx0, wx1, 0, 2.4, za, zb, CREAM, **W); box(wx0, wx1, 4.2, YW, za, zb, CREAM, **W)   # sill wall + lintel
            else: box(wx0, wx1, 0, YW, za, zb, CREAM, **W)
        for (za, zb) in ((-8.2, -6.6), (-4.4, -2.8)):
            box(wx0 + .14, wx1 - .14, 2.4, 4.2, za, zb, DARK)            # glass, set in
            ox = wx0 - .08 if wx0 < 0 else wx1                          # green frame on the outside
            box(ox, ox + .08, 2.3, 2.42, za - .1, zb + .1, GREEN); box(ox, ox + .08, 4.18, 4.3, za - .1, zb + .1, GREEN)
            box(ox, ox + .08, 2.3, 4.3, za - .1, za, GREEN); box(ox, ox + .08, 2.3, 4.3, zb, zb + .1, GREEN)
    # front: left of the door, right of the door, over the door
    box(X0 + T, DX0, 0, YW, ZF - T, ZF, CREAM, **W); box(DX1, X1 - T, 0, YW, ZF - T, ZF, CREAM, **W); box(DX0, DX1, DY, YW, ZF - T, ZF, CREAM, **W)
    # green door frame proud of the front, and a step
    box(DX0 - .16, DX0, 0, DY + .16, ZF, ZF + .1, GREEN); box(DX1, DX1 + .16, 0, DY + .16, ZF, ZF + .1, GREEN); box(DX0 - .16, DX1 + .16, DY, DY + .16, ZF, ZF + .1, GREEN)
    box(DX0 - .3, DX1 + .3, -.3, YF, ZF + .1, ZF + 1.0, CONC)   # the step starts in front of the frame, not flush with its back
    # a green plinth band round the outside
    box(X0 - .06, X1 + .06, 0, .5, ZF, ZF + .06, GREEN); box(X0 - .06, X1 + .06, 0, .5, ZB - .06, ZB, GREEN)
    box(X0 - .06, X0, 0, .5, ZB, ZF, GREEN); box(X1, X1 + .06, 0, .5, ZB, ZF, GREEN)
    # ---- roof: a slab, then a cream parapet with green coping ----
    box(X0, X1, YW, YR, ZB, ZF, GREEN)
    for (a, b, c, d) in ((X0, X1, ZF - .3, ZF), (X0, X1, ZB, ZB + .3), (X0, X0 + .3, ZB, ZF), (X1 - .3, X1, ZB, ZF)):
        box(a, b, YR, YR + .5, c, d, CREAM); box(a - .05, b + .05, YR + .5, YR + .66, c - .05, d + .05, GREEN)
    box(-2.5, -1.0, YR, YR + .9, -7.0, -5.6, CONC); box(-2.6, -.9, YR + .9, YR + 1.0, -7.1, -5.5, GREEN)   # a vent box on the roof
    # ---- canopy and sign over the door ----
    box(DX0 - .5, DX1 + .5, DY + .5, DY + .7, ZF, ZF + 1.4, GREEN)
    box(DX0 - .1, DX0 + .02, DY + .5, DY + .58, ZF + 1.2, ZF + 1.32, GREEN)   # a thin front lip
    box(DX0 - .2, DX1 + .2, DY + .7, DY + 1.45, ZF + .02, ZF + .3, SALMON)    # sign box
    box(DX0 + .1, DX1 - .1, DY + .85, DY + 1.3, ZF + .3, ZF + .34, CREAM)     # its face
    # ---- inside: the bandstand, back-left corner ----
    sx0, sx1, sz0, sz1, sy = IN[0], -1.4, IN[2], -6.2, 1.0
    box(sx0, sx1, YF, sy, sz0, sz1, GREEN)                         # skirt
    box(sx0, sx1 + .06, sy, sy + .1, sz0, sz1 + .06, STAGE)        # deck
    box(sx1 - 1.4, sx1 - .2, YF, YF + .5, sz1, sz1 + .7, GREEN)    # step
    for x in (sx0 + .55, sx1 - .55): box(x - .45, x + .45, sy + .1, sy + 2.0, sz0 + .1, sz0 + .8, DARK); box(x - .3, x + .3, sy + .9, sy + 1.5, sz0 + .8, sz0 + .84, CONC)   # speakers
    box(-3.4, -3.3, sy + .1, sy + 2.7, -7.2, -7.1, GREEN); box(-3.48, -3.22, sy + 2.6, sy + 2.82, -7.24, -7.06, DARK)   # mic stand
    cyl(-2.4, -8.4, sy + .1, sy + .9, .55, 10, SALMON, top=CREAM); cyl(-3.8, -8.6, sy + .1, sy + .6, .4, 8, SALMON, top=CREAM)   # drums
    # ---- inside: the bar, back-right corner ----
    bx0, bx1, bz0, bz1, by = 2.4, IN[1], IN[2], -4.8, 2.2
    box(bx0, bx0 + .9, YF, by, bz0, bz1, CREAM)                    # counter front, along the room
    box(bx0, bx1, YF, by, bz1 - .9, bz1, CREAM)                    # and its return to the wall
    box(bx0 - .15, bx0 + 1.05, by, by + .14, bz0, bz1 + .15, GREEN); box(bx0 - .15, bx1, by, by + .14, bz1 - 1.05, bz1 + .15, GREEN)   # bar top
    box(bx1 - .5, bx1, 3.0, 3.12, bz0 + .3, bz1 - 1.4, GREEN)      # shelf on the wall behind
    for k in range(7):
        z = bz0 + .5 + k * .58; h = .5 + .15 * (k % 3); box(bx1 - .38, bx1 - .2, 3.12, 3.12 + h, z, z + .18, (BOTTLE1, BOTTLE2, SALMON)[k % 3])
    for z in (-8.2, -6.9, -5.6):
        cyl(1.6, z, YF, 1.5, .1, 6, GREEN); cyl(1.6, z, 1.5, 1.66, .36, 8, SALMON)   # stools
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

NEAR = build("club"); NEAR.data.materials.append(mat)

# stand-in for the game's poster (2.3 x 3.2 at x -1.3, y 2.75, z .37), for previews only (never exported)
def preview_extras():
    nm = "pv_poster"; o = bpy.data.objects.get(nm)
    if not o:
        m = bpy.data.meshes.new(nm); b = bmesh.new()
        vs = [b.verts.new(G(x, y, .37)) for (x, y) in ((-2.45, 1.15), (-.15, 1.15), (-.15, 4.35), (-2.45, 4.35))]; b.faces.new(vs)
        b.to_mesh(m); b.free(); o = bpy.data.objects.new(nm, m); sc.collection.objects.link(o)
        mt = bpy.data.materials.new(nm); mt.use_nodes = True
        bb = next(n for n in mt.node_tree.nodes if n.type == "BSDF_PRINCIPLED"); bb.inputs["Base Color"].default_value = (.85, .3, .55, 1); m.materials.append(mt)
    return o

def export(ob, path):
    for s in bpy.data.scenes:   # clear selection everywhere: a mesh left selected in another scene's view layer would ride along
        for vl in s.view_layers:
            for o in vl.objects:
                if o is not None: o.select_set(False, view_layer=vl)
    bpy.context.window.scene = ob.users_scene[0]; ob.select_set(True); bpy.context.view_layer.objects.active = ob
    bpy.ops.export_scene.gltf(filepath=path, use_selection=True, export_format='GLB', export_yup=True,
        export_normals=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_materials='EXPORT')

RESULT = {"club": len(NEAR.data.polygons), "dims": tuple(round(d, 2) for d in NEAR.dimensions)}
