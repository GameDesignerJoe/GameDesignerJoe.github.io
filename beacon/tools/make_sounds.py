"""Sounds for Welcome to Second Spring.

Pulls the "Beacon - Sounds & Soundscapes" Google Sheet, makes takes with ElevenLabs, checks them,
and finishes the takes you keep into small looping game files.

Run from the beacon folder:
    python tools/make_sounds.py          starts the audition page: http://localhost:8790/tools/sounds.html
    python tools/make_sounds.py make     pulls the sheet and makes every changed row (no page)
    python tools/make_sounds.py finish   re-finishes every kept take (after changing a Level or bitrate in Settings)

Needs ffmpeg on the PATH and numpy (both already used by analyze_songs.py).

The ElevenLabs key is looked for, in order: the ELEVENLABS_API_KEY environment variable, beacon/.env, the repo's
.env, the repo's .mcp.json. It is never printed, written anywhere, or sent anywhere but ElevenLabs.

Files:
    audio/takes/<id>/<hash>_<n>.mp3   every take made (not committed: audio/takes/ is in .gitignore)
    audio/takes/index.json            what each take was made from, and what the checks found
    audio/<id>.ogg                    the finished, kept sound the game plays
    audio/sounds.json                 what the game reads: every finished sound plus the Layers tab

Library: set "library" on the Settings tab to a folder of recorded sounds (the Sonniss GDC bundles, say). The audition
page can then search it by file name, hear any file from any point, and add a stretch of it to a row as a take, which
is kept and finished exactly like an ElevenLabs take. Nothing from the library is copied anywhere until you add it.
"""
import csv, hashlib, io, json, os, re, shutil, subprocess, sys, tempfile, threading, time, traceback, urllib.error, urllib.request
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

import numpy as np

SHEET_ID = '1_2hnd2Ly_Q4WGAmKGgsS0Umuz-kwhXrjFd6mXey-rq0'
TABS = {'sounds': 0, 'layers': 1, 'settings': 2, 'placed': 4}   # the tabs' gid numbers
PORT = 8790
SR = 44100
API = 'https://api.elevenlabs.io'

BEACON = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
REPO = os.path.dirname(BEACON)
AUDIO = os.path.join(BEACON, 'audio')
TAKES = os.path.join(AUDIO, 'takes')
INDEX = os.path.join(TAKES, 'index.json')
MANIFEST = os.path.join(AUDIO, 'sounds.json')
SHEET_URL = f'https://docs.google.com/spreadsheets/d/{SHEET_ID}/edit'

DEFAULTS = {'bed_suffix': 'continuous ambience, no music, no melody, no tonal hum, no voices, no distinct close events',
            'oneshot_suffix': 'single isolated sound, natural, no music, no voices, clean silence before and after',
            'takes': '2', 'influence': '0.4', 'model': 'eleven_text_to_sound_v3',
            'level_bed': '-24', 'level_point': '-24', 'level_oneshot': '-20', 'bitrate_stereo': '64', 'bitrate_mono': '48',
            'lowcut': '120', 'library': ''}
AUDIO_EXT = ('.wav', '.flac', '.mp3', '.ogg', '.aif', '.aiff')
COUNTRIES = {'grass', 'park', 'hills', 'lakeside', 'pine', 'snow', 'birch', 'evergreen', 'heath', 'aspen', 'meadow',
             'spruce', 'reeds', 'marsh', 'thicket', 'wild', 'belt', 'lake', 'reed', 'cedar'}   # the game calls lakeside lake, reeds reed, evergreen cedar; both work
TIMES = {'day', 'dawn', 'dusk', 'night', 'any'}
WEATHERS = {'clear', 'overcast', 'rain', 'fog', 'any'}

LOCK = threading.Lock()
JOB = {'busy': False, 'msg': '', 'done': 0, 'total': 0, 'errors': []}
STATE = {'rows': [], 'layers': [], 'placed': [], 'settings': dict(DEFAULTS), 'warnings': [], 'pulled': None}
WRITEBACK = os.path.join(TAKES, 'writeback.json')        # the sheet's write-back address and token: on this computer only
PENDING = os.path.join(TAKES, 'sheet_pending.json')      # edits made in the editor that have not reached the sheet yet


# ---------------------------------------------------------------- small helpers

def say(*a):
    print(*a, flush=True)

def load_json(path, empty):
    try:
        with open(path, encoding='utf-8') as f: return json.load(f)
    except (OSError, ValueError): return empty

def trailer_text(T):
    """trailer.json as people read it: the top level and each shot on their own lines, every key, beat and camera on one line each."""
    one = lambda v: json.dumps(v, ensure_ascii=False, separators=(', ', ': '))
    out = ['{']
    keys = [k for k in T if k != 'shots']
    for k in keys:
        v = T[k]
        if isinstance(v, dict) and len(one(v)) > 100:
            out.append(f'  {json.dumps(k)}: {{')
            sub = list(v.keys())
            out += [f'    {json.dumps(q)}: {one(v[q])}' + (',' if n < len(sub) - 1 else '') for n, q in enumerate(sub)]
            out.append('  },')
        else:
            out.append(f'  {json.dumps(k)}: {one(v)},')
    out.append('  "shots": [')
    for i, sh in enumerate(T['shots']):
        out.append('    {')
        sk = list(sh.keys())
        for j, k in enumerate(sk):
            end = ',' if j < len(sk) - 1 else ''
            v = sh[k]
            if isinstance(v, list) and v and isinstance(v[0], dict):
                out.append(f'      {json.dumps(k)}: [')
                out += [f'        {one(x)}' + (',' if n < len(v) - 1 else '') for n, x in enumerate(v)]
                out.append('      ]' + end)
            else:
                out.append(f'      {json.dumps(k)}: {one(v)}{end}')
        out.append('    }' + (',' if i < len(T['shots']) - 1 else ''))
    out.append('  ]')
    out.append('}')
    return '\n'.join(out) + '\n'


