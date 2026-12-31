#!/usr/bin/env python3
"""Turn the special sheep masters (art/special/, 1024px transparent layers) into the
small files the game loads (assets/special/) and a manifest the game reads.

    python3 catch-the-wolf/tools/build-special.py

Per sheep it writes, at half size and trimmed to each layer's own box:
    assets/special/<id>/base.png, <layer>.png ...   the layers, drawn in the manifest's order
    assets/special/<id>/icon.png                    the finished sheep, for the shop and menus
and one assets/special/manifest.json. Placements are in a 512px canvas (the masters' 1024
halved); the game maps that canvas to its own sheep units with `unit` and `origin`.

Everything the masters' asset_manifest.json says (name, colours, shop text) is carried over.
The movement of each layer is set below by the layer's file name.
"""
import json, re, shutil, sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'art' / 'special'
OUT = ROOT / 'assets' / 'special'
SCALE = 0.5                      # stored px per master px
BASE_TOP, BASE_H = 126, 772      # the masters' registered base sheep
UNIT_H = 128.0                   # the game's white sheep is 128 units tall (top at -69.5)
TOP_UNIT = -69.5
ICON_H = 320

# What each layer does (see art/special/asset_manifest.json "movement"). types: bob, sway, flap, squish.
# pivot: 'inner' (the edge nearest the sheep's centre line), 'bottom', or 'center'.
MOTION = {
    'head_highland_fringe':       {'type': 'bob', 'amp': 1.3, 'speed': 2.4},
    'head_highland_horns_left':   {'type': 'sway', 'amp': 0.04, 'speed': 2.0, 'pivot': 'inner'},
    'head_highland_horns_right':  {'type': 'sway', 'amp': 0.04, 'speed': 2.0, 'pivot': 'inner'},
    'head_fluff_crown':           {'type': 'squish', 'amp': 0.05, 'speed': 2.6},
    'behind_space_rim':           {'type': 'bob', 'amp': 0.8, 'speed': 2.0},
    'head_pop_hair':              {'type': 'sway', 'amp': 0.05, 'speed': 2.2, 'pivot': 'bottom'},
    'behind_dragon_wings_left':   {'type': 'flap', 'amp': 0.2, 'speed': 5.5},
    'behind_dragon_wings_right':  {'type': 'flap', 'amp': 0.2, 'speed': 5.5},
    'head_detective_hat':         {'type': 'bob', 'amp': 0.8, 'speed': 2.2},
    'behind_bee_wings_left':      {'type': 'flap', 'amp': 0.3, 'speed': 24},
    'behind_bee_wings_right':     {'type': 'flap', 'amp': 0.3, 'speed': 24},
    'head_bee_antennae_left':     {'type': 'sway', 'amp': 0.14, 'speed': 4.5, 'pivot': 'bottom'},
    'head_bee_antennae_right':    {'type': 'sway', 'amp': 0.14, 'speed': 4.5, 'pivot': 'bottom'},
    'head_berry_leaves':          {'type': 'sway', 'amp': 0.05, 'speed': 2.0, 'pivot': 'bottom'},
    'head_unicorn_mane':          {'type': 'sway', 'amp': 0.04, 'speed': 2.2, 'pivot': 'bottom'},
    'behind_axolotl_gills_left':  {'type': 'flap', 'amp': 0.1, 'speed': 3.2},
    'behind_axolotl_gills_right': {'type': 'flap', 'amp': 0.1, 'speed': 3.2},
    'head_wizard_hat':            {'type': 'bob', 'amp': 0.8, 'speed': 2.0},
}


def slug(name):
    return re.sub(r'[^a-z0-9]+', '-', name.lower()).strip('-')


def trimmed(im):
    box = im.getchannel('A').getbbox()
    return box, im.crop(box)


def save_small(im, path):
    w, h = max(1, round(im.width * SCALE)), max(1, round(im.height * SCALE))
    im.resize((w, h), Image.LANCZOS).save(path, optimize=True)
    return w, h


def main():
    man = json.load(open(SRC / 'asset_manifest.json'))
    if OUT.exists():
        shutil.rmtree(OUT)
    OUT.mkdir(parents=True)
    out = {
        'canvas': round(1024 * SCALE),
        'origin': {'x': round(512 * SCALE, 2), 'y': round(BASE_TOP * SCALE, 2), 'yUnit': TOP_UNIT},
        'unit': round(UNIT_H / (BASE_H * SCALE), 5),     # sheep units per stored px
        'sheep': {},
    }
    for s in man['sheep']:
        sid, folder = slug(s['name']), SRC / s['folder']
        dest = OUT / sid
        dest.mkdir()
        layers = []

        def add(stem, role, file_stem=None):
            im = Image.open(folder / f'{stem}.png').convert('RGBA')
            box, crop = trimmed(im)
            w, h = save_small(crop, dest / f'{stem}.png')
            entry = {'file': f'{stem}.png', 'role': role,
                     'x': round(box[0] * SCALE, 2), 'y': round(box[1] * SCALE, 2),
                     'w': round((box[2] - box[0]) * SCALE, 2), 'h': round((box[3] - box[1]) * SCALE, 2)}
            if stem in MOTION:
                entry['motion'] = MOTION[stem]
            return entry

        # draw order: behind pieces, then the base, then head/body pieces, as the masters ask
        behind = [f for l in s['layers'] if l['order'].startswith('below') for f in l['alphaSourceFiles']]
        above = [f for l in s['layers'] if not l['order'].startswith('below') for f in l['alphaSourceFiles']]
        for f in behind:
            layers.append(add(Path(f).stem, 'behind'))
        base = add('base_alpha', 'base')
        for f in above:
            stem = Path(f).stem
            layers.append(add(stem, 'body' if stem.startswith('body_') else 'head'))

        # the finished sheep, trimmed, for the shop and menus
        comp = Image.new('RGBA', (1024, 1024), (0, 0, 0, 0))
        for f in behind:
            comp.alpha_composite(Image.open(folder / f).convert('RGBA'))
        comp.alpha_composite(Image.open(folder / 'base_alpha.png').convert('RGBA'))
        for f in above:
            comp.alpha_composite(Image.open(folder / f).convert('RGBA'))
        _, icon = trimmed(comp)
        icon = icon.resize((round(icon.width * ICON_H / icon.height), ICON_H), Image.LANCZOS)
        icon.save(dest / 'icon.png', optimize=True)

        out['sheep'][sid] = {
            'name': s['name'], 'folder': s['folder'],
            'woolHex': s['mainWoolColour'], 'colours': s.get('otherColours', {}),
            'description': s['shopDescription'], 'movement': s.get('movement', ''),
            'icon': {'file': 'icon.png', 'w': icon.width, 'h': icon.height},
            'base': base, 'behind': [l for l in layers if l['role'] == 'behind'],
            'over': [l for l in layers if l['role'] != 'behind'],
        }
        print(f"{sid:22s} base {base['w']}x{base['h']}  {len(layers)} layers")
    json.dump(out, open(OUT / 'manifest.json', 'w'), indent=1)
    total = sum(p.stat().st_size for p in OUT.rglob('*.png'))
    print(f'wrote {OUT.relative_to(ROOT.parent)}: {total // 1024} KB of PNGs')


if __name__ == '__main__':
    sys.exit(main())
