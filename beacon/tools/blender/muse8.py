# Second Spring: MUSE-8, the hero (ASSETS.md "Done": MUSE-8). Run inside Blender:
#   g = {"__file__": p}; exec(compile(open(p).read(), p, "exec"), g)
# or windowless: blender -b --factory-startup --python bg_export.py -- muse8.py muse8.glb
# Builds scene "SS_Muse8", object "MUSE8": a ball of radius 0.5 centred on the origin, facing +Z in game (-Y in Blender),
# the way the old muse8_test.glb did, so the game's loader takes it as it is. One mesh, one material per colour (the
# loader rebuilds each as a game material from its base colour; anything emissive becomes the glow that takes the
# song's colours).
# Built to the turnaround drawing (front, side, back):
#   FRONT  the big lens: a dark bronze bezel standing proud, the glass domed out past it in navy with a paler ring and a
#          black pupil, a highlight up and to the right; blue glow arcs either side of it, a glow bar under it and two
#          short ones lower left and right; an orange triangle above it pointing down, small orange blocks upper left
#          and right; a small vent at the top, a bigger one at the bottom.
#   SIDE   a raised belt round the middle (the "ears" seen from the front) with slots and a four-slat vent, a curved
#          glow strip lower down, a round port with a blue dot and a small square socket.
#   BACK   NOT a lens: a flat taupe hatch, flatter than the ball, in a raised rim, an inner ring line, three spokes
#          from a hub (down, up-left, up-right); a glow arc over it and short ones either side; big four-slat vents
#          above and below; orange stripes upper left and right. Matte and pale where the front is dark and glassy, so
#          nobody reads the back as his face.
# The hull is a real shell (0.478 to 0.5) over a dark core (0.47): the panel seams, vents and glow slots are cut
# through it, so the dark lines are gaps, not paint. Smooth-shaded ball with sharp edges at the cuts.
import bpy, bmesh, math
from mathutils import Vector, Matrix
def V(*a): return Vector(a[0] if len(a) == 1 else a)

sc = bpy.data.scenes.get("SS_Muse8") or bpy.data.scenes.new("SS_Muse8")
if bpy.context.window: bpy.context.window.scene = sc   # (no window when run with blender -b)
for n in [o.name for o in bpy.data.objects if o.name.startswith("m8_") or o.name == "MUSE8"]:
    o = bpy.data.objects[n]; me = o.data; bpy.data.objects.remove(o, do_unlink=True)
    if me and me.users == 0: bpy.data.meshes.remove(me)

R = .5
def lin(h):   # sRGB hex -> linear
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c)
MATS = {   # name: (base colour (linear), emissive, metallic, roughness)
    "CreamHull":  (lin("#f0e2c6"), None, 0, .7),
    "CreamLight": (lin("#f7eedb"), None, 0, .7),
    "CoreDark":   (lin("#1c1a22"), None, 0, .9),
    "DarkTrim":   (lin("#2a2730"), None, 0, .85),
    "Bezel":      (lin("#4a4038"), None, .3, .5),
    "NavyLens":   (lin("#10204f"), None, 0, .15),
    "LensRing":   (lin("#2c5cc0"), None, 0, .2),
    "LensPupil":  (lin("#070a16"), None, 0, .1),
    "LensHilite": (lin("#e6f0ff"), None, 0, .1),
    "GlowBlue":   (lin("#0c1c40"), lin("#2a6adf"), 0, .5),
    "GlowBlue2":  (lin("#0c1c40"), lin("#2a6adf"), 0, .5),   # a second set of lights, so the game can colour the two sets apart
    "OrangeMark": (lin("#e8782a"), None, 0, .8),
    "VentGrille": (lin("#67646f"), None, 0, .8),
    "Hatch":      (lin("#968a79"), None, 0, .85),
    "HatchRim":   (lin("#b3a690"), None, 0, .85),
    "HatchLine":  (lin("#6e6356"), None, 0, .9),
}
def mat(name):
    m = bpy.data.materials.get("m8_" + name)
    if m: return m
    col, em, met, rough = MATS[name]
    m = bpy.data.materials.new("m8_" + name); m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (*col, 1); b.inputs["Metallic"].default_value = met; b.inputs["Roughness"].default_value = rough
    if em:
        b.inputs["Emission Color"].default_value = (*em, 1); b.inputs["Emission Strength"].default_value = 5.0
    return m

