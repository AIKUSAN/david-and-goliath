"""Renders the plucked notes and drum hits the score is built from. Usage: notes.py part/parts"""
import sys, pathlib
from earshot.make import make
here = pathlib.Path(__file__).parent / 'n'; NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B']
jobs = []
for m in range(43, 87):
    if m % 12 in (2, 3, 4, 5, 7, 9, 10, 11, 0): jobs.append(('note/harp', 'a harp note', m, f'harp_{m}', 0))
for m in range(38, 70):
    if m % 12 in (2, 3, 4, 5, 7, 9, 10, 11, 0): jobs.append(('note/nylon_guitar', 'a classical guitar note', m, f'oud_{m}', 0))
for name, words, n in (('tambourine/hit', 'a tambourine hit', 4), ('tambourine/shake', 'a tambourine shaken', 3), ('clap/group', 'a group clapping once', 4), ('clap/hands', 'a hand clap', 3),
                       ('tom/floor', 'a floor tom', 4), ('kick/deep', 'a deep bass drum', 3), ('tom/mid', 'a tom', 3)):
    for k in range(n): jobs.append((name, words, None, f"{name.replace('/', '-')}_{k}", k))
i, n = map(int, sys.argv[1].split('/'))
for sound, words, m, out, seed in jobs[i::n]:
    f = here / f'{out}.wav'
    if f.exists(): continue
    try: make(words, str(f), sound=sound, seed=seed, **({'pitch': f'{NAMES[m % 12]}{m // 12 - 1}'} if m else {}))
    except Exception as e: print(out, type(e).__name__, str(e)[:120])
print('part', i, 'done')