def save_json(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    tmp = path + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f: json.dump(data, f, indent=1, ensure_ascii=False)
    os.replace(tmp, path)

def num(v, default=None):
    try: return float(str(v).strip())
    except (TypeError, ValueError): return default

def yes(v, default=False):
    v = str(v or '').strip().lower()
    return default if not v else v in ('y', 'yes', 'true', '1', 'x')

def need_ffmpeg():
    if not shutil.which('ffmpeg'):
        sys.exit('ffmpeg is not on the PATH. In PowerShell:  winget install ffmpeg   then open a new terminal.')


# ---------------------------------------------------------------- the key (never printed)

def find_key():
    k = os.environ.get('ELEVENLABS_API_KEY', '').strip()
    if k: return k, 'the ELEVENLABS_API_KEY environment variable'
    for path in (os.path.join(BEACON, '.env'), os.path.join(REPO, '.env')):
        try:
            for line in open(path, encoding='utf-8'):
                m = re.match(r'\s*(?:export\s+)?([A-Za-z0-9_]*ELEVEN[A-Za-z0-9_]*KEY[A-Za-z0-9_]*)\s*=\s*(.+?)\s*$', line, re.I)
                if m: return m.group(2).strip('\'"'), os.path.relpath(path, REPO)
        except OSError: pass
    try:
        found = []
        def walk(o):
            if isinstance(o, dict):
                for kk, vv in o.items():
                    if isinstance(vv, str) and vv.strip() and ('ELEVEN' in kk.upper() and 'KEY' in kk.upper() or kk.lower() == 'xi-api-key'):
                        found.append(vv.strip())
                    else: walk(vv)
            elif isinstance(o, list):
                for vv in o: walk(vv)
        walk(json.load(open(os.path.join(REPO, '.mcp.json'), encoding='utf-8')))
        if found: return found[0], '.mcp.json'
    except (OSError, ValueError): pass
    return None, None


# ---------------------------------------------------------------- the sheet

def fetch_tab(gid, optional=False):
    url = f'https://docs.google.com/spreadsheets/d/{SHEET_ID}/export?format=csv&gid={gid}'
    try:
        with urllib.request.urlopen(url, timeout=30) as r:
            text = r.read().decode('utf-8-sig')
    except urllib.error.HTTPError:
        if optional: return []
        raise
    if text.lstrip().startswith('<'):
        raise RuntimeError('The sheet could not be read. In the sheet: Share > General access > "Anyone with the link" > Viewer.')
    rows = list(csv.reader(io.StringIO(text)))
    if not rows: return []
    head = [h.strip().lower() for h in rows[0]]
    return [{head[i]: (r[i].strip() if i < len(r) else '') for i in range(len(head))} for r in rows[1:] if any(c.strip() for c in r)]

def parse_where(text, warn, layer):
    terms = []
    for raw in [t.strip().lower() for t in (text or 'everywhere').split('&') if t.strip()]:
        m = re.match(r'^(.+?)\s+(-?\d+(?:\.\d+)?)\s*-\s*(-?\d+(?:\.\d+)?)$', raw)
        if m:
            name, a, b = m.group(1).strip(), float(m.group(2)), float(m.group(3))
            if name == 'water': terms.append({'t': 'water', 'full': a, 'gone': b})
            elif name in ('paved road', 'dirt road', 'road'):
                terms.append({'t': 'road', 'surface': name.split()[0] if ' ' in name else 'any', 'full': a, 'gone': b})
            elif name == 'height': terms.append({'t': 'height', 'from': a, 'to': b})
            elif name.startswith('near '): terms.append({'t': 'near', 'kind': name[5:].strip(), 'full': a, 'gone': b})
            else: warn.append(f'Layer {layer}: "{raw}" is not a distance I know (water, paved road, dirt road, height, near …).')
        elif raw.startswith('in '): terms.append({'t': 'district', 'name': raw[3:].strip()})   # a district drawn in the map editor: "in pinewood"
        elif raw in ('under trees', 'canopy'): terms.append({'t': 'canopy'})
        elif raw in ('open sky', 'open'): terms.append({'t': 'open'})
        elif raw in ('everywhere', 'any', 'all'): terms.append({'t': 'all'})
        elif raw in COUNTRIES: terms.append({'t': 'country', 'name': raw})
        else:
            terms.append({'t': 'country', 'name': raw})
            warn.append(f'Layer {layer}: "{raw}" is not one of the country types I know; kept as a country name.')
    return terms

def listify(text, allowed, warn, what):
    out = [t.strip().lower() for t in (text or 'any').split(',') if t.strip()] or ['any']
    for t in out:
        if t not in allowed: warn.append(f'{what}: "{t}" is not one of {", ".join(sorted(allowed))}.')
    return out

def row_hash(r):
    return hashlib.sha1(json.dumps([r['full_prompt'], r['seconds'], r['loop'], r['influence'], r['model']]).encode()).hexdigest()[:8]

def pull():
    warn = []
    settings = dict(DEFAULTS)
    for s in fetch_tab(TABS['settings']):
        if s.get('setting'): settings[s['setting'].strip()] = s.get('value', '').strip()
    rows, seen = [], set()
    for s in fetch_tab(TABS['sounds']):
        rid = s.get('id', '').strip()
        if not rid: continue
        if not re.match(r'^[a-z0-9_]+$', rid): warn.append(f'Sound "{rid}": IDs should be lowercase letters, numbers and _ only.'); continue
        if rid in seen: warn.append(f'Sound "{rid}" is on the Sounds tab twice; the first row is used.'); continue
        seen.add(rid)
        typ = (s.get('type') or 'bed').strip().lower()
        if typ not in ('bed', 'point', 'oneshot'): warn.append(f'Sound "{rid}": type "{typ}" should be bed, point or oneshot.'); typ = 'bed'
        suffix = settings['oneshot_suffix'] if typ == 'oneshot' else settings['bed_suffix']
        prompt = s.get('prompt', '').strip()
        r = {'id': rid, 'type': typ, 'prompt': prompt,
             'full_prompt': (prompt.rstrip('. ') + ', ' + suffix) if suffix else prompt,
             'seconds': num(s.get('seconds')), 'loop': yes(s.get('loop'), typ != 'oneshot'),
             'takes': int(num(s.get('takes'), num(settings['takes'], 2))),
             'influence': num(s.get('influence'), num(settings['influence'], .4)),
             'model': (s.get('model') or settings['model']).strip(),
             'level': num(s.get('level')), 'go': yes(s.get('go'), True), 'notes': s.get('notes', '')}
        if r['seconds'] is not None and not (.5 <= r['seconds'] <= 30):
            warn.append(f'Sound "{rid}": Seconds must be between 0.5 and 30.'); r['seconds'] = max(.5, min(30, r['seconds']))
        if not prompt: warn.append(f'Sound "{rid}" has no prompt.')
        r['hash'] = row_hash(r)
        rows.append(r)
    pend = load_json(PENDING, {})
    layer_rows = merge_rows(fetch_tab(TABS['layers']), 'layer', pend.get('Layers', {}))
    placed_rows = merge_rows(fetch_tab(TABS['placed'], optional=True), 'place', pend.get('Placed', {}))
    layers = [L for L in (layer_from_row(s, seen, warn) for s in layer_rows) if L]
    placed = [P for P in (placed_from_row(s, seen, warn) for s in placed_rows) if P]
    with LOCK:
        STATE.update(rows=rows, layers=layers, placed=placed, settings=settings, warnings=warn, pulled=time.strftime('%H:%M:%S'))
        write_manifest()
    try: lib_scan(force=True)
    except Exception as e: warn.append(f'Library: {e}')
    for w in warn: say('  ! ' + w)
    say(f'Pulled the sheet: {len(rows)} sounds, {len(layers)} layers, {len(placed)} placed sounds.')
    if pend: threading.Thread(target=flush_pending, daemon=True).start()

def merge_rows(rows, key, pending):
    """The sheet's rows with any edits that have not reached it yet laid over them (None = deleted)."""
    out, seen = [], set()
    for s in rows:
        k = s.get(key, '').strip(); seen.add(k)
        if k in pending:
            if pending[k] is None: continue
            s = {**s, **{h.lower(): str(v) for h, v in pending[k].items()}}
        out.append(s)
    for k, v in pending.items():
        if k not in seen and v is not None: out.append({key: k, **{h.lower(): str(x) for h, x in v.items()}})
    return out

def layer_from_row(s, seen, warn):
    name = s.get('layer', '').strip()
    if not name: return None
    if True:
        kind = (s.get('kind') or 'bed').strip().lower()
        if kind not in ('bed', 'scatter', 'point'): warn.append(f'Layer {name}: kind "{kind}" should be bed, scatter or point.'); kind = 'bed'
        snd = [x.strip() for x in s.get('sounds', '').split(',') if x.strip()]
        for x in snd:
            if x not in seen: warn.append(f'Layer {name}: sound "{x}" is not on the Sounds tab.')
        layer = {'name': name, 'kind': kind, 'sounds': snd, 'where': s.get('where', ''), '_row': dict(s),
                 'terms': parse_where(s.get('where'), warn, name),
                 'volume': num(s.get('volume (db)', s.get('volume')), 0),
                 'when': listify(s.get('when'), TIMES, warn, f'Layer {name} When'),
                 'weather': listify(s.get('weather'), WEATHERS, warn, f'Layer {name} Weather'),
                 'every': num(s.get('every (s)', s.get('every'))), 'notes': s.get('notes', '')}
        if kind == 'scatter' and not layer['every']: warn.append(f'Layer {name}: a scatter layer needs Every (s).'); layer['every'] = 10
        if kind == 'point' and not any(t['t'] == 'near' for t in layer['terms']):
            warn.append(f'Layer {name}: a point layer needs a "near <kind> a-b" in Where, to know what to sit on.')
        return layer

def placed_from_row(s, seen, warn):
    """A sound put down by hand in the map editor (the Placed tab): it plays from that spot, louder as he nears it."""
    name = s.get('place', '').strip()
    if not name: return None
    snd = s.get('sound', '').strip()
    if snd and snd not in seen: warn.append(f'Placed {name}: sound "{snd}" is not on the Sounds tab.')
    x, z = num(s.get('x')), num(s.get('z'))
    if x is None or z is None: warn.append(f'Placed {name}: needs an X and a Z.'); return None
    return {'name': name, 'sound': snd, 'x': x, 'z': z, '_row': dict(s), 'full': num(s.get('full'), 4), 'gone': num(s.get('gone'), 40),
            'volume': num(s.get('volume (db)', s.get('volume')), -6),
            'when': listify(s.get('when'), TIMES, warn, f'Placed {name} When'), 'weather': listify(s.get('weather'), WEATHERS, warn, f'Placed {name} Weather'),
            'notes': s.get('notes', '')}


# ---------------------------------------------------------------- writing back to the sheet (editor changes)
# The sheet can only be read by link; writing goes through a small Google Apps Script web app attached to it
# (tools/sheet_writeback.gs, set up once from the editor's Sound tab). Until it is set up, or while it can't be
# reached, edits are kept in audio/takes/sheet_pending.json, laid over every pull, and sent when it can.

def writeback_cfg():
    c = load_json(WRITEBACK, {})
    if not c.get('token'):
        c['token'] = hashlib.sha1(os.urandom(32)).hexdigest(); save_json(WRITEBACK, c)
    return c

def writeback_script():
    src = open(os.path.join(os.path.dirname(__file__), 'sheet_writeback.gs'), encoding='utf-8').read()
    return src.replace('PUT-TOKEN-HERE', writeback_cfg()['token'])

def sheet_post(body):
    c = writeback_cfg()
    if not c.get('url'): raise RuntimeError('write-back is not set up yet')
    req = urllib.request.Request(c['url'], data=json.dumps({**body, 'token': c['token']}).encode(), method='POST',
                                 headers={'Content-Type': 'text/plain;charset=utf-8'})
    with urllib.request.urlopen(req, timeout=30) as r: out = r.read().decode('utf-8', 'replace')
    try: d = json.loads(out)
    except ValueError: raise RuntimeError('the script answered with something that is not JSON (is it deployed as "Anyone"?)')
    if not d.get('ok'): raise RuntimeError(d.get('error') or 'the script said no')
    return d

def flush_pending():
    """Send every edit still waiting to the sheet. Returns how many are left."""
    with LOCK: pend = load_json(PENDING, {})
    for tab, rows in list(pend.items()):
        for key, row in list(rows.items()):
            try: sheet_post({'tab': tab, 'key': key, 'row': row or {}, 'delete': row is None})
            except Exception as e: say(f'  sheet: not written yet ({e})'); return sum(len(v) for v in pend.values())
            with LOCK:
                cur = load_json(PENDING, {})
                if cur.get(tab, {}).get(key, '∅') == row: del cur[tab][key]
                if tab in cur and not cur[tab]: del cur[tab]
                save_json(PENDING, cur); pend = cur
    return 0

def edit(tab, key, row, delete=False):
    """An edit from the editor: applied here at once (game and manifest), then sent to the sheet."""
    tab = {'layers': 'Layers', 'placed': 'Placed'}[tab]
    with LOCK:
        pend = load_json(PENDING, {}); t = pend.setdefault(tab, {})
        t[key] = None if delete else {**(t.get(key) or {}), **row}
        save_json(PENDING, pend)
        warn = []; seen = {r['id'] for r in STATE['rows']}
        if tab == 'Layers':
            cur = next((L for L in STATE['layers'] if L['name'] == key), None)
            base = dict(cur['_row']) if cur and cur.get('_row') else {'layer': key}
            if delete: STATE['layers'] = [L for L in STATE['layers'] if L['name'] != key]
            else:
                L = layer_from_row({**base, **{h.lower(): str(v) for h, v in row.items()}}, seen, warn)
                STATE['layers'] = [L if x['name'] == key else x for x in STATE['layers']] if cur else STATE['layers'] + [L]
        else:
            cur = next((P for P in STATE['placed'] if P['name'] == key), None)
            base = dict(cur['_row']) if cur and cur.get('_row') else {'place': key}
            if delete: STATE['placed'] = [P for P in STATE['placed'] if P['name'] != key]
            else:
                P = placed_from_row({**base, **{h.lower(): str(v) for h, v in row.items()}}, seen, warn)
                if P: STATE['placed'] = [P if x['name'] == key else x for x in STATE['placed']] if cur else STATE['placed'] + [P]
        STATE['warnings'] = [w for w in STATE['warnings'] if key not in w] + warn
        write_manifest()
    left = flush_pending()
    return 'saved to the sheet' if not left else ('kept here; the sheet gets it once write-back is set up' if not writeback_cfg().get('url') else 'kept here; the sheet could not be reached, will retry')


# ---------------------------------------------------------------- ElevenLabs

def api(path, body=None, key=None, timeout=180):
    req = urllib.request.Request(API + path, method='POST' if body is not None else 'GET',
                                 data=json.dumps(body).encode() if body is not None else None,
                                 headers={'xi-api-key': key, 'Content-Type': 'application/json', 'Accept': '*/*'})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r: return r.read()
    except urllib.error.HTTPError as e:
        detail = e.read().decode('utf-8', 'replace')[:400]
        try:
            d = json.loads(detail).get('detail'); detail = d.get('message', d) if isinstance(d, dict) else d
        except (ValueError, AttributeError): pass
        raise RuntimeError(f'ElevenLabs said {e.code}: {detail}')

def credits():
    key, _ = find_key()
    if not key: return None
    try:
        d = json.loads(api('/v1/user/subscription', key=key, timeout=15))
        return {'left': d.get('character_limit', 0) - d.get('character_count', 0), 'limit': d.get('character_limit')}
    except Exception: return None

def cost(r):
    return int(round(40 * r['seconds'])) if r['seconds'] else 200

def make_take(r, key):
    body = {'text': r['full_prompt'], 'model_id': r['model'], 'prompt_influence': r['influence']}
    if r['seconds']: body['duration_seconds'] = r['seconds']
    if r['loop']: body['loop'] = True
    audio = api('/v1/sound-generation?output_format=mp3_44100_192', body, key)
    folder = os.path.join(TAKES, r['id']); os.makedirs(folder, exist_ok=True)
    n = 1
    while os.path.exists(os.path.join(folder, f"{r['hash']}_{n}.mp3")): n += 1
    name = f"{r['hash']}_{n}.mp3"
    with open(os.path.join(folder, name), 'wb') as f: f.write(audio)
    qa = check(os.path.join(folder, name), r)
    with LOCK:
        idx = load_json(INDEX, {})
        idx.setdefault(r['id'], {})[name] = {'hash': r['hash'], 'prompt': r['full_prompt'], 'seconds': r['seconds'], 'loop': r['loop'],
                                             'model': r['model'], 'made': time.strftime('%Y-%m-%d %H:%M'), 'qa': qa}
        save_json(INDEX, idx)
    return name


# ---------------------------------------------------------------- audio: read, check, finish

def decode(path, ch=2):
    out = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', str(ch), '-ar', str(SR), '-'],
                         capture_output=True, check=True).stdout
    return np.frombuffer(out, np.float32).reshape(-1, ch).copy()