def G(v): return V((v.x, -v.z, v.y))   # game -> Blender

# ---------- directions on the ball (game coords: +Z front, +Y up, +X his left = the viewer's right from the front) ----------
def dirAL(az, lat):   # az from the front (+Z) round toward +X, lat up; degrees
    a, l = math.radians(az), math.radians(lat)
    return V((math.cos(l) * math.sin(a), math.sin(l), math.cos(l) * math.cos(a)))
def frame(c):   # tangent frame at direction c: (right, up) as a viewer looking at c from outside sees them
    c = V(c).normalized(); up = V((0, 1, 0)); u = (up - c * up.dot(c)).normalized(); return u.cross(c), u, c
def polar(axis, th, ph):   # th degrees from axis, ph degrees round it from 'up' toward the viewer's right
    e1, e2, a = frame(axis); t, p = math.radians(th), math.radians(ph)
    return (a * math.cos(t) + (e2 * math.cos(p) + e1 * math.sin(p)) * math.sin(t)).normalized()
def rect(c, x0, x1, y0, y1, skew=0.0, taper=None):   # a patch in the tangent plane at c (lengths), mapped onto the ball
    e1, e2, a = frame(c)
    def fn(u, v):
        y = y0 + v * (y1 - y0); w = 1.0 if taper is None else (taper + (1 - taper) * v)
        xm = (x0 + x1) / 2; x = xm + (x0 + u * (x1 - x0) - xm) * w + skew * (y - (y0 + y1) / 2)
        return (a * R + e1 * x + e2 * y).normalized()
    return fn

FRONT, BACK = V((0, 0, 1)), V((0, 0, -1))

class Part:
    def __init__(s, name): s.name = name; s.bm = bmesh.new(); s.mats = []
    def mi(s, m):
        if m not in s.mats: s.mats.append(m)
        return s.mats.index(m)
    def face(s, vs, m):
        f = s.bm.faces.new(vs); f.material_index = s.mi(m); return f
    def patch(s, fn, nu, nv, r0, r1, m, C=V((0, 0, 0)), side=None):
        O = [[s.bm.verts.new(G(C + fn(i / nu, j / nv) * r1)) for j in range(nv + 1)] for i in range(nu + 1)]
        I = [[s.bm.verts.new(G(C + fn(i / nu, j / nv) * r0)) for j in range(nv + 1)] for i in range(nu + 1)]
        side = side or m
        for i in range(nu):
            for j in range(nv):
                s.face([O[i][j], O[i + 1][j], O[i + 1][j + 1], O[i][j + 1]], m)
                s.face([I[i][j + 1], I[i + 1][j + 1], I[i + 1][j], I[i][j]], m)
        for i in range(nu):
            s.face([O[i][0], I[i][0], I[i + 1][0], O[i + 1][0]], side); s.face([O[i + 1][nv], I[i + 1][nv], I[i][nv], O[i][nv]], side)
        for j in range(nv):
            s.face([O[0][j + 1], I[0][j + 1], I[0][j], O[0][j]], side); s.face([O[nu][j], I[nu][j], I[nu][j + 1], O[nu][j + 1]], side)
    def lathe(s, prof, mats, axis=V((0, 0, 1)), n=96, origin=V((0, 0, 0))):
        # prof: closed list of (r, z) round the axis; mats[i] colours the segment prof[i] -> prof[i+1]
        Q = V((0, 0, 1)).rotation_difference(V(axis).normalized()).to_matrix()
        rings = []
        for (r, z) in prof:
            if r < 1e-9: rings.append([s.bm.verts.new(G(origin + Q @ V((0, 0, z))))])
            else: rings.append([s.bm.verts.new(G(origin + Q @ V((r * math.cos(k * 2 * math.pi / n), r * math.sin(k * 2 * math.pi / n), z)))) for k in range(n)])
        for i in range(len(prof)):
            A, B = rings[i], rings[(i + 1) % len(prof)]; m = mats[i % len(mats)]
            if len(A) == 1 and len(B) == 1: continue
            for k in range(n):
                k2 = (k + 1) % n
                if len(A) == 1: s.face([A[0], B[k], B[k2]], m)
                elif len(B) == 1: s.face([A[k], A[k2], B[0]], m)
                else: s.face([A[k], A[k2], B[k2], B[k]], m)
    def box(s, c, h, m, M=None):   # axis-aligned box in game coords, centre c, half sizes h (M: optional 3x3 rotation)
        M = M or Matrix.Identity(3)
        P = [s.bm.verts.new(G(V(c) + M @ V((x * h[0], y * h[1], z * h[2])))) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]
        for q in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)): s.face([P[i] for i in q], m)
    def obj(s, recalc=True):
        if recalc: bmesh.ops.recalc_face_normals(s.bm, faces=s.bm.faces[:])
        me = bpy.data.meshes.new("m8_" + s.name); s.bm.to_mesh(me); s.bm.free()
        for m in s.mats: me.materials.append(mat(m))
        o = bpy.data.objects.new("m8_" + s.name, me); sc.collection.objects.link(o); return o

