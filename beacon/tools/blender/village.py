# Second Spring: the Glen Village kit (ASSETS.md #20). Run inside Blender:
#   g = {"__file__": p}; exec(compile(open(p).read(), p, "exec"), g)
# or windowless, every part to assets/: blender -b --factory-startup --python bg_export_kit.py -- village.py <assets dir>
# Builds scene "SS_Village" with one object per part; PARTS lists them. A kit, not a model: the game places the parts
# where the old in-code village put its boxes (same positions, same colliders) and keeps the street, the sign and the
# lights in code.
#   village_shop     a knee-high shop, 3 wide x 1.25 high x 1.7 deep before the town's humanScale (2); the game stretches
#                    it to each shop's width and height. Its walls are painted KEY (magenta): the game swaps in that
#                    shop's own colour.
#   village_pizza    the same shop for pizza: cream walls, a salmon awning, a pizza on the roof
#   village_pad      a drone pad on a pole, a drone parked on it
#   village_car      a pizza car, knee-high, a pizza box on the roof
#   village_house    one of the four person-sized houses, suddenly enormous beside the shops (6 x 5, front at +Z)
#   village_counter  the one counter at person height: collect your own takeout, for exercise
#   food_truck       a food truck round the Hall's forecourt, at the Hall's (world) size, serving side at +Z, body KEY
# Built to LOOK.md: flat colours, cream and deep green, salmon accents, warm lit windows. Flat-shaded.
# No two parts share a face plane facing the same way (see tools/zfight.py). Every part's origin is at its ground centre.
import bpy, bmesh, math
from mathutils import Vector, Matrix
def V(*a): return Vector(a[0] if len(a) == 1 else a)

sc = bpy.data.scenes.get("SS_Village") or bpy.data.scenes.new("SS_Village")
if bpy.context.window: bpy.context.window.scene = sc   # (no window when run with blender -b)

CREAM, GREEN, SALMON, DARK, CREAM2, YEL, LIT, KEY, CONC = (
    (.80, .74, .56, 1), (.06, .16, .08, 1), (.76, .44, .35, 1), (.10, .10, .12, 1), (.86, .82, .70, 1),
    (.86, .70, .30, 1), (1.0, .76, .34, 1), (1.0, 0.0, 1.0, 1), (.44, .42, .36, 1))
PAL = [CREAM, GREEN, SALMON, DARK, CREAM2, YEL, LIT, KEY, CONC]

def G(v): return V((v.x, -v.z, v.y))   # game -> Blender
def Mt(x, y, z): return Matrix.Translation((x, y, z))