def db(x): return 20 * np.log10(max(float(x), 1e-9))

def check(path, r):
    """Plain-language flags for the audition page. Rough, not gospel: they sort the takes, your ears decide."""
    x = decode(path); m = x.mean(1); flags = []
    peak = float(np.abs(x).max())
    if peak >= .989: flags.append('clips (too loud at the source)')
    if r['type'] != 'oneshot' and r['loop']:
        w = int(.05 * SR)
        a, b = np.sqrt((m[:w] ** 2).mean()), np.sqrt((m[-w:] ** 2).mean())
        if abs(db(a) - db(b)) > 6: flags.append(f'seam: the end is {abs(db(a) - db(b)):.0f} dB {"louder" if b > a else "quieter"} than the start (smoothed when kept)')
        jump = float(np.abs(x[0] - x[-1]).max())
        if jump > max(.05, 2 * np.percentile(np.abs(np.diff(m)), 99)): flags.append('seam: may click where it loops')
    if r['type'] != 'oneshot' and len(m) > 8192:
        n = 8192; win = np.hanning(n)
        frames = [m[i:i + n] * win for i in range(0, len(m) - n, n // 2)]
        spec = np.mean([np.abs(np.fft.rfft(f)) for f in frames], 0) + 1e-9
        f = np.fft.rfftfreq(n, 1 / SR); band = (f > 80) & (f < 4000)
        logs = 20 * np.log10(spec)
        k = 41; pad = np.pad(logs, k, mode='edge')
        local = np.array([np.median(pad[i:i + 2 * k + 1]) for i in range(len(logs))])
        prom = np.where(band, logs - local, 0)
        i = int(np.argmax(prom))
        if prom[i] > 18: flags.append(f'tonal: a steady note near {f[i]:.0f} Hz (may fight the songs)')
        p = spec ** 2; low = p[(f > 20) & (f < 300)].sum() / (p[(f >= 1000) & (f < 8000)].sum() + 1e-12)
        if low > 6: flags.append(f'rumble: {low:.0f}x more low end than detail, can read as distant traffic')
    if r['type'] == 'oneshot':
        quiet = np.where(np.abs(m) > 10 ** (-45 / 20))[0]
        if len(quiet) and quiet[0] / SR > .4: flags.append(f'starts late ({quiet[0] / SR:.1f} s of silence first; trimmed when kept)')
    return {'flags': flags, 'peak_db': round(db(peak), 1), 'seconds': round(len(m) / SR, 2)}

def lufs(wav):
    p = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', wav, '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True)
    m = re.findall(r'I:\s+(-?[\d.]+) LUFS', p.stderr)
    return float(m[-1]) if m else None

def write_wav(path, x):
    pcm = (np.clip(x, -1, 1) * 32767).astype('<i2')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', str(x.shape[1]), '-i', '-', path],
                   input=pcm.tobytes(), check=True)

