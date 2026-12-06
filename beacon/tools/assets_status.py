"""What's made and what isn't, from ASSETS.md and the assets/ folder.

Run from beacon/:  python tools/assets_status.py

Prints how many rows are done, lists every row still to make (not started, being built, needs a redo,
or still an idea) in the order ASSETS.md gives, and flags rows whose status doesn't match the files.
"""
import os, re, sys

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MARKS = {'✅': 'done', '🔨': 'being built', '⬜': 'not started', '♻️': 'needs a redo', '♻': 'needs a redo', '💭': 'idea'}

def main():
    text = open(os.path.join(HERE, 'ASSETS.md'), encoding='utf-8').read()
    have = {f for f in os.listdir(os.path.join(HERE, 'assets')) if f.endswith('.glb')}
    rows, named, problems = [], set(), []
    for line in text.splitlines():
        if not line.startswith('|') or set(line) <= set('|- '):
            continue
        cells = [c.strip() for c in line.strip('|').split('|')]
        if cells[0] in ('Asset', '#'):
            continue
        status = next((MARKS[m] for m in MARKS if m in line.replace('⬜ not started · ', '')), None)
        if status is None:
            continue
        name = cells[1] if cells[0].isdigit() else cells[0]
        files = set()
        for t in re.findall(r'`([\w.-]+)`', line):   # a model is named with or without .glb (`birch`, `kiss.glb`)
            if t.endswith('.glb') and t[0].isalnum(): files.add(t)
            elif t + '.glb' in have: files.add(t + '.glb')
        named |= files
        rows.append((name, status, files))
        missing = [f for f in files if f not in have]
        if status == 'done' and missing:
            problems.append(f'{name}: marked done, but {", ".join(missing)} is not in assets/')
    done = sum(1 for r in rows if r[1] == 'done')
    print(f'{done} of {len(rows)} made.\n')
    todo = [r for r in rows if r[1] != 'done']
    if todo:
        print('Still to make:')
        for name, status, _ in todo:
            print(f'  - {name} ({status})')
    stray = sorted(f for f in have - named if not re.search(r'_(far|low|test)\.glb$', f))
    for f in stray:
        problems.append(f'assets/{f} is not named in any row')
    if problems:
        print('\nCheck these:')
        for p in problems:
            print('  - ' + p)
    return 1 if problems else 0

if __name__ == '__main__':
    sys.exit(main())