def cut(target, cutter):   # exact boolean difference; the cut faces take the cutter's (dark) material
    md = target.modifiers.new("cut", 'BOOLEAN'); md.operation = 'DIFFERENCE'; md.solver = 'EXACT'; md.object = cutter
    md.use_self = True
    try: md.material_mode = 'TRANSFER'
    except Exception: pass
    dg = sc.view_layers[0].depsgraph; dg.update(); ev = target.evaluated_get(dg)   # this scene's, not the active one (blender -b)
    me = bpy.data.meshes.new_from_object(ev); old = target.data
    target.modifiers.clear(); target.data = me; bpy.data.meshes.remove(old)

# ======================= the hull: a shell over a dark core =======================
shell = Part("shell")
bmesh.ops.create_icosphere(shell.bm, subdivisions=5, radius=R)
for f in shell.bm.faces: f.material_index = shell.mi("CreamHull")
inner = bmesh.ops.create_icosphere(shell.bm, subdivisions=4, radius=.478)
ifaces = list({f for v in inner["verts"] for f in v.link_faces})
bmesh.ops.reverse_faces(shell.bm, faces=ifaces)
SHELL = shell.obj(recalc=False)
core = Part("core"); bmesh.ops.create_icosphere(core.bm, subdivisions=4, radius=.47)
for f in core.bm.faces: f.material_index = core.mi("CoreDark")
CORE = core.obj(recalc=False)

# ---------- everything cut out of the shell ----------
SC = Part("shellcut"); T = .0055   # half a seam
for sx in (-1, 1):
    SC.box((sx * .085, .33, 0), (T, .27, .6), "DarkTrim")          # the top panel's two seams, front to back
    SC.box((sx * .085, -.36, 0), (T, .25, .6), "DarkTrim")         # and the bottom panel's
SC.box((0, .33, 0), (.6, .27, T), "DarkTrim"); SC.box((0, -.36, 0), (.6, .25, T), "DarkTrim")   # fore and aft halves
SC.lathe([(0, .2), (.258, .2), (.258, .62), (0, .62)], ["DarkTrim"], FRONT, 96)                  # the lens's hole
SC.lathe([(0, -.2), (.2425, -.2), (.2425, -.62), (0, -.62)], ["DarkTrim"], FRONT, 96)            # the hatch's hole
def seam(axis, ph, r0=.2):   # a seam along a great circle through the lens's (or the hatch's) axis, from its rim outward
    e1, e2, a = frame(axis); p = math.radians(ph); d = e2 * math.cos(p) + e1 * math.sin(p)
    M = Matrix((d.cross(a), d, a)).transposed()   # local x across the seam, y outward along it, z along the axis
    SC.box(a * .3 + d * (r0 + .6) / 2, (T, (.6 - r0) / 2, .3), "DarkTrim", M=M)
