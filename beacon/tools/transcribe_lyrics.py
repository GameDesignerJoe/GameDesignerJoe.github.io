#!/usr/bin/env python3
"""Transcribe the Beacon / Second Spring songs into timestamped lyrics.

Run from the beacon folder:

    py -m pip install faster-whisper
    py tools\\transcribe_lyrics.py

What it does
- Listens to every .mp3 in beacon/songs with Whisper (via faster-whisper) and writes
  tools/lyrics_cache/<song>.json, one per song. Songs already done are skipped, so you can
  stop and restart. Delete a cache file (or use --redo) to do a song again.
- Rebuilds beacon/LYRICS.md (readable, grouped by station) and beacon/songs/lyrics.json
  (for the game: every line with its start time in seconds) from the cache.

Which station and band a song has
- By default from the SONGS table in index.html (what the game plays now).
- Or from your sheet: File > Download > CSV on the Songs tab, then  --sheet songs.csv
  (columns Song, Style, Band, Station ...). Songs are matched on title.

Useful options
  --only "Locked In"   do just the songs whose file name contains this text (repeatable)
  --model large-v3     bigger = better on singing, slower. Default: large-v3 with an NVIDIA
                       GPU, medium.en without one.
  --vad                skip stretches with no sound (try it if instrumentals get made-up words)
  --md-only            don't transcribe anything, just rebuild LYRICS.md and lyrics.json
  --redo               transcribe again even if cached
  --include-trailer    also do the trailer song (skipped by default, it is not in the game)

Every line is built from per-word times, so line start times are good to about a quarter second.
The cache keeps the words too (tools/lyrics_cache), for finer sync later.

Whisper is built for speech. Sung lyrics come out mostly right but expect wrong words, now
and then a missed line, and a looping line on a long outro. Proofread before using.
"""
import argparse
import csv
import json
import re
import sys
import unicodedata
from pathlib import Path

HERE = Path(__file__).resolve().parent
BEACON = HERE.parent
SONGS_DIR = BEACON / "songs"
CACHE_DIR = HERE / "lyrics_cache"
OUT_MD = BEACON / "LYRICS.md"
OUT_JSON = SONGS_DIR / "lyrics.json"


# ---------------------------------------------------------------- song table
def norm(s):
    s = unicodedata.normalize("NFKD", s).casefold()
    s = s.replace("’", "'").replace("&", "and")
    return re.sub(r"[^a-z0-9]+", "", s)


def parse_filename(name):
    """'Beacon - Style - Band - Title.mp3' -> (style, band, title)."""
    stem = name[:-4] if name.lower().endswith(".mp3") else name
    parts = [p.strip() for p in stem.split(" - ", 3)]
    if len(parts) == 4 and parts[0].lower() == "beacon":
        return parts[1], parts[2], parts[3]
    return "", "", stem


def load_game_table():
    """SONGS and STATIONS as the game has them, read out of index.html."""
    html = (BEACON / "index.html").read_text(encoding="utf8")
    songs, stations = {}, {}
    m = re.search(r"const SONGS = (\[.*?\]);\s*\n", html, re.S)
    if m:
        for s in json.loads(m.group(1)):
            songs[s["f"]] = s
    for m in re.finditer(r"id:\s*'(\w+)'.*?freq:\s*'([\d.]+)'", html):
        stations[m.group(1)] = float(m.group(2))
    return songs, stations


def load_sheet(path):
    """Songs tab exported as CSV -> {normalised title: row}."""
    rows = {}
    with open(path, newline="", encoding="utf-8-sig") as f:
        for r in csv.DictReader(f):
            title = (r.get("Song") or "").strip()
            if title:
                rows[norm(title)] = r
    return rows


def song_info(filename, game, sheet):
    style, band, title = parse_filename(filename)
    station = ""
    g = game.get(filename)
    if g:
        title, band, style, station = g["t"], g["a"], g["style"], g.get("st", "")
    if sheet is not None:
        r = sheet.get(norm(title))
        if r:
            band = (r.get("Band") or band).strip()
            style = (r.get("Style") or style).strip()
            st = (r.get("Station") or "").strip()
            if st:
                station = st.split()[-1]  # "101.1 KNRD" -> "KNRD"
    return {"file": filename, "title": title, "band": band, "style": style, "station": station}


# ------------------------------------------------------------ transcription
def add_nvidia_dlls():
    """Windows: let Python find the CUDA libraries installed with
    py -m pip install nvidia-cublas-cu12 nvidia-cudnn-cu12"""
    if sys.platform != "win32":
        return
    import os
    import site
    roots = set(site.getsitepackages() + [site.getusersitepackages()])
    for root in roots:
        base = Path(root) / "nvidia"
        if base.is_dir():
            for b in base.glob("*/bin"):
                try:
                    os.add_dll_directory(str(b))
                except OSError:
                    pass
                os.environ["PATH"] = str(b) + os.pathsep + os.environ["PATH"]