class Part:
    def __init__(s): s.bm = bmesh.new(); s.ci = s.bm.faces.layers.int.new("ci")
    def face(s, vs, col):
        f = s.bm.faces.new(vs); f[s.ci] = PAL.index(col); return f
    def quads(s, Q, col):
        for q in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)): s.face([Q[i] for i in q], col)
    def box(s, xa, xb, ya, yb, za, zb, col, M=None):
        M = M or Matrix.Identity(4)
        s.quads([s.bm.verts.new(G(M @ V((x, y, z)))) for x in (xa, xb) for y in (ya, yb) for z in (za, zb)], col)
    def slab(s, p_back, p_front, half_x, th, col):   # a flat slab from a back edge to a front edge (both at x = 0), half_x wide each way
        a, b = V(p_back), V(p_front)
        s.quads([s.bm.verts.new(G(V((x, p.y + t, p.z)))) for x in (-half_x, half_x) for t in (0, th) for p in (a, b)], col)
    def cyl(s, c, axis, r, h0, h1, n, col):   # a prism along x, y or z through c
        def P(k, h):
            a = k * 2 * math.pi / n; u, w = r * math.cos(a), r * math.sin(a)
            return G(V((h, c[1] + u, c[2] + w)) if axis == 'x' else V((c[0] + u, h, c[2] + w)) if axis == 'y' else V((c[0] + u, c[1] + w, h)))
        A = [s.bm.verts.new(P(k, h0)) for k in range(n)]; B = [s.bm.verts.new(P(k, h1)) for k in range(n)]
        for k in range(n): m = (k + 1) % n; s.face([A[k], A[m], B[m], B[k]], col)
        s.face(A[::-1], col); s.face(B, col)
    def gable(s, hw, hl, top, ridge, wall, roof, ov=.35, th=.22):   # walls x +-hw, z +-hl, ridge along z
        s.box(-hw, hw, 0, top, -hl, hl, wall)
        P = lambda u, y, v: s.bm.verts.new(G(V((u, y, v))))
        T = [P(-hw, top, -hl), P(hw, top, -hl), P(0, ridge, -hl), P(-hw, top, hl), P(hw, top, hl), P(0, ridge, hl)]
        s.face([T[0], T[2], T[1]], wall); s.face([T[3], T[4], T[5]], wall); s.face([T[0], T[3], T[5], T[2]], wall); s.face([T[1], T[2], T[5], T[4]], wall)
        sl = (ridge - top) / hw; lift = .02
        for sg in (-1, 1):
            E = top - ov * sl + lift; R = ridge + lift
            s.quads([P(sg * (hw + ov) if a else 0, (E if a else R) + (th if b else 0), c) for a in (0, 1) for b in (0, 1) for c in (-hl - ov, hl + ov)], roof)
    def finish(s, name):
        bm = s.bm
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); bmesh.ops.triangulate(bm, faces=bm.faces[:])
        o = bpy.data.objects.get(name)
        if o: me = o.data; bpy.data.objects.remove(o, do_unlink=True); bpy.data.meshes.remove(me)
        me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
        ca = me.color_attributes.new("Col", 'FLOAT_COLOR', 'CORNER'); idx = me.attributes["ci"].data
        for p in me.polygons:
            p.use_smooth = False
            for li in p.loop_indices: ca.data[li].color = PAL[idx[p.index].value]
        for a in ("ci", "sharp_edge", "sharp_face"):
            if a in me.attributes: me.attributes.remove(me.attributes[a])
        me.color_attributes.active_color = ca
        ob = bpy.data.objects.new(name, me); sc.collection.objects.link(ob); ob.data.materials.append(mat)
        return ob

mat = bpy.data.materials.get("SS_Matte_VCol") or bpy.data.materials.new("SS_Matte_VCol")
mat.use_nodes = True; nt = mat.node_tree
bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
bsdf.inputs["Metallic"].default_value = 0.0; bsdf.inputs["Roughness"].default_value = 0.9
vc = next((n for n in nt.nodes if n.type == "VERTEX_COLOR"), None) or nt.nodes.new("ShaderNodeVertexColor")
vc.layer_name = "Col"; nt.links.new(vc.outputs["Color"], bsdf.inputs["Base Color"])

def shop(name, body, awning, pizza):
    p = Part(); H, D = 1.25, .85
    p.box(-1.5, 1.5, 0, H, -D, D, body)
    p.box(-1.56, 1.56, H, H + .1, -D - .05, D + .05, CREAM if body != CREAM else CREAM2)          # coping
    p.slab((0, H - .14, D), (0, H - .42, D + .5), 1.62, .07, awning)                             # awning
    p.box(-.94, -.56, 0, .58, D, D + .03, GREEN)                                                 # a door you could post a letter through
    p.box(.0, 1.2, .38, .76, D, D + .02, LIT)                                                    # window, lit
    p.box(-.06, 1.26, .32, .38, D, D + .07, CREAM2)                                              # its sill
    if pizza:
        p.box(-.05, .05, H + .1, H + .5, -.05, .05, DARK)
        p.cyl((0, H + .74, 0), 'z', .34, -.04, .04, 12, YEL); p.cyl((0, H + .74, 0), 'z', .26, .04, .07, 12, SALMON)   # a pizza, topped
    return p.finish(name)

def pad(name):
    p = Part()
    p.box(-.06, .06, 0, 2.38, -.06, .06, GREEN)                                                  # pole
    p.cyl((0, 0, 0), 'y', .58, 2.38, 2.46, 12, CREAM2)                                           # pad
    p.box(-.18, .18, 2.46, 2.58, -.18, .18, CREAM)                                               # the drone's body
    p.box(-.06, .06, 2.58, 2.62, -.06, .06, SALMON)                                              # its light
    p.box(-.37, .37, 2.5, 2.54, -.03, .03, DARK, M=Matrix.Rotation(math.pi / 4, 4, 'Y'))           # arms, crossed
    p.box(-.37, .37, 2.505, 2.545, -.03, .03, DARK, M=Matrix.Rotation(-math.pi / 4, 4, 'Y'))
    for (ox, oz) in ((-.26, -.26), (.26, -.26), (-.26, .26), (.26, .26)):
        p.cyl((ox, 0, oz), 'y', .13, 2.56, 2.59, 8, DARK)                                        # rotors
    return p.finish(name)