for sx in (-1, 1):
    seam(FRONT, sx * 50); seam(FRONT, sx * 112); seam(BACK, sx * 38); seam(BACK, sx * 112)
BELTS = [(47, 76, 14), (78, 133, 26)]
for sx in (-1, 1):   # the belt's footprint, a little bigger: cut away, so a dark line runs round the belt
    for (a0, a1, n) in BELTS:
        SC.patch(lambda u, v, sx=sx, a0=a0, a1=a1: dirAL(sx * (a0 - 1.3 + u * (a1 - a0 + 2.6)), -13.3 + v * 24.6), n, 8, .45, .56, "DarkTrim")
VENTS = [(dirAL(0, 70), .10, .062, 3), (dirAL(0, -60), .11, .07, 3), (dirAL(180, 47), .12, .07, 4), (dirAL(180, -47), .12, .07, 4)]
BELTVENTS = [(dirAL(sx * 98, -1), .10, .075, 4) for sx in (-1, 1)]
for (c, w, h, n) in VENTS + BELTVENTS: SC.patch(rect(c, -w / 2, w / 2, -h / 2, h / 2), 4, 4, .45, .56, "DarkTrim")
# glow strips: the strip itself, and a slot round it a little bigger, cut through the shell so a dark frame shows
GLOWS = []
def arc(axis, th0, th1, ph0, ph1): return lambda u, v: polar(axis, th0 + v * (th1 - th0), ph0 + u * (ph1 - ph0))
for sx in (-1, 1):
    GLOWS.append((arc(FRONT, 34, 37.5, sx * 68, sx * 112), arc(FRONT, 32.8, 38.7, sx * 65.5, sx * 114.5), 10, "GlowBlue"))   # either side of the lens
    GLOWS.append((arc(FRONT, 44, 47, sx * 128, sx * 148), arc(FRONT, 42.8, 48.2, sx * 126, sx * 150), 6, "GlowBlue2"))       # lower left / right
    GLOWS.append((arc(BACK, 31.5, 34.5, sx * 72, sx * 104), arc(BACK, 30.3, 35.7, sx * 69.5, sx * 106.5), 8, "GlowBlue2"))  # either side of the hatch
    GLOWS.append((lambda u, v, sx=sx: dirAL(sx * (58 + u * 42), -32 + 10 * u ** 1.7 + (v - .5) * 2.8),
                  lambda u, v, sx=sx: dirAL(sx * (56.5 + u * 45), -32 + 10 * u ** 1.7 + (v - .5) * 5.2), 16, "GlowBlue"))        # the side's long curve
    GLOWS.append((lambda u, v, sx=sx: dirAL(sx * (100 + u * 26), -50 + (v - .5) * 3.0),
                  lambda u, v, sx=sx: dirAL(sx * (98.5 + u * 29), -50 + (v - .5) * 5.4), 8, "GlowBlue2"))                     # low on the side, toward the back
GLOWS.append((arc(FRONT, 40, 43.5, 166, 194), arc(FRONT, 38.8, 44.7, 163.5, 196.5), 8, "GlowBlue2"))   # under the lens
GLOWS.append((arc(BACK, 31.5, 34.5, -22, 22), arc(BACK, 30.3, 35.7, -24.5, 24.5), 12, "GlowBlue"))   # over the hatch
for (_, slot, n, _m) in GLOWS: SC.patch(slot, n, 2, .45, .56, "DarkTrim")
PORTS = [dirAL(sx * 114, -30) for sx in (-1, 1)]; SOCKETS = [dirAL(sx * 86, -36) for sx in (-1, 1)]
for d in PORTS: SC.lathe([(0, .42), (.031, .42), (.031, .58), (0, .58)], ["DarkTrim"], d, 32)
for d in SOCKETS: SC.patch(rect(d, -.022, .022, -.022, .022), 2, 2, .45, .56, "DarkTrim")
SHELLCUT = SC.obj()
cut(SHELL, SHELLCUT)

