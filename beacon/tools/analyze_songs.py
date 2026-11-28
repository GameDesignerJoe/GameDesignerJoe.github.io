"""Listen to every mp3 in beacon/songs and write songs/beats.json: where the beats fall,
where the bars start, how loud each beat is, plus a few numbers describing the song's feel.
The game uses the beat times to fire its light show exactly on the beat.

Run from the beacon folder after adding songs:   python tools/analyze_songs.py
Needs: pip install librosa soundfile, and ffmpeg on the PATH.
"""
import json, os, subprocess, sys, tempfile
import numpy as np, librosa
from scipy.signal import find_peaks

SONGS = os.path.join(os.path.dirname(__file__), '..', 'songs')
MAJ = np.array([6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88])
MIN = np.array([6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17])

def track_beats(env, low, fps):
    """Find the tempo, lay a steady grid of beats over the whole song, then let the grid breathe a little.

    Produced songs keep very steady time, so a ruler laid along the song beats chasing each hit one at a time:
    chasing wanders off and lands between the beats. env is every hit in the song, low is just the bass hits.
    """
    e = (env - env.mean()) / (env.std() + 1e-9)
    ac = np.correlate(e, e, 'full')[len(e) - 1:]                       # how well the song matches itself shifted by each gap
    lags = np.arange(1, len(ac)); bpm = 60 * fps / lags
    ok = (bpm >= 60) & (bpm <= 190)
    score = ac[1:] * np.exp(-.5 * (np.log2(bpm / 115) / .9) ** 2)      # gently prefer everyday tempos over double or half time
    p = float(lags[ok][np.argmax(score[ok])])
    # what to line the ruler up with: all hits, with the bass counted extra, blurred by about 25 ms each side
    w = np.exp(-.5 * (np.arange(-4, 5) / 1.1) ** 2); sig = np.convolve(np.maximum(e, 0) + np.maximum((low - low.mean()) / (low.std() + 1e-9), 0), w / w.sum(), 'same')
    N = len(sig); at = lambda pos: np.interp(pos, np.arange(N), sig, left=0, right=0)
    def fit(T0, span, steps):                                           # best spacing and starting point for the ruler
        best = (-1, T0, 0)
        for T in np.linspace(T0 * (1 - span), T0 * (1 + span), steps):
            n = np.arange(int(N / T) + 1)
            for ph in np.linspace(0, T, 24, endpoint=False):
                v = at(ph + n * T).mean()
                if v > best[0]: best = (v, T, ph)
        return best
    _, T, ph = fit(p, .04, 161); _, T, ph = fit(T, .002, 81); _, T, ph = fit(T, .0001, 41)
    grid = ph + np.arange(int((N - ph) / T) + 1) * T
    # let it breathe: every few bars, nudge the ruler by up to 70 ms if the hits have crept, and smooth the nudges
    offs = np.linspace(-.07 * fps, .07 * fps, 29); cen, nud = [], []
    for i in range(0, max(1, len(grid) - 16), 4):
        seg = grid[i:i + 16]; sc = [at(seg + o).mean() - abs(o) * .002 for o in offs]; cen.append(i + 8); nud.append(offs[int(np.argmax(sc))])
    if len(nud) > 4:
        nud = np.array(nud); med = np.array([np.median(nud[max(0, k - 2):k + 3]) for k in range(len(nud))])
        grid = grid + np.interp(np.arange(len(grid)), cen, np.convolve(np.pad(med, 2, 'edge'), np.ones(5) / 5, 'valid'))
    beats = grid[(grid > 2) & (grid < N - 2)]
    # drop the silent run-in and run-out
    loud = np.array([sig[int(b) - 2:int(b) + 3].max() for b in beats]); keep = np.where(np.convolve(loud, np.ones(4) / 4, 'same') > np.median(loud) * .15)[0]
    beats = beats[keep[0]:keep[-1] + 1] if len(keep) else beats
    return 60 * fps / T, beats

def analyze(f):
    with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as t: wav = t.name
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', os.path.join(SONGS, f), '-ac', '1', '-ar', '22050', wav], check=True)
    y, sr = librosa.load(wav, sr=22050); os.unlink(wav)
    hop = 512
    env = librosa.onset.onset_strength(y=y, sr=sr, hop_length=hop)
    S = np.abs(librosa.stft(y, n_fft=2048, hop_length=hop)); low = S[:12].sum(0)
    lowon = np.maximum(0, np.diff(low, prepend=low[0]))
    tempo, bfx = track_beats(env, lowon, sr / hop); bt = bfx * hop / sr; bf = np.round(bfx).astype(int)
    # which beat of four starts the bar: the one where the low end hits hardest
    acc = [np.mean([lowon[max(0, b - 2):b + 3].max() for b in bf[k::4]]) if len(bf[k::4]) else 0 for k in range(4)]
    down = int(np.argmax(acc))
    rms = librosa.feature.rms(y=y, hop_length=hop)[0]
    lvl = np.array([rms[b:nb].mean() if nb > b else rms[b] for b, nb in zip(bf, list(bf[1:]) + [len(rms)])]) if len(bf) else np.array([])
    lvl = np.clip(lvl / (np.percentile(rms, 95) + 1e-9), 0, 1)
    chroma = librosa.feature.chroma_stft(S=S ** 2, sr=sr).mean(1)
    best = max(((np.corrcoef(np.roll(p, k), chroma)[0, 1], m) for k in range(12) for p, m in ((MAJ, 'major'), (MIN, 'minor'))))
    feat = dict(bpm=round(tempo, 1), loud=round(float(20 * np.log10(rms.mean() + 1e-9)), 1),
                bright=round(float(librosa.feature.spectral_centroid(S=S, sr=sr).mean()), 0),
                punch=round(float(np.percentile(env, 95) / (env.mean() + 1e-9)), 2),
                busy=round(float(len(find_peaks(env, height=env.mean() + env.std() * .5, distance=4)[0]) / (len(y) / sr)), 2),
                swing=round(float(np.percentile(rms, 90) / (np.percentile(rms, 20) + 1e-9)), 1), mode=best[1], len=round(len(y) / sr, 1),
                onbeat=round(float(np.mean([lowon[max(0, b - 2):b + 3].max() for b in bf]) / (np.mean([lowon[max(0, b - 2):b + 3].max() for b in ((bf[:-1] + bf[1:]) // 2)]) + 1e-9)), 2))
    return f, dict(feat, down=down, beats=[int(round(t * 100)) for t in bt], lvl=''.join(str(int(round(v * 9))) for v in lvl))

if __name__ == '__main__':
    files = sorted(f for f in os.listdir(SONGS) if f.lower().endswith('.mp3'))
    out = {}
    only = sys.argv[1] if len(sys.argv) > 1 else None                 # python tools/analyze_songs.py "Part Of A Title" redoes just that song
    path = os.path.join(SONGS, 'beats.json'); out = json.load(open(path, encoding='utf-8')) if only and os.path.exists(path) else {}
    for i, f in enumerate(files):
        if only and only.lower() not in f.lower(): continue
        out[f] = analyze(f)[1]; print(f'{i + 1}/{len(files)}', f, flush=True)
    json.dump(out, open(os.path.join(SONGS, 'beats.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    for f, d in out.items(): print(f"{f.split(' - ')[-1][:-4]:32s} bpm {d['bpm']:6.1f} loud {d['loud']:6.1f} bright {d['bright']:5.0f} punch {d['punch']:.2f} busy {d['busy']:.2f} swing {d['swing']:5.1f} {d['mode']} beats {len(d['beats'])} bass-on-beat x{d.get('onbeat', '?')}")