def finish(rid, take):
    """Turn a kept take into audio/<id>.ogg: seamless loop or trimmed one-shot, set to the Settings loudness, Ogg Opus."""
    with LOCK:
        r = next((x for x in STATE['rows'] if x['id'] == rid), None); settings = dict(STATE['settings'])
        meta = load_json(INDEX, {}).get(rid, {}).get(take, {})
    if not r: raise RuntimeError(f'"{rid}" is not on the Sounds tab (pull the sheet?).')
    src = os.path.join(TAKES, rid, take)
    stereo = r['type'] == 'bed'
    x = decode(src, 2 if stereo else 1)
    if r['type'] == 'oneshot' or not r['loop']:
        e = np.abs(x).max(1); on = np.where(e > 10 ** (-50 / 20))[0]
        if len(on):
            a = max(0, on[0] - int(.01 * SR)); b = min(len(x), on[-1] + int(.15 * SR)); x = x[a:b]
        f = min(len(x), int(.03 * SR)); x[-f:] *= np.linspace(1, 0, f)[:, None]
    else:
        # Fold the last stretch over the start with an equal-power crossfade, so the end flows straight into the beginning.
        xf = min(int(.75 * SR), len(x) // 6)
        t = np.linspace(0, np.pi / 2, xf)[:, None]
        head = x[:xf] * np.sin(t) + x[-xf:] * np.cos(t)
        x = np.concatenate([head, x[xf:-xf]])
    level = r['level'] if r['level'] is not None else num(settings.get('level_' + r['type']), -24)
    tmp = tempfile.mkdtemp()
    try:
        wav = os.path.join(tmp, 'a.wav'); write_wav(wav, x)
        cut0 = num(settings.get('lowcut'), 0) if r['type'] != 'oneshot' else 0
        if cut0:                                          # measure what will actually ship: after the low cut
            w2 = os.path.join(tmp, 'b.wav')
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-af', f'highpass=f={cut0:g}:poles=2', w2], check=True)
            measured = lufs(w2)
        else: measured = lufs(wav)
        gain = (level - measured) if measured is not None and measured > -70 else 0
        peak = db(np.abs(x).max())
        if peak + gain > -1: gain = -1 - peak            # never push the loudest moment past -1 dB
        kbps = num(settings.get('bitrate_stereo' if stereo else 'bitrate_mono'), 64 if stereo else 48)
        os.makedirs(AUDIO, exist_ok=True)
        out = os.path.join(AUDIO, rid + '.ogg')
        cut = num(settings.get('lowcut'), 0) if r['type'] != 'oneshot' else 0
        af = (f'highpass=f={cut:g}:poles=2,' if cut else '') + f'volume={gain:.2f}dB'
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-af', af, '-c:a', 'libopus',
                        '-b:a', f'{int(kbps)}k', '-ac', '2' if stereo else '1', out], check=True)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    with LOCK:
        man = load_json(MANIFEST, {})
        man.setdefault('sounds', {})[rid] = {'file': f'audio/{rid}.ogg', 'type': r['type'], 'loop': r['loop'] and r['type'] != 'oneshot',
                                             'seconds': round(len(x) / SR, 2), 'take': take, 'hash': meta.get('hash', ''),
                                             'lufs': level, 'kept': time.strftime('%Y-%m-%d %H:%M')}
        save_json(MANIFEST, man)
        write_manifest()
    say(f'Kept {rid} ({take}) -> audio/{rid}.ogg')