def car(name):
    p = Part()
    p.box(-.45, .45, .1, .37, -.23, .23, SALMON)                                                 # body
    p.box(-.29, .13, .37, .56, -.2, .2, DARK)                                                    # cab glass
    p.box(-.31, .15, .56, .6, -.21, .21, SALMON)                                                 # cab roof
    p.box(-.23, .07, .6, .7, -.15, .15, CREAM2)                                                  # the pizza box
    p.box(-.47, -.45, .2, .3, -.15, .15, CREAM)                                                  # bumper, back
    for (ox, oz) in ((-.3, -.24), (.3, -.24), (-.3, .24), (.3, .24)): p.cyl((ox, .1, 0), 'z', .1, oz - .04, oz + .04, 8, DARK)
    return p.finish(name)

def house(name):
    p = Part()
    p.gable(3, 2.5, 3.4, 5.0, CREAM, GREEN)
    p.box(-1.7, -.7, 0, 2.1, 2.5, 2.56, GREEN)                                                   # door
    p.box(-1.8, -.6, -.1, .02, 2.5, 3.0, CONC)                                                   # doorstep
    p.box(.65, 1.95, 1.45, 2.55, 2.5, 2.54, LIT)                                                 # window
    p.box(.55, 2.05, 1.35, 1.45, 2.5, 2.66, GREEN)                                               # its sill
    p.box(1.05, 1.55, .35, .65, 2.5, 2.55, DARK)                                                 # the hatch the parcels come through
    p.box(-2.2, -1.6, 4.0, 5.4, -1.2, -.6, CREAM2)                                               # chimney
    return p.finish(name)

def counter(name):
    p = Part()
    p.box(-1.2, 1.2, 1.05, 1.15, -.5, .5, CREAM2)                                                # counter top
    p.box(-1.1, 1.1, 0, 1.05, -.45, -.3, CREAM)                                                  # its front panel
    for sx in (-1, 1): p.box(sx * 1.1 - .07, sx * 1.1 + .07, 0, 2.55, .33, .47, GREEN)           # posts
    p.box(-1.4, 1.4, 2.55, 2.67, -.8, .8, SALMON)                                                # canopy
    p.box(-.35, .05, 1.15, 1.55, -.1, .2, CREAM)                                                 # a paper bag, waiting
    p.box(.4, .58, 1.15, 1.2, -.05, .13, YEL)                                                    # the bell
    return p.finish(name)

def truck(name):
    p = Part()
    p.box(-3.7, 2.9, .55, .9, -1.3, 1.3, DARK)                                                   # chassis
    p.box(-3.7, 3.6, .9, 4.1, -1.45, 1.45, KEY)                                                  # body
    p.box(3.6, 5.6, .9, 3.1, -1.35, 1.35, KEY)                                                   # cab
    p.box(4.95, 5.62, 2.2, 3.0, -1.2, 1.2, DARK)                                                 # windscreen
    p.box(-2.7, 1.9, 2.2, 3.75, 1.45, 1.49, DARK)                                                # serving hatch
    p.slab((0, 3.86, 1.5), (0, 4.3, 3.2), 2.6, .12, CREAM2)                                      # shutter, propped up
    p.box(-2.8, 2.0, 2.0, 2.14, 1.45, 2.1, CREAM2)                                               # the shelf to lean on
    p.box(-3.8, 3.7, 4.1, 4.3, -1.55, 1.55, CREAM2)                                              # roof
    for wx in (-2.4, 2.2, 4.6):
        for sz in (-1, 1): p.cyl((wx, .62, 0), 'z', .62, sz * 1.1, sz * 1.5, 10, DARK)
    return p.finish(name)

PARTS = [shop("village_shop", KEY, GREEN, False), shop("village_pizza", CREAM2, SALMON, True), pad("village_pad"),
         car("village_car"), house("village_house"), counter("village_counter"), truck("food_truck")]
NEAR = PARTS[0]
RESULT = {o.name: len(o.data.polygons) for o in PARTS}