# ======================= the belt: raised round the middle, in four pieces =======================
BELT = Part("belt")
for sx in (-1, 1):
    for (a0, a1, n) in BELTS:
        BELT.patch(lambda u, v, sx=sx, a0=a0, a1=a1: dirAL(sx * (a0 + u * (a1 - a0)), -12 + v * 22), n, 8, .485, .516, "CreamHull")
BELTOBJ = BELT.obj()
BC = Part("beltcut")
for sx in (-1, 1):
    for az in (62, 124):
        for lat in (4.5, -1, -6.5):   # three stacked slots on each ear
            BC.patch(rect(dirAL(sx * az, lat), -.026, .026, -.0055, .0055), 3, 1, .505, .56, "DarkTrim")
for (c, w, h, n) in BELTVENTS: BC.patch(rect(c, -w / 2, w / 2, -h / 2, h / 2), 4, 4, .45, .56, "DarkTrim")
BELTCUT = BC.obj()
cut(BELTOBJ, BELTCUT)

# ======================= small parts =======================
P = Part("parts")
# vent slats, down in the cut, above the core
for (c, w, h, n) in VENTS + BELTVENTS:
    for k in range(n):
        y0 = -h / 2 + (k + .2) * h / n; y1 = y0 + h / n * .55
        P.patch(rect(c, -w / 2 - .004, w / 2 + .004, y0, y1), 4, 1, .474, .493, "VentGrille")
# glow strips, just under the hull's surface
for (strip, _, n, gm_) in GLOWS: P.patch(strip, n, 2, .482, .497, gm_)
# orange marks, a thin coat of paint
PAINT = (.4995, .5032)
P.patch(rect(dirAL(0, 46), -.046, .046, -.032, .032, taper=.08), 6, 4, *PAINT, "OrangeMark")   # the triangle over the lens: pointing down (v=0 is its bottom)
for sx in (-1, 1):
    c = dirAL(sx * 44, 40)
    for (ix, iy) in ((0, 0), (1, 0), (0, 1), (1, 1)):   # a block of four, slanted
        x0 = -.04 + ix * .044; y0 = -.032 + iy * .036
        P.patch(rect(c, x0, x0 + .036, y0, y0 + .027, skew=sx * -.35), 3, 2, *PAINT, "OrangeMark")
    c = dirAL(sx * 140, 23)
    for k in range(3):   # three stripes, back upper left and right
        x0 = -.05 + k * .036
        P.patch(rect(c, x0, x0 + .022, -.032, .032, skew=sx * .42), 2, 4, *PAINT, "OrangeMark")
# the round ports: a pale ring and a blue dot down in the hole; the sockets: a dark plug in a square
for d in PORTS:
    P.lathe([(.021, .483), (.0295, .483), (.0295, .503), (.026, .508), (.021, .505)], ["CreamLight"], d, 32)
    P.lathe([(0, .476), (.009, .476), (.009, .492), (0, .492)], ["GlowBlue2"], d, 24)
for d in SOCKETS: P.patch(rect(d, -.012, .012, -.012, .012), 2, 2, .474, .488, "Bezel")
PARTS = P.obj()

