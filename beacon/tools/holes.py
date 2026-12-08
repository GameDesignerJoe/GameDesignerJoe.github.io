"""Second Spring: hole check for a closed-looking model (the undergrowth). Plain Python + numpy, no Blender.

    python tools/holes.py bush shrub3 bush_low

Looks at each model from a few thousand directions at and above ground level. If the first thing a line of sight meets is the
INSIDE of a face, there is a gap in the skin you can see through (props are drawn double-sided, so the game shows it).
Prints the share of sight lines that do; 0 is closed. Sight lines from underneath are not tried: the ground covers those.
"""
import json, struct, sys, os
import numpy as np

def load(path):
    b = open(path, 'rb').read(); off = 12
    while off < len(b):
        n, t = struct.unpack_from('<I4s', b, off); off += 8
        if t == b'JSON': js = json.loads(b[off:off + n])
        else: bn = b[off:off + n]
        off += n
    def acc(i, dt, k):
        a = js['accessors'][i]; bv = js['bufferViews'][a['bufferView']]
        return np.frombuffer(bn, dt, a['count'] * k, bv.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, k) if k > 1 else np.frombuffer(bn, dt, a['count'], bv.get('byteOffset', 0) + a.get('byteOffset', 0))
    p = js['meshes'][0]['primitives'][0]; P = acc(p['attributes']['POSITION'], '<f4', 3).astype(np.float64)
    ia = js['accessors'][p['indices']]; I = acc(p['indices'], {5123: '<u2', 5125: '<u4'}[ia['componentType']], 1).reshape(-1, 3)
    return P[I]

def check(name, rays=4000, seed=1):
    T = load(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', name + '.glb'))
    A, E1, E2 = T[:, 0], T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]; N = np.cross(E1, E2)
    lo, hi = T.reshape(-1, 3).min(0), T.reshape(-1, 3).max(0); R = np.linalg.norm(hi - lo); rng = np.random.default_rng(seed); bad = hit = 0
    for _ in range(rays):
        d = rng.normal(size=3); d[1] = -abs(d[1]) * .6; d /= np.linalg.norm(d)            # level or looking down a little (Y is up)
        tgt = lo + (hi - lo) * rng.uniform(.15, .85, 3); tgt[1] = max(tgt[1], .1); o = tgt - d * R * 2
        h = np.cross(d, E2); a = (E1 * h).sum(1); ok = np.abs(a) > 1e-12; f = np.where(ok, 1 / np.where(ok, a, 1), 0)
        s = o - A; u = f * (s * h).sum(1); q = np.cross(s, E1); v = f * (q @ d); t = f * (E2 * q).sum(1)
        m = ok & (u >= 0) & (v >= 0) & (u + v <= 1) & (t > 1e-6)
        if not m.any(): continue
        i = np.where(m)[0][np.argmin(t[m])]
        if (o + d * t[i])[1] < 0: continue                                                # first met below the ground line: hidden
        hit += 1; bad += (N[i] @ d) > 0
    return bad, hit

if __name__ == '__main__':
    for n in sys.argv[1:]:
        bad, hit = check(n); print(f"{n}: {'closed' if not bad else 'HOLES'}  ({bad} of {hit} sight lines meet the inside of a face first)")