def pick_model(requested, cpu=False):
    if requested:
        return requested
    if cpu:
        return "medium.en"
    try:
        import ctranslate2
        if ctranslate2.get_cuda_device_count() > 0:
            return "large-v3"
    except Exception:
        pass
    return "medium.en"


# Things Whisper "hears" in music with no singing (it was trained on subtitled video).
HALLUCINATIONS = {
    "thankyou", "thankyouforwatching", "thanksforwatching", "thanks", "wellberightback",
    "bye", "byebye", "you", "yeah", "wellseeyounexttime", "seeyounexttime", "illseeyounexttime", "seeyoulater", "subtitlesbytheamaraorgcommunity",
}


def collapse_loops(lines, keep=3):
    """Whisper sometimes repeats one line forever on a fade-out. Keep the first few."""
    out, run = [], 0
    for ln in lines:
        if out and norm(ln["text"]) == norm(out[-1]["text"]):
            run += 1
            if run >= keep:
                continue
        else:
            run = 0
        out.append(ln)
    return out


def squash_repeats(text, keep=4):
    """'uh, uh, uh, ... x100' -> 'uh, uh, uh, uh'."""
    out, run = [], 0
    for w in text.split():
        if out and norm(w) and norm(w) == norm(out[-1]):
            run += 1
            if run >= keep:
                continue
        else:
            run = 0
        out.append(w)
    return " ".join(out)


def lines_from_words(words, gap=0.5, max_words=10):
    """Cut a stream of timed words into lyric-sized lines: at a pause, at . ? !, or at max_words.
    Word times are much more exact than Whisper's own segment times, which snap to 30 s windows."""
    lines, cur = [], []

    def flush():
        if cur:
            lines.append({
                "t": cur[0]["t"], "end": cur[-1]["end"],
                "text": " ".join(x["w"] for x in cur).strip(),
                "words": list(cur),
            })
            cur.clear()

    for w in words:
        if cur and (w["t"] - cur[-1]["end"] >= gap or len(cur) >= max_words):
            flush()
        cur.append(w)
        if re.search(r"[.?!]$", w["w"]):
            flush()
    flush()
    return lines


def transcribe(model, path, vad):
    segments, info = model.transcribe(
        str(path),
        language="en",
        beam_size=5,
        temperature=[0.0, 0.2, 0.4, 0.6],       # retry hotter when a pass loops or is gibberish
        vad_filter=vad,                         # off by default: it can mistake sung notes for silence
        condition_on_previous_text=False,       # stops one wrong line poisoning the rest
        word_timestamps=True,
        hallucination_silence_threshold=2.0,    # skip long silences instead of inventing words
        initial_prompt="Song lyrics.",
    )
    words, fallback = [], []
    for seg in segments:
        text = seg.text.strip()
        if not text or norm(text) in HALLUCINATIONS:
            continue
        for w in (seg.words or []):
            token = w.word.strip()
            if token and norm(token):
                words.append({"t": round(w.start, 2), "end": round(w.end, 2), "w": token})
        if not seg.words:
            fallback.append({"t": round(seg.start, 2), "end": round(seg.end, 2), "text": text})
    kept, run = [], 0               # "uh uh uh ..." x40 -> four, before cutting into lines
    for w in words:
        if kept and norm(w["w"]) == norm(kept[-1]["w"]):
            run += 1
            if run >= 4:
                continue
        else:
            run = 0
        kept.append(w)
    lines = lines_from_words(kept) if kept else fallback
    clean = []
    for ln in lines:
        ln["text"] = squash_repeats(ln["text"])
        if norm(ln["text"]) and norm(ln["text"]) not in HALLUCINATIONS:
            clean.append(ln)
    return collapse_loops(clean), round(info.duration, 1)


# ------------------------------------------------------------------- output
def mmss(sec):
    sec = int(sec)
    return f"{sec // 60}:{sec % 60:02d}"


def cache_path(filename):
    return CACHE_DIR / (Path(filename).stem + ".json")


