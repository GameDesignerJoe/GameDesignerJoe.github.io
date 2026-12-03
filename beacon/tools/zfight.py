"""Second Spring: z-fighting check for the .glb models in assets/. Plain Python, no Blender needed.

    python tools/zfight.py                 every assets/*.glb
    python tools/zfight.py mast club       just those

Finds pairs of triangles that lie in the same plane, face the same way and overlap with different colours (two parts
whose faces line up, like a cream and a green leg overlapping): the game draws those flickering against each other.
Not reported: back-to-back faces (two parts pressed together: there's solid on both sides, nobody can see it), a patch
some third part covers, and anything at ground level (it's under the terrain).
"""
import json, struct, sys, os, glob, math

def load(path):
    b = open(path, 'rb').read(); off = 12; js = bin_ = None
    while off < len(b):
        n, t = struct.unpack_from('<I4s', b, off); off += 8
        if t == b'JSON': js = json.loads(b[off:off + n])
        elif t[:3] == b'BIN': bin_ = b[off:off + n]
        off += n
    def acc(i):
        a = js['accessors'][i]; bv = js['bufferViews'][a['bufferView']]; o = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
        k = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]; ct = a['componentType']
        fmt = {5126: 'f', 5123: 'H', 5125: 'I', 5121: 'B'}[ct]; sz = struct.calcsize(fmt); st = bv.get('byteStride', sz * k)
        out = [struct.unpack_from('<' + fmt * k, bin_, o + i * st) for i in range(a['count'])]
        if a.get('normalized'): out = [tuple(v / (65535 if ct == 5123 else 255) for v in t) for t in out]
        return out
    tris = []
    for m in js['meshes']:
        for p in m['primitives']:
            P = acc(p['attributes']['POSITION']); C = acc(p['attributes']['COLOR_0']) if 'COLOR_0' in p['attributes'] else None
            I = [i[0] for i in acc(p['indices'])] if 'indices' in p else list(range(len(P)))
            for k in range(0, len(I), 3):
                a, b2, c = I[k:k + 3]; col = tuple(round(x, 2) for x in C[a][:3]) if C else None
                tris.append(([P[a], P[b2], P[c]], col))
    return tris

sub = lambda a, b: (a[0] - b[0], a[1] - b[1], a[2] - b[2])
dot = lambda a, b: a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
cross = lambda a, b: (a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0])
def norm(a): l = math.sqrt(dot(a, a)); return (a[0] / l, a[1] / l, a[2] / l) if l > 1e-12 else None

def parts(tris):   # loose parts (welded by position) = the separate solids the model is built from
    key = lambda p: (round(p[0], 4), round(p[1], 4), round(p[2], 4))
    parent = {}
    def find(x):
        while parent.setdefault(x, x) != x: parent[x] = parent[parent[x]]; x = parent[x]
        return x
    for (P, _) in tris:
        k = [key(p) for p in P]
        for q in k[1:]: parent[find(k[0])] = find(q)
    groups = {}
    for (P, _) in tris: groups.setdefault(find(key(P[0])), []).append(P)
    return list(groups.values())

def ray_hits(tris, o, d):
    n = 0
    for (a, b, c) in tris:
        e1, e2 = sub(b, a), sub(c, a); h = cross(d, e2); det = dot(e1, h)
        if abs(det) < 1e-12: continue
        f = 1 / det; s = sub(o, a); u = f * dot(s, h)
        if u < 0 or u > 1: continue
        q = cross(s, e1); v = f * dot(d, q)
        if v < 0 or u + v > 1: continue
        if f * dot(e2, q) > 1e-7: n += 1
    return n

def inside(P, p):
    d = (.5773, .5774, .5772)
    for t in P:
        xs = [v[0] for tri in t for v in tri]; ys = [v[1] for tri in t for v in tri]; zs = [v[2] for tri in t for v in tri]
        if not (min(xs) <= p[0] <= max(xs) and min(ys) <= p[1] <= max(ys) and min(zs) <= p[2] <= max(zs)): continue
        if ray_hits(t, p, d) % 2: return True
    return False