def write_manifest():
    """audio/sounds.json: finished sounds plus the Layers tab, which is all the game needs. Call with LOCK held."""
    man = load_json(MANIFEST, {})
    man['sounds'] = man.get('sounds', {})
    if STATE['pulled']:
        live = {r['id']: r['hash'] for r in STATE['rows']}
        for rid, s in man['sounds'].items(): s['stale'] = rid in live and s.get('hash') != live[rid]
        man['layers'] = [{k: v for k, v in L.items() if k not in ('notes', '_row')} for L in STATE['layers']]
        man['placed'] = [{k: v for k, v in P.items() if k not in ('notes', '_row')} for P in STATE['placed']]
    man['version'] = int(time.time())
    save_json(MANIFEST, man)


# ---------------------------------------------------------------- the library (recorded sounds on this computer)

LIB = {'root': None, 'files': [], 'df': {}, 'sugg': {}}
LIB_CACHE = os.path.join(TAKES, 'library_index.json')

def lib_root():
    p = os.path.expandvars(os.path.expanduser(STATE['settings'].get('library', '').strip().strip('"')))
    return p if p and os.path.isdir(p) else None

# Words in a prompt that say nothing about which file to pick.
STOP = set("""a an and the of in on at to by with from for into onto over under near nearby around all now then
    between some few several single one two three each its it is are as or very little bit soft softly gentle gently
    calm quiet small big tall slow slowly occasional occasionally steady steadily faint light bright crisp clean close
    sound sounds recording field miked detail detailed background music voices no not only first after before
    short long hear heard you we like time when while every overhead high low dry against through together across
    toward towards along beside behind""".split())

# A prompt word -> the words sound libraries use for it (UCS category codes included: AMBForst, WATRLap, INSCCrkt...).
SYN = {
    'bird': ['bird', 'birds', 'birdsong', 'songbird', 'chirp', 'tweet', 'warbler', 'finch', 'sparrow', 'robin', 'thrush', 'wren'],
    'chirp': ['chirp', 'tweet', 'bird'], 'twitter': ['twitter', 'chirp', 'bird'], 'songbird': ['songbird', 'bird', 'birdsong'],
    'insect': ['insect', 'insc', 'bug', 'bee', 'fly', 'flies', 'buzz', 'cicada'], 'buzz': ['buzz', 'insect', 'bee', 'fly'],
    'cricket': ['cricket', 'crkt', 'insect', 'katydid'], 'grasshopper': ['grasshopper', 'cricket', 'insect'],
    'pine': ['pine', 'conifer', 'fir', 'spruce', 'forest', 'forst'], 'needle': ['needle', 'pine', 'forest'],
    'forest': ['forest', 'forst', 'wood', 'woods', 'woodland'], 'tree': ['tree', 'forest', 'wood'],
    'meadow': ['meadow', 'field', 'grass', 'grassland', 'prairie', 'countryside', 'rural'], 'grass': ['grass', 'meadow', 'field'],
    'lake': ['lake', 'pond', 'water', 'watr', 'shore', 'lap'], 'shore': ['shore', 'lake', 'beach', 'lap', 'water'],
    'wave': ['wave', 'lap', 'lapping', 'water', 'watr', 'shore'], 'lapping': ['lap', 'lapping', 'wave', 'water', 'watr'],
    'splash': ['splash', 'water', 'watr', 'drip'], 'water': ['water', 'watr', 'lake', 'pond', 'stream'],
    'reed': ['reed', 'reeds', 'marsh', 'wetland', 'swamp'], 'boardwalk': ['dock', 'pier', 'jetty', 'boardwalk'],
    'duck': ['duck', 'mallard', 'waterfowl'], 'frog': ['frog', 'frogs', 'toad', 'amphibian'],
    'rain': ['rain', 'rainfall', 'shower', 'drizzle'], 'raindrop': ['raindrop', 'rain', 'drip'], 'drip': ['drip', 'dripping', 'droplet'],
    'leaf': ['leaf', 'leaves', 'foliage', 'rustle'], 'leave': ['leaves', 'leaf', 'foliage'], 'rustle': ['rustle', 'rustling', 'foliage', 'leaves'],
    'woodpecker': ['woodpecker', 'peck', 'drum'], 'owl': ['owl', 'hoot'], 'lark': ['lark', 'skylark'], 'skylark': ['skylark', 'lark'],
    'creak': ['creak', 'creaking', 'squeak'], 'twig': ['twig', 'stick', 'branch', 'snap'], 'snap': ['snap', 'crack', 'break'],
    'cone': ['cone', 'pinecone'], 'crow': ['crow', 'raven', 'rook'],
    'mast': ['mast', 'tower', 'antenna', 'radio'], 'wire': ['wire', 'cable', 'guy', 'rope'], 'cable': ['cable', 'wire'],
    'tick': ['tick', 'ticking', 'click', 'ping'], 'ping': ['ping', 'metal', 'tick'], 'metal': ['metal', 'steel', 'metl'],
    'night': ['night', 'nighttime', 'evening', 'nite'], 'afternoon': ['afternoon', 'day', 'daytime', 'midday'],
    'morning': ['morning', 'dawn', 'day'], 'summer': ['summer', 'spring'], 'winter': ['winter', 'snow', 'cold'],
}
# Things that would spoil a peaceful empty reserve, unless the prompt asks for them.
BAD = ['traffic', 'highway', 'freeway', 'motorway', 'road', 'car', 'cars', 'city', 'urban', 'street', 'crowd', 'people',
       'voice', 'voices', 'walla', 'plane', 'aircraft', 'airplane', 'train', 'engine', 'construction', 'music', 'gun', 'weapon',
       'downtown', 'office', 'building', 'interior', 'indoor', 'room', 'hall', 'apartment', 'kitchen', 'restaurant', 'cafe',
       'market', 'mall', 'subway', 'airport', 'factory', 'industrial', 'machine', 'horror', 'trailer', 'designed', 'scifi',
       'magic', 'cartoon', 'footstep', 'footsteps', 'dragging', 'tent', 'vehicle', 'siren', 'horn']