# ======================= the lens =======================
L = Part("lens")
L.lathe([(.25, .40), (.25, .445), (.238, .475), (.215, .489), (.19, .489), (.182, .474), (.182, .40)], ["Bezel"], FRONT, 128)   # bezel
L.lathe([(.182, .40), (.182, .462), (.172, .462), (.172, .40)], ["DarkTrim"], FRONT, 128)                                     # its inner lip
AP, BR, BZ = .532, .176, .455   # the glass: apex, base radius, base height
RHO = ((AP - BZ) ** 2 + BR ** 2) / (2 * (AP - BZ)); CZ = AP - RHO
def dome_z(r): return CZ + math.sqrt(RHO * RHO - r * r)
bands = [(0, "NavyLens"), (.118, "LensRing"), (.128, "NavyLens"), (BR, None)]   # the pupil is its own part (below): it looks around
prof, mats_ = [], []
for (r0, m), (r1, _) in zip(bands, bands[1:]):
    steps = max(2, int((r1 - r0) / .008))
    for k in range(steps): prof.append((r0 + (r1 - r0) * k / steps, dome_z(r0 + (r1 - r0) * k / steps))); mats_.append(m)
prof += [(BR, BZ), (BR, .43), (0, .43)]; mats_ += ["NavyLens", "NavyLens", "NavyLens"]
L.lathe(prof, mats_, FRONT, 128)
# highlights on the glass, up and to the right, and a small one under it
def onglass(cx, cy, rad):
    def fn(u, v):
        a = u * 2 * math.pi; rr = rad * v; x, y = cx + rr * math.cos(a), cy + rr * math.sin(a)
        return V((x, y, dome_z(math.hypot(x, y)) - CZ)).normalized()
    return fn
L.patch(onglass(.062, .068, .024), 16, 1, RHO + .0045, RHO + .0075, "LensHilite", C=V((0, 0, CZ)))   # over the pupil: a reflection stays put
L.patch(onglass(.098, .03, .009), 10, 1, RHO + .0045, RHO + .0075, "LensHilite", C=V((0, 0, CZ)))
LENS = L.obj()

# ======================= the eye's moving parts: the pupil, and two lids =======================
# Each its own object, pivoting on the glass's centre (0, 0, CZ), so the game can turn them:
#   MUSE8_pupil  turn it a little about X and Y and it slides over the glass: he looks around
#   MUSE8_lidU / MUSE8_lidL  rest open, tucked up (and down) inside the bezel and the hull; turn lidU +55 degrees about
#                X and lidL -55 and they meet across the glass: a blink
PIV = V((0, 0, CZ))
def pivoted(part):
    o = part.obj(); P_ = G(PIV); o.data.transform(Matrix.Translation(-P_)); o.location = P_; return o
PU = Part("pupil")
def sz(rr, r): return CZ + math.sqrt(rr * rr - r * r)
pr = []; pm = []
for (r0, r1, m) in ((0, .05, "LensPupil"), (.05, .062, "LensRing")):
    for k in range(3): r = r0 + (r1 - r0) * k / 3; pr.append((r, sz(RHO + .003, r))); pm.append(m)
pr += [(.062, sz(RHO + .003, .062)), (.062, sz(RHO + .001, .062))]; pm += ["LensRing", "LensRing"]
for k in range(6, -1, -1): r = .062 * k / 6; pr.append((r, sz(RHO + .001, r))); pm.append("LensPupil")
PU.lathe(pr, pm, FRONT, 64)
PUPIL = pivoted(PU)
LID_A = 55.0
def lid(name, sgn):
    p = Part(name)
    def fn(u, v):   # a band of the sphere round the glass: across b (-50..50 deg), up a (from 0.6 deg to 0.6 + LID_A, then on to tuck in)
        b = math.radians(-50 + u * 100); a = math.radians(sgn * (LID_A + .6 + v * 55))
        d = V((math.sin(b), 0, math.cos(b))); return V((d.x, d.z * math.sin(a), d.z * math.cos(a))).normalized()
    p.patch(fn, 20, 12, RHO + .011, RHO + .017, "CreamHull", C=PIV, side="DarkTrim")
    return pivoted(p)
LIDU, LIDL = lid("lidU", 1), lid("lidL", -1)