def tri2(t, n):   # project onto the plane's best axis pair, shrunk a hair so touching edges don't count as overlap
    ax = max(range(3), key=lambda i: abs(n[i])); i, j = [k for k in range(3) if k != ax]
    pts = [(p[i], p[j]) for p in t]; cx = sum(p[0] for p in pts) / 3; cy = sum(p[1] for p in pts) / 3
    return [(cx + (x - cx) * .96, cy + (y - cy) * .96) for (x, y) in pts]

def in_tri(p, t):
    def s(a, b, c): return (a[0] - c[0]) * (b[1] - c[1]) - (b[0] - c[0]) * (a[1] - c[1])
    d1, d2, d3 = s(p, t[0], t[1]), s(p, t[1], t[2]), s(p, t[2], t[0])
    return not ((d1 < 0 or d2 < 0 or d3 < 0) and (d1 > 0 or d2 > 0 or d3 > 0))

def seg_x(a, b, c, d):
    def o(p, q, r): return (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])
    return o(a, b, c) * o(a, b, d) < 0 and o(c, d, a) * o(c, d, b) < 0

def overlap(A, B, n):
    a, b = tri2(A, n), tri2(B, n)
    if any(in_tri(p, b) for p in a) or any(in_tri(p, a) for p in b): return True
    return any(seg_x(a[k], a[(k + 1) % 3], b[m], b[(m + 1) % 3]) for k in range(3) for m in range(3))

def shared_point(A, B):   # a point inside the overlap: try each triangle's centre and its corners pulled toward the centre
    n = A[1]
    for X, Y in ((A, B), (B, A)):
        cands = [X[4]] + [tuple(X[4][i] + (v[i] - X[4][i]) * f for i in range(3)) for v in X[0] for f in (.5, .9)]
        for c in cands:
            if in_tri(_proj(c, n), tri2(Y[0], n)) and in_tri(_proj(c, n), tri2(X[0], n)): return c
    return tuple((A[4][i] + B[4][i]) / 2 for i in range(3))

def _proj(p, n):
    ax = max(range(3), key=lambda i: abs(n[i])); i, j = [k for k in range(3) if k != ax]; return (p[i], p[j])

def check(path, eps=.004):
    tris = load(path); P = parts(tris); T = []
    for (t, c) in tris:
        n = norm(cross(sub(t[1], t[0]), sub(t[2], t[0])))
        if n: T.append((t, n, dot(n, t[0]), c, tuple(sum(v[i] for v in t) / 3 for i in range(3))))
    buckets = {}
    for i, (t, n, d, c, cen) in enumerate(T):
        s = 1 if n >= (0, 0, 0) else -1
        buckets.setdefault((round(n[0] * s, 2), round(n[1] * s, 2), round(n[2] * s, 2), round(d * s / eps)), []).append(i)
    found = []
    for key, own in buckets.items():
        ids = own + buckets.get(key[:3] + (key[3] + 1,), [])
        for x in range(len(own)):
            for y in range(x + 1, len(ids)):
                A, B = T[ids[x]], T[ids[y]]
                if A[3] == B[3] or abs(abs(dot(A[1], B[1])) - 1) > 1e-3 or abs(dot(A[1], B[1]) * B[2] - A[2]) > eps * 2: continue
                if not overlap(A[0], B[0], A[1]): continue
                # back to back: two parts pressed together. Each part's solid is behind its own face, so the patch has solid on
                # both sides and nobody can see it
                if dot(A[1], B[1]) < 0: continue
                c = shared_point(A, B)
                if c[1] < .03 and abs(A[1][1]) > .9: continue                                  # at ground level: under the terrain
                if inside(P, tuple(c[i] + A[1][i] * .01 for i in range(3))): continue          # some third part covers it
                found.append((tuple(round(v, 2) for v in c), A[3], B[3]))
    return sorted(set(found))

if __name__ == '__main__':
    here = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets')
    names = sys.argv[1:] or sorted(os.path.splitext(os.path.basename(p))[0] for p in glob.glob(os.path.join(here, '*.glb')))
    bad = 0
    for n in names:
        f = check(os.path.join(here, n + '.glb')); bad += bool(f)
        print(f'{n}: {"ok" if not f else str(len(f)) + " visible z-fights"}')
        for c, a, b in f[:12]: print(f'    at {c} (x, y, z in the game, before any scaling): {a} vs {b}')
    sys.exit(1 if bad else 0)