NIGHT = ['night', 'nighttime', 'evening', 'nite']
DAY = ['day', 'daytime', 'morning', 'midday', 'afternoon', 'dawn']

def stem(w):
    for suf in ('ing', 'es', 's', 'ed'):
        if len(w) > 4 and w.endswith(suf):
            if suf == 'es' and not re.search(r'(s|x|z|ch|sh)es$', w): continue     # trees -> tree, branches -> branch
            w = w[:-len(suf)]
            if suf in ('ing', 'ed') and len(w) > 3 and w[-1] == w[-2] and w[-1] not in 'ls': w = w[:-1]   # lapping -> lap
            return w
    return w

def textify(s):
    s = re.sub(r'\.(wav|flac|mp3|ogg|aiff?)\b', ' ', s, flags=re.I)
    s = re.sub(r'([a-z])([A-Z])', r'\1 \2', s)                    # AMBForst -> AMB Forst
    return ' ' + re.sub(r'[^a-z0-9]+', ' ', s.lower()) + ' '

def wav_info(path):
    """Description and length from a WAV's header (BWF bext, LIST INFO, iXML), without reading the audio."""
    desc, secs = [], None
    try:
        with open(path, 'rb') as f:
            if f.read(4) != b'RIFF': return '', None
            f.read(4)
            if f.read(4) != b'WAVE': return '', None
            rate = None
            for _ in range(64):
                h = f.read(8)
                if len(h) < 8: break
                cid, size = h[:4], int.from_bytes(h[4:], 'little')
                if cid == b'fmt ':
                    b = f.read(size); rate = int.from_bytes(b[8:12], 'little')
                elif cid == b'data':
                    if rate: secs = size / rate
                    f.seek(size, 1)
                elif cid in (b'bext', b'LIST', b'iXML') and size < 2_000_000:
                    b = f.read(size)
                    if cid == b'bext': desc.append(b[:256].split(b'\0')[0].decode('latin-1', 'replace'))
                    else: desc.append(re.sub(rb'<[^>]+>|[\x00-\x1f]', b' ', b).decode('latin-1', 'replace')[:600])
                else: f.seek(size, 1)
                if size % 2: f.seek(1, 1)
    except OSError: pass
    parts = []
    for d in desc:
        d = ' '.join(re.sub(r'INFO|I(?:CMT|NAM|SFT|ART|CRD|KEY|SBJ|GNR|COP|ENG|TCH|SRC)|Lavf\S*|[^\w\s,.\'-]', ' ', d).split())
        if d and not any(d in p or p in d for p in parts): parts.append(d)
    return ' '.join(parts), secs

def lib_scan(force=False):
    root = lib_root()
    if not root: return None
    if force or LIB['root'] != root:
        cache = load_json(LIB_CACHE, {})
        files, keep = [], {}
        for d, _, names in os.walk(root):
            for n in names:
                if not n.lower().endswith(AUDIO_EXT): continue
                full = os.path.join(d, n); rel = os.path.relpath(full, root)
                try: st = os.stat(full)
                except OSError: continue
                key = f'{rel}|{int(st.st_mtime)}|{st.st_size}'
                info = cache.get(key)
                if info is None:
                    desc, secs = wav_info(full) if n.lower().endswith('.wav') else ('', None)
                    info = {'desc': desc, 'secs': secs}
                keep[key] = info
                files.append({'rel': rel, 'text': textify(n + ' ' + info['desc']), 'dirs': textify(os.path.dirname(rel)), 'desc': ' '.join(info['desc'].split())[:200],
                              'secs': round(info['secs'], 1) if info['secs'] else None, 'mb': round(st.st_size / 1e6, 1)})
        save_json(LIB_CACHE, keep)
        LIB.update(root=root, files=files, df={}, sugg={})
        say(f'Library: {len(files)} sound files in {root}')
    return root

def has(text, w):
    """A word, or the start of one: 'bird' finds 'birdsong', 'forst' finds the Forst in AMBForst."""
    return f' {w}' in text

def pdf(w):
    """How many library files have this word (or a word starting with it): rare words count for more."""
    if w not in LIB['df']: LIB['df'][w] = sum(1 for f in LIB['files'] if has(f['text'], w) or has(f['dirs'], w))
    return LIB['df'][w]

def concepts(prompt):
    """The prompt's useful words, each with the words sound libraries use for it, and a weight: the words before
    the colon say what the place is ("Light rain on a calm lake"), so they count double."""
    head = prompt.split(':')[0] if ':' in prompt else ''
    hw = set(re.sub(r'[^a-z]+', ' ', head.lower()).split())
    out = []
    for w in re.sub(r'[^a-z]+', ' ', prompt.lower()).split():
        if w in STOP or len(w) < 3: continue
        b = stem(w)
        syn = SYN.get(b) or SYN.get(w) or [b]
        if not any(c[0] == b for c in out): out.append((b, list(dict.fromkeys([b, w] + syn)), 2 if w in hw else 1))
    return out

def score_file(f, cons, r, N):
    """Most of the prompt's words matched comes first; how rare the matched words are only breaks ties.
    So a file tagged rain, lake, splash beats one that only says drop, however rare 'drop' is."""
    t, dirs, cover, rare, why = f['text'], f['dirs'], 0.0, 0.0, []
    for base, syn, w in cons:
        found = [s for s in syn if has(t, s) and pdf(s) < .6 * N]       # a word on most files tells us nothing
        if found:
            df = max(1, min(pdf(s) for s in found))
            cover += w * (1 if found[0] == base else .8)
            rare += np.log((N + 1) / df)
            if found[0] not in why: why.append(found[0])
        elif any(has(dirs, s) for s in syn):
            cover += .25 * w             # only the folder says so ("Moody Rain" holds sub drops too): counts a little
    if not why: return 0, []
    sc = cover * 10 + rare
    p = ' ' + r['prompt'].lower() + ' '
    bad = [b for b in BAD if (has(t, b) or has(dirs, b)) and f' {b}' not in p]
    if bad: sc *= .15
    if 'night' in p and any(has(t, w) for w in DAY) and not any(has(t, w) for w in NIGHT): sc *= .5
    if 'night' not in p and any(has(t, w) for w in NIGHT): sc *= .6
    secs = f['secs']
    if secs:                                                # beds want long recordings, one-shots short ones
        if r['type'] != 'oneshot': sc *= 1.15 if secs >= 25 else .7
        else: sc *= 1.15 if secs <= 20 else .85
    return sc, why