# ======================= the back hatch: flat, matte, pale =======================
H = Part("hatch")
HA, HR, HZ = -.48, .198, -.448   # its face: centre, edge radius, edge height (gently domed, much flatter than the ball)
HRHO = ((HZ - HA) ** 2 + HR ** 2) / (2 * (HZ - HA)); HCZ = HA + HRHO
def hz(r): return HCZ - math.sqrt(HRHO * HRHO - r * r)
hb = [(0, "Hatch"), (.118, "HatchLine"), (.127, "Hatch"), (HR, None)]
prof, mats_ = [], []
for (r0, m), (r1, _) in zip(hb, hb[1:]):
    steps = max(2, int((r1 - r0) / .01))
    for k in range(steps): prof.append((r0 + (r1 - r0) * k / steps, hz(r0 + (r1 - r0) * k / steps))); mats_.append(m)
rim = [(HR, HZ), (.205, HZ), (.211, -.458), (.229, -.458), (.235, -.449), (.235, -.40), (0, -.40)]
prof += rim; mats_ += ["HatchRim", "HatchRim", "HatchRim", "HatchRim", "HatchRim", "Hatch", "Hatch"]
H.lathe(prof, mats_, FRONT, 128)
H.lathe([(0, -.494), (.022, -.494), (.029, -.488), (.029, -.46), (0, -.46)], ["HatchRim"], FRONT, 48)   # the hub
H.lathe([(0, -.4955), (.011, -.4955), (.011, -.49), (0, -.49)], ["HatchLine"], FRONT, 32)              # a dimple in it
def spoke(ph):   # a raised bar from the hub to the rim, lying on the hatch's face
    a = math.radians(ph); dx, dy = -math.sin(a), math.cos(a)   # seen from behind: +X is the viewer's left
    def fn(u, v):
        s = .024 + u * (.196 - .024); t = (v - .5) * .02; x, y = dx * s - dy * t, dy * s + dx * t
        return V((x, y, hz(math.hypot(x, y)) - HCZ)).normalized()
    return fn
for ph in (180, -60, 60): H.patch(spoke(ph), 12, 1, HRHO - .004, HRHO + .0075, "HatchRim", C=V((0, 0, HCZ)))
HATCH = H.obj()

# ======================= one mesh =======================
order = [SHELL, CORE, BELTOBJ, PARTS, LENS, HATCH]
gm = []
bm = bmesh.new()
for o in order:
    me = o.data.copy()
    remap = []
    for m in me.materials:
        if m not in gm: gm.append(m)
        remap.append(gm.index(m))
    for p in me.polygons: p.material_index = remap[p.material_index] if remap else 0
    bm.from_mesh(me); bpy.data.meshes.remove(me)
me = bpy.data.meshes.new("MUSE8"); bm.to_mesh(me); bm.free()
for m in gm: me.materials.append(m)
for p in me.polygons: p.use_smooth = True
try: me.set_sharp_from_angle(angle=math.radians(38))
except Exception: pass
NEAR = bpy.data.objects.new("MUSE8", me); sc.collection.objects.link(NEAR)
for o in order + [SHELLCUT, BELTCUT]:
    m_ = o.data; bpy.data.objects.remove(o, do_unlink=True); bpy.data.meshes.remove(m_)
MOVING = []
for o, nm in ((PUPIL, "MUSE8_pupil"), (LIDU, "MUSE8_lidU"), (LIDL, "MUSE8_lidL")):
    o.name = nm; o.data.name = nm; o.parent = NEAR
    for p_ in o.data.polygons: p_.use_smooth = True
    try: o.data.set_sharp_from_angle(angle=math.radians(38))
    except Exception: pass
    MOVING.append(o)
RESULT = {"MUSE8": sum(len(p.vertices) - 2 for p in me.polygons) + sum(len(p.vertices) - 2 for o in MOVING for p in o.data.polygons), "mats": [m.name for m in gm], "dims": tuple(round(d, 3) for d in NEAR.dimensions)}
