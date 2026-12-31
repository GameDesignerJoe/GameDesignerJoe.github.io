#!/usr/bin/env python3
"""Turn the special sheep masters into the small files the game loads (assets/special/)
and a manifest the game reads.

    python3 catch-the-wolf/tools/build-special.py

Inputs (1024px transparent layers, all on one shared canvas, never trimmed or moved):
    art/special-rig/<nn_name>/body.png        wool body (no head, legs, tail or eyes)
    art/special-rig/<nn_name>/head.png        face, ears, muzzle, head accessories; blank eyes
    art/special-rig/<nn_name>/extras*.png     accessories: extras_behind/extras_front when the
                                              sheep has both, else extras.png (behind or front)
    art/special-rig/rig_manifest.json         eye positions, where each accessory attaches
    art/special/<nn_name>/ + asset_manifest   the finished flat sheep: shop icon, names, text

Output, per sheep, at half size and trimmed to each layer's box:
    assets/special/<id>/body.png, head.png, <pieces>.png, icon.png   and manifest.json
The game rigs them like its own sheep: its legs, tail and eyes, this body, a head that
turns on the neck. Placements are in a 512px canvas; the game maps it to sheep units with
`unit` and `origin` (see js/art/special.js).
"""
import json, re, shutil, sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
RIG = ROOT / 'art' / 'special-rig'
FLAT = ROOT / 'art' / 'special'
OUT = ROOT / 'assets' / 'special'
SCALE = 0.5                      # stored px per master px
BASE_TOP, BASE_H = 126, 772      # the masters' registered sheep: 772px tall, top at y=126
UNIT_H = 128.0                   # the game's white sheep is 128 units tall (top at -69.5)
TOP_UNIT = -69.5
K = UNIT_H / BASE_H              # sheep units per master px
ICON_H = 320
NECK_PX = (512, 382)             # the game's neck (0, -27 units) in master px

# Accessories that move on their own. 'wings' pieces are split into a left and a right half
# that flap against each other. types: flap, sway, bob. 'attach': 'body' or 'head'.
PIECES = {
    # id: [(source file, attach, behind?, motion)]
    'space-sheep': [('extras_behind', 'head', True, {'type': 'bob', 'amp': 0.6, 'speed': 2.0}),
                    ('extras_front', 'body', False, None)],
    'baby-dragon': [('extras_behind', 'body', True, {'type': 'flap', 'amp': 0.2, 'speed': 5.5, 'split': True})],
    'bumble-baa':  [('extras_behind', 'body', True, {'type': 'flap', 'amp': 0.3, 'speed': 24, 'split': True})],
    'axolotl':     [('extras_behind', 'head', True, {'type': 'flap', 'amp': 0.1, 'speed': 3.2, 'split': True})],
    'dino-sheep':  [('extras_front', 'body', False, None)],
    '3-lambs-in-a-coat': [('extras_front', 'body', False, None)],
    # the crown is its own layer so it can wobble; the head picture under it has no crown
    'queen-elizasheep': [('head_crown', 'head', False, {'type': 'sway', 'amp': 0.05, 'speed': 3.0})],
}
HEAD_FILE = {'queen-elizasheep': 'head_plain'}


# Sheep whose face is narrower than the standard head: eyes drawn closer together (and a bit smaller).
EYE_SQUEEZE = {'highland-moo': 0.8}


def slug(name):
    return re.sub(r'[^a-z0-9]+', '-', name.lower()).strip('-')


def trimmed(im):
    box = im.getchannel('A').getbbox()
    return box, im.crop(box)


def entry(im, box, name, dest):
    crop = im.crop(box)
    w, h = max(1, round(crop.width * SCALE)), max(1, round(crop.height * SCALE))
    crop.resize((w, h), Image.LANCZOS).save(dest / name, optimize=True)
    return {'file': name, 'x': round(box[0] * SCALE, 2), 'y': round(box[1] * SCALE, 2),
            'w': round((box[2] - box[0]) * SCALE, 2), 'h': round((box[3] - box[1]) * SCALE, 2)}