def rank(r, limit=8):
    if not lib_scan(): return []
    cons = concepts(r['prompt'])
    N = len(LIB['files'])
    hits = []
    for f in LIB['files']:
        sc, why = score_file(f, cons, r, N)
        if sc > 0: hits.append((sc, f, why))
    hits.sort(key=lambda h: -h[0])
    top = hits[0][0] if hits else 1
    return [{'rel': f['rel'], 'mb': f['mb'], 'secs': f['secs'], 'desc': f['desc'], 'why': why, 'of': len(cons), 'match': round(100 * sc / top)}
            for sc, f, why in hits[:limit] if sc >= .3 * top]

def suggestions():
    """Library matches for every row, from its prompt. Cached until the prompt or the library changes."""
    if not lib_scan(): return {}
    out = {}
    for r in STATE['rows']:
        if r['hash'] not in LIB['sugg']: LIB['sugg'][r['hash']] = rank(r)
        out[r['id']] = LIB['sugg'][r['hash']]
    return out

def lib_search(q, rid=None, limit=40):
    if not lib_scan(): return {'error': 'Set "library" on the Settings tab to the folder of recorded sounds, then pull.'}
    words = [w for w in re.sub(r'[^a-z0-9]+', ' ', q.lower()).split() if w]
    if not words: return {'root': LIB['root'], 'count': 0, 'files': []}
    exact = [f for f in LIB['files'] if all(w in f['text'] or w in f['dirs'] for w in words)]
    r = next((x for x in STATE['rows'] if x['id'] == rid), None) or {'prompt': q, 'type': 'bed'}
    N = len(LIB['files']); cons = concepts(q)
    scored = sorted(((score_file(f, cons, r, N)[0], f) for f in exact), key=lambda h: -h[0])
    return {'root': LIB['root'], 'count': len(exact),
            'files': [{'rel': f['rel'], 'mb': f['mb'], 'secs': f['secs'], 'desc': f['desc']} for _, f in scored[:limit]]}

def lib_path(rel):
    root = lib_scan()
    full = os.path.realpath(os.path.join(root or '', rel))
    if not root or not full.startswith(os.path.realpath(root) + os.sep) or not os.path.isfile(full):
        raise RuntimeError('That file is not in the library folder.')
    return full

def lib_clip(rel, start, length, ch=2):
    """A stretch of a library file as mp3 bytes: start and length in seconds."""
    return subprocess.run(['ffmpeg', '-v', 'error', '-ss', f'{max(0, start):g}', '-t', f'{length:g}', '-i', lib_path(rel),
                           '-ac', str(ch), '-ar', str(SR), '-b:a', '192k', '-f', 'mp3', '-'], capture_output=True, check=True).stdout

def lib_take(rid, rel, start, keep=False):
    with LOCK: r = next((x for x in STATE['rows'] if x['id'] == rid), None)
    if not r: raise RuntimeError(f'"{rid}" is not on the Sounds tab (pull the sheet?).')
    length = r['seconds'] or (30 if r['type'] != 'oneshot' else 4)
    audio = lib_clip(rel, start, length)
    folder = os.path.join(TAKES, rid); os.makedirs(folder, exist_ok=True)
    n = 1
    while os.path.exists(os.path.join(folder, f"{r['hash']}_lib{n}.mp3")): n += 1
    name = f"{r['hash']}_lib{n}.mp3"
    with open(os.path.join(folder, name), 'wb') as f: f.write(audio)
    qa = check(os.path.join(folder, name), r)
    with LOCK:
        idx = load_json(INDEX, {})
        idx.setdefault(rid, {})[name] = {'hash': r['hash'], 'prompt': f'library: {rel} from {start:g} s', 'source': rel, 'start': start,
                                         'seconds': length, 'loop': r['loop'], 'model': 'library', 'made': time.strftime('%Y-%m-%d %H:%M'), 'qa': qa}
        save_json(INDEX, idx)
    say(f'Added {rel} ({start:g} s) to {rid} as {name}')
    if keep: finish(rid, name)


# ---------------------------------------------------------------- jobs

def run_job(todo, key):
    """todo: list of (row, number of takes). Runs one at a time in the background; the page watches JOB."""
    total = sum(n for _, n in todo)
    with LOCK: JOB.update(busy=True, done=0, total=total, msg='', errors=[])
    try:
        for r, n in todo:
            for i in range(n):
                with LOCK: JOB['msg'] = f"{r['id']} · take {i + 1} of {n}"
                say('Making ' + JOB['msg'])
                try: make_take(r, key)
                except Exception as e:
                    with LOCK: JOB['errors'].append(f"{r['id']}: {e}")
                    say(f"  ! {r['id']}: {e}")
                    if 'quota' in str(e).lower() or '401' in str(e): return
                with LOCK: JOB['done'] += 1
    finally:
        with LOCK: JOB.update(busy=False, msg='')

def changed_rows():
    idx = load_json(INDEX, {})
    return [r for r in STATE['rows'] if r['go'] and r['prompt']
            and not any(v.get('hash') == r['hash'] for v in idx.get(r['id'], {}).values())]

def state():
    idx = load_json(INDEX, {}); man = load_json(MANIFEST, {}).get('sounds', {})
    key, src = find_key()
    with LOCK:
        rows = []
        for r in STATE['rows']:
            takes = [{'file': k, 'url': f"/audio/takes/{r['id']}/{k}", 'current': v.get('hash') == r['hash'], **v}
                     for k, v in sorted(idx.get(r['id'], {}).items(), key=lambda kv: kv[1].get('made', ''), reverse=True)]
            kept = man.get(r['id'])
            status = ('new' if not takes else 'changed' if not any(t['current'] for t in takes)
                      else 'kept' if kept and kept.get('hash') == r['hash'] else 'pick' if not kept else 'stale')
            rows.append({**{k: r[k] for k in ('id', 'type', 'prompt', 'full_prompt', 'seconds', 'loop', 'takes', 'go', 'notes', 'hash')},
                         'cost': cost(r), 'status': status, 'kept': kept, 'list': takes})
        need = changed_rows()
        strip = lambda o: {k: v for k, v in o.items() if k != '_row'}
        pend = load_json(PENDING, {})
        return {'rows': rows, 'layers': [strip(L) for L in STATE['layers']], 'placed': [strip(P) for P in STATE['placed']],
                'warnings': STATE['warnings'], 'pulled': STATE['pulled'],
                'writeback': bool(load_json(WRITEBACK, {}).get('url')), 'pending': sum(len(v) for v in pend.values()),
                'job': dict(JOB), 'key': src, 'sheet': SHEET_URL, 'library': lib_root(),
                'changed': {'rows': len(need), 'cost': sum(cost(r) * r['takes'] for r in need)}}