def build_outputs(files, game, stations, sheet):
    entries = []
    for fn in files:
        cp = cache_path(fn)
        if not cp.exists():
            continue
        data = json.loads(cp.read_text(encoding="utf8"))
        info = song_info(fn, game, sheet)  # station and band follow the table, not the cache
        data.update(info)
        entries.append(data)

    def station_key(e):
        st = e["station"]
        return (0, stations[st], st) if st in stations else (1, 999.0, st or "zzz")

    entries.sort(key=lambda e: (station_key(e), e["band"].casefold(), e["title"].casefold()))

    md = [
        "# Second Spring: song lyrics (transcribed)",
        "",
        "Made by `tools/transcribe_lyrics.py` from the MP3s in `songs/`. These are speech-to-text of",
        "sung vocals, so check them by ear before using them. Times are `m:ss` from the start of the file",
        "and mark where each line starts (give or take a second). The same lines, with exact seconds,",
        "are in `songs/lyrics.json`.",
        "",
    ]
    current = None
    for e in entries:
        label = e["station"] or "No station"
        if label != current:
            current = label
            freq = stations.get(e["station"])
            md += ["", f"## {freq:.1f} {label}" if freq else f"## {label}", ""]
        md += [f"### {e['title']} — {e['band']}", ""]
        md += [f"*{e['style']} · {mmss(e['duration'])} · `songs/{e['file']}`*", ""]
        if e["lines"]:
            md += [f"- `[{mmss(ln['t'])}]` {ln['text']}" for ln in e["lines"]]
        else:
            md += ["*(no vocals detected)*"]
        md.append("")
    OUT_MD.write_text("\n".join(md), encoding="utf8")

    OUT_JSON.write_text(
        json.dumps(
            {
                "note": "Auto-transcribed; proofread. t = seconds from the start of the file.",
                "songs": {
                    e["title"]: {
                        "file": e["file"], "band": e["band"], "station": e["station"],
                        "duration": e["duration"],
                        "lines": [{k: v for k, v in ln.items() if k != "words"} for ln in e["lines"]],
                    }
                    for e in entries
                },
            },
            ensure_ascii=False, indent=1,
        ),
        encoding="utf8",
    )
    return len(entries)


# --------------------------------------------------------------------- main
def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--sheet", help="CSV export of the Songs tab; overrides band and station")
    ap.add_argument("--only", action="append", default=[], help="only files whose name contains this")
    ap.add_argument("--model", help="Whisper model name (default large-v3 with a GPU, else medium.en)")
    ap.add_argument("--vad", action="store_true", help="skip stretches with no sound (try it if instrumentals get made-up words)")
    ap.add_argument("--redo", action="store_true", help="transcribe again even if cached")
    ap.add_argument("--md-only", action="store_true", help="just rebuild LYRICS.md and lyrics.json")
    ap.add_argument("--cpu", action="store_true", help="don't use the GPU (slow; defaults to the medium.en model)")
    ap.add_argument("--include-trailer", action="store_true")
    args = ap.parse_args()

    if not SONGS_DIR.is_dir():
        sys.exit(f"Can't find {SONGS_DIR}. Run this from the beacon folder: py tools\\transcribe_lyrics.py")

    game, stations = load_game_table()
    sheet = load_sheet(args.sheet) if args.sheet else None

    files = sorted(p.name for p in SONGS_DIR.glob("*.mp3"))
    if not args.include_trailer:
        files = [f for f in files if not f.startswith("Beacon - Trailer - ")]
    wanted = [f for f in files if all(o.casefold() in f.casefold() for o in args.only)] if args.only else files

    CACHE_DIR.mkdir(exist_ok=True)

    if not args.md_only:
        todo = [f for f in wanted if args.redo or not cache_path(f).exists()]
        print(f"{len(wanted)} songs selected, {len(todo)} to transcribe, {len(wanted) - len(todo)} already done.")
        if todo:
            add_nvidia_dlls()
            try:
                from faster_whisper import WhisperModel
            except ImportError:
                sys.exit("Install it first:  py -m pip install faster-whisper")
            name = pick_model(args.model, args.cpu)
            print(f"Loading model {name} (the first time it downloads, a few GB for large-v3)...")
            model = WhisperModel(name, device="cpu" if args.cpu else "auto", compute_type="auto")
            for i, fn in enumerate(todo, 1):
                print(f"[{i}/{len(todo)}] {fn}", flush=True)
                try:
                    lines, dur = transcribe(model, SONGS_DIR / fn, args.vad)
                except Exception as exc:  # keep going; one bad file shouldn't lose the rest
                    print(f"   failed: {exc}")
                    if re.search(r"cublas|cudnn|cuda|\.dll", str(exc), re.I):
                        sys.exit("\nThe GPU libraries are missing. Run:\n"
                                 "  py -m pip install nvidia-cublas-cu12 nvidia-cudnn-cu12\n"
                                 "then run this again. (Or add --cpu to skip the GPU.)")
                    continue
                cache_path(fn).write_text(
                    json.dumps({"model": name, "duration": dur, "lines": lines}, ensure_ascii=False, indent=1),
                    encoding="utf8",
                )
                print(f"   {len(lines)} lines, {mmss(dur)}")

    n = build_outputs(files, game, stations, sheet)
    print(f"Wrote {OUT_MD} and {OUT_JSON} ({n} songs).")


if __name__ == "__main__":
    main()