def main():
    flat = json.load(open(FLAT / 'asset_manifest.json'))
    rig = {s['folder']: s for s in json.load(open(RIG / 'rig_manifest.json'))['sheep']}
    sheep = list(flat['sheep'])
    # a sheep added later brings its own manifest.json in its rig folder
    for d in sorted(RIG.iterdir()):
        if d.is_dir() and (d / 'manifest.json').exists():
            m = json.load(open(d / 'manifest.json'))
            rig[d.name] = m
            sheep.append({'name': m['name'], 'folder': d.name, 'shopDescription': m['shopDescription'], 'layers': []})
    if OUT.exists():
        shutil.rmtree(OUT)
    OUT.mkdir(parents=True)
    out = {
        'canvas': round(1024 * SCALE),
        'origin': {'x': round(512 * SCALE, 2), 'y': round(BASE_TOP * SCALE, 2), 'yUnit': TOP_UNIT},
        'unit': round(UNIT_H / (BASE_H * SCALE), 5),      # sheep units per stored px
        'sheep': {},
    }
    for s in sheep:
        sid, folder = slug(s['name']), s['folder']
        src, dest, r = RIG / folder, OUT / folder.split('_', 1)[0], rig[folder]
        dest = OUT / sid
        dest.mkdir()
        load = lambda n: Image.open(src / f'{n}.png').convert('RGBA')

        body_im, head_im = load('body'), load(HEAD_FILE.get(sid, 'head'))
        body = entry(body_im, body_im.getchannel('A').getbbox(), 'body.png', dest)
        head = entry(head_im, head_im.getchannel('A').getbbox(), 'head.png', dest)

        pieces = []          # {file, x, y, w, h, attach, layer: 'behind'|'front', motion?}
        spec = PIECES.get(sid)
        if spec is None and (src / 'extras.png').exists() and load('extras').getchannel('A').getbbox():
            spec = [('extras', 'body', True, None)]     # any other accessory: plain, behind the body
        for stem, attach, behind, motion in spec or []:
            im = load(stem)
            box = im.getchannel('A').getbbox()
            halves = [('', box)]
            if motion and motion.get('split'):
                # left and right halves: each is cropped to its own box so it can pivot on its inner edge
                halves = []
                for nm, lo, hi in (('_l', 0, 512), ('_r', 512, 1024)):
                    part = Image.new('RGBA', im.size, (0, 0, 0, 0))
                    part.paste(im.crop((lo, 0, hi, 1024)), (lo, 0))
                    halves.append((nm, part, part.getchannel('A').getbbox()))
            for h in halves:
                if len(h) == 2:
                    nm, pim, pbox = h[0], im, h[1]
                else:
                    nm, pim, pbox = h
                if not pbox:
                    continue
                e = entry(pim, pbox, f'{stem}{nm}.png', dest)
                e.update({'attach': attach, 'layer': 'behind' if behind else 'front'})
                if motion:
                    e['motion'] = {k: v for k, v in motion.items() if k != 'split'}
                pieces.append(e)

        # the finished sheep, for the shop and menus: the rig folder's finished.png if it has one,
        # else the older flat art
        comp = Image.new('RGBA', (1024, 1024), (0, 0, 0, 0))
        fold = FLAT / folder
        if (src / 'finished.png').exists():
            comp.alpha_composite(load('finished'))
        else:
            for l in s['layers']:
                if l['order'].startswith('below'):
                    for f in l['alphaSourceFiles']:
                        comp.alpha_composite(Image.open(fold / f).convert('RGBA'))
            comp.alpha_composite(Image.open(fold / 'base_alpha.png').convert('RGBA'))
            for l in s['layers']:
                if not l['order'].startswith('below'):
                    for f in l['alphaSourceFiles']:
                        comp.alpha_composite(Image.open(fold / f).convert('RGBA'))
        _, icon = trimmed(comp)
        icon = icon.resize((round(icon.width * ICON_H / icon.height), ICON_H), Image.LANCZOS)
        icon.save(dest / 'icon.png', optimize=True)

        # eyes: where the game paints its own (sheep units), and the face colour around them
        a, b = r['eyeAnchors']
        cx, cy = (a['cx'] + b['cx']) / 2, (a['cy'] + b['cy']) / 2
        px = head_im.getpixel((round(a['cx']), round(a['cy'])))
        mz = head_im.getpixel((512, 200))
        hexof = lambda p: '#%02x%02x%02x' % p[:3]
        out['sheep'][sid] = {
            'name': s['name'], 'folder': folder,
            'woolHex': r['mainWoolColour'], 'faceHex': hexof(px), 'muzzleHex': hexof(mz),
            'description': s['shopDescription'],
            'icon': {'file': 'icon.png', 'w': icon.width, 'h': icon.height},
            'eyes': {'x': round((cx - 512) * K, 2), 'y': round(TOP_UNIT + (cy - BASE_TOP) * K, 2),
                     'gap': round((b['cx'] - a['cx']) * K / 2 * EYE_SQUEEZE.get(sid, 1), 2)},
            'body': body, 'head': head, 'pieces': pieces,
        }
        print(f"{sid:20s} body {body['w']}x{body['h']} head {head['w']}x{head['h']} pieces {[p['file'] for p in pieces]}")
    json.dump(out, open(OUT / 'manifest.json', 'w'), indent=1)
    total = sum(p.stat().st_size for p in OUT.rglob('*.png'))
    print(f'wrote {OUT.relative_to(ROOT.parent)}: {total // 1024} KB of PNGs')


if __name__ == '__main__':
    sys.exit(main())