# ---------------------------------------------------------------- the page's server

class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=BEACON, **k)

    def log_message(self, *a): pass

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def reply(self, obj, code=200):
        b = json.dumps(obj).encode()
        self.send_response(code); self.send_header('Content-Type', 'application/json'); self.send_header('Content-Length', str(len(b)))
        self.end_headers(); self.wfile.write(b)

    def do_GET(self):
        if self.path.startswith('/api/state'): return self.reply(state())
        if self.path.startswith('/api/credits'): return self.reply({'credits': credits()})
        if self.path.startswith('/api/writeback'): return self.reply({'set': bool(writeback_cfg().get('url')), 'script': writeback_script()})
        if self.path.startswith('/api/lib'):
            from urllib.parse import urlparse, parse_qs
            q = parse_qs(urlparse(self.path).query)
            try:
                if self.path.startswith('/api/libclip'):         # streamed as ffmpeg makes it, so playing starts at once
                    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-ss', f"{max(0.0, float(q.get('start', ['0'])[0])):g}", '-t', f"{min(120.0, float(q.get('len', ['60'])[0])):g}",
                                          '-i', lib_path(q['rel'][0]), '-ac', '2', '-ar', str(SR), '-b:a', '160k', '-f', 'mp3', '-'],
                                         stdout=subprocess.PIPE)
                    self.send_response(200); self.send_header('Content-Type', 'audio/mpeg'); self.end_headers()
                    try:
                        while True:
                            chunk = p.stdout.read(16384)
                            if not chunk: break
                            self.wfile.write(chunk); self.wfile.flush()
                    except (BrokenPipeError, ConnectionResetError): pass
                    finally: p.kill()
                    return
                if self.path.startswith('/api/libsuggest'): return self.reply({'library': lib_root(), 'rows': suggestions()})
                return self.reply(lib_search(q.get('q', [''])[0], q.get('id', [None])[0]))
            except Exception as e:
                return self.reply({'error': str(e)}, 400)
        return super().do_GET()

    def do_POST(self):
        try:
            body = json.loads(self.rfile.read(int(self.headers.get('Content-Length') or 0)) or b'{}')
            if self.path == '/api/pull':
                pull(); return self.reply(state())
            if self.path == '/api/edit':                            # the editor's Sound tab changed a layer or a placed sound
                msg = edit(body['tab'], body['key'], body.get('row') or {}, bool(body.get('delete'))); return self.reply({**state(), 'saved': msg})
            if self.path == '/api/writeback':                       # the web app's address, pasted into the Sound tab once
                url = (body.get('url') or '').strip()
                if not url.startswith('https://script.google.com/'): return self.reply({'error': 'That should be the web app address from Deploy, starting https://script.google.com/'}, 400)
                c = writeback_cfg(); c['url'] = url; save_json(WRITEBACK, c)
                try: sheet_post({'ping': True})
                except Exception as e: return self.reply({'error': f'Saved, but the test did not get through: {e}'}, 400)
                left = flush_pending(); return self.reply({**state(), 'saved': 'write-back works' + (f'; {left} edits still waiting' if left else '')})
            if self.path == '/api/trailer':                         # the trailer's timeline (Debug > Trailer, T) saves its script
                data = body.get('trailer')
                if not isinstance(data, dict) or not isinstance(data.get('shots'), list) or not data['shots']: return self.reply({'error': 'That is not a trailer script.'}, 400)
                with open(os.path.join(BEACON, 'trailer.json'), 'w', encoding='utf-8', newline='\n') as f: f.write(trailer_text(data))
                return self.reply({'saved': 'trailer.json'})
            if self.path == '/api/libtake':
                lib_take(body['id'], body['rel'], float(body.get('start') or 0), bool(body.get('keep'))); return self.reply(state())
            if self.path == '/api/keep':
                finish(body['id'], body['file']); return self.reply(state())
            if self.path in ('/api/make', '/api/make_changed'):
                if JOB['busy']: return self.reply({'error': 'Already making something; wait for it to finish.'}, 409)
                key, _ = find_key()
                if not key: return self.reply({'error': 'No ElevenLabs key found. Set ELEVENLABS_API_KEY, or put ELEVENLABS_API_KEY=... in beacon/.env'}, 400)
                if self.path == '/api/make':
                    r = next((x for x in STATE['rows'] if x['id'] == body.get('id')), None)
                    if not r: return self.reply({'error': 'No such row; pull the sheet.'}, 404)
                    todo = [(r, int(body.get('n') or r['takes']))]
                else:
                    todo = [(r, r['takes']) for r in changed_rows()]
                    if not todo: return self.reply({'error': 'Nothing has changed since the last takes.'}, 400)
                threading.Thread(target=run_job, args=(todo, key), daemon=True).start()
                time.sleep(.1); return self.reply(state())
            return self.reply({'error': 'unknown'}, 404)
        except Exception as e:
            traceback.print_exc()
            return self.reply({'error': str(e)}, 500)


def main():
    need_ffmpeg()
    os.makedirs(TAKES, exist_ok=True)
    cmd = sys.argv[1] if len(sys.argv) > 1 else 'serve'
    key, src = find_key()
    say(f'ElevenLabs key: found in {src}.' if key else 'ElevenLabs key: NOT found (set ELEVENLABS_API_KEY or add it to beacon/.env).')
    try: pull()
    except Exception as e: say(f'Could not pull the sheet: {e}')
    if cmd == 'make':
        if not key: sys.exit(1)
        todo = [(r, r['takes']) for r in changed_rows()]
        say(f'{len(todo)} changed rows, about {sum(cost(r) * n for r, n in todo):,} credits.')
        run_job(todo, key)
    elif cmd == 'finish':
        for rid, s in load_json(MANIFEST, {}).get('sounds', {}).items():
            if os.path.exists(os.path.join(TAKES, rid, s.get('take', ''))): finish(rid, s['take'])
    else:
        srv = ThreadingHTTPServer(('127.0.0.1', PORT), Handler)
        say(f'Audition page: http://localhost:{PORT}/tools/sounds.html   (Ctrl+C to stop)')
        try:
            import webbrowser; webbrowser.open(f'http://localhost:{PORT}/tools/sounds.html')
        except Exception: pass
        try: srv.serve_forever()
        except KeyboardInterrupt: pass


if __name__ == '__main__':
    main()
