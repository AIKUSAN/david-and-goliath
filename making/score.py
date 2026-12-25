"""The score: one theme for the lyre, told nine ways. Every piece is 8 bars at 72 beats a minute round D, so any two can
sound together while the reader scrolls from one scene to the next. Usage: score.py scene [scene ...]"""
import pathlib, subprocess, sys, re
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt, resample_poly
here = pathlib.Path(__file__).parent; SR = 48000; BEAT = 60 / 72; L = 1_280_000      # 8 bars, exactly
rng = np.random.default_rng(17)
STEP = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
def m(n):
    a = re.match(r'([A-G])(b|#)?(-?\d)', n); return STEP[a[1]] + {'b': -1, '#': 1, None: 0}[a[2]] + 12 * (int(a[3]) + 1)
hz = lambda k: 440 * 2 ** ((k - 69) / 12)
def band(x, lo=None, hi=None, n=2):
    if lo: x = sosfilt(butter(n, lo, 'high', fs=SR, output='sos'), x)
    if hi: x = sosfilt(butter(n, min(hi, SR * .45), 'low', fs=SR, output='sos'), x)
    return x

class Mix:
    def __init__(s): s.dry = np.zeros((2, L)); s.wet = np.zeros((2, L))
    def put(s, x, beat, gain=1., pan=0., wet=.35, human=.010):
        at = int(round((beat * BEAT + rng.normal(0, human)) * SR)); g = gain * 10 ** (rng.normal(0, .5) / 20)
        l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4); i = 0; at %= L
        while i < len(x):                                   # what rings past the end comes back at the start: no seam
            n = min(L - at, len(x) - i); seg = x[i:i + n] * g
            for b, k in ((s.dry, 1.), (s.wet, wet)): b[0, at:at + n] += seg * l * k; b[1, at:at + n] += seg * r * k
            i += n; at = 0
    def out(s, room=2.6, bright=5200, wet=1.):
        n = int(min(room * 1.6, 9) * SR); t = np.arange(n) / SR; ir = np.zeros((2, n)); g = np.random.default_rng(5)
        for lo, hi, k in ((60, 250, 1.0), (250, 900, 1.05), (900, 2600, .8), (2600, bright, .5)):
            for c in (0, 1): ir[c] += band(g.normal(0, 1, n), lo, hi) * np.exp(-6.9 * t / (room * k)) * (.8 if lo == 60 else 1)
        ir *= np.minimum(1, t / .012)[None]; ir /= np.sqrt((ir ** 2).sum(1)).mean()
        for d, a in ((.011, .5), (.019, .4), (.031, .3)): ir[0, int(d * SR)] += a * .25; ir[1, int(d * 1.27 * SR)] += a * .25
        f = np.fft.rfft(ir, L); return s.dry + wet * np.fft.irfft(np.fft.rfft(s.wet) * f, L)

cache = {}
def sample(name):
    if name not in cache:
        sr, x = wavfile.read(here / 'n' / f'{name}.wav'); x = x.astype(float) / np.iinfo(x.dtype).max if x.dtype.kind == 'i' else x.astype(float)
        cache[name] = x.mean(1) if x.ndim > 1 else x
    return cache[name]
def bent(x, semis):                                         # slower and lower, or quicker and higher
    r = 2 ** (semis / 12); i = np.arange(0, len(x) - 1, r); return np.interp(i, np.arange(len(x)), x)
def pluck(kind, k, vel=.7, dur=None):
    have = sorted(int(p.stem.split('_')[1]) for p in (here / 'n').glob(f'{kind}_*.wav')); near = min(have, key=lambda h: abs(h - k))
    x = sample(f'{kind}_{near}'); x = bent(x, k - near) if near != k else x
    x = band(x, 60, 1500 + 7500 * vel ** 1.4) * vel ** 1.3
    if dur: n = int(dur * SR); x = x[:n] * np.interp(np.arange(min(n, len(x))), [0, n * .75, n], [1, 1, 0]) if n < len(x) else x
    return x
def hit(name, takes, vel=.7, semis=0., hi=None, lo=None):
    x = sample(f'{name}_{rng.integers(takes)}'); return band(bent(x, semis + rng.normal(0, .25)), lo, hi) * vel

def env(n, a, r, hold=1.): e = np.ones(n) * hold; a, r = min(int(a * SR), n // 2), min(int(r * SR), n // 2); e[:a] *= np.sin(np.linspace(0, np.pi / 2, a)) ** 2; e[n - r:] *= np.cos(np.linspace(0, np.pi / 2, r)) ** 2; return e
def slow(n, rate, depth):                                   # a smooth random wander
    k = max(4, int(n / SR * rate) + 3); return np.interp(np.linspace(0, k - 1, n), np.arange(k), rng.normal(0, depth, k))
def partials(f, amps, bright=None):
    ph = 2 * np.pi * np.cumsum(f) / SR; y = np.zeros(len(f)); top = f.max()
    for i, a in enumerate(amps, 1):
        if i * top > 15000 or a < 1e-4: continue
        y += a * np.sin(i * ph + rng.uniform(0, 6.28)) * (bright ** (i - 1) if bright is not None else 1)
    return y
def strings(k, beats, vel=.6, a=.35, r=.6, dark=1., trem=0., voices=5):
    n = int((beats * BEAT + r * .8) * SR); y = np.zeros(n); t = np.arange(n) / SR; f0 = hz(k)
    amps = [i ** -1.05 * np.exp(-(i * f0) / (3300 * dark)) * (1 + .5 * np.exp(-((i * f0 - 480) / 220) ** 2) + .35 * np.exp(-((i * f0 - 1100) / 400) ** 2)) for i in range(1, 40)]
    for _ in range(voices):
        f = f0 * 2 ** ((rng.normal(0, 5) + slow(n, 1.5, 3) + 7 * np.sin(2 * np.pi * rng.uniform(4.9, 5.7) * t + rng.uniform(0, 6)) * np.minimum(1, t / .8)) / 1200)
        y += partials(f, amps)
    if trem: y *= 1 - trem * (.5 + .5 * np.sin(2 * np.pi * 11.3 * t + slow(n, 3, .8)))
    return y * env(n, a, r) * vel / voices * (1 + slow(n, 1.2, .06))
def choir(k, beats, vel=.6, vowel='a', a=.5, r=.9, voices=6, high=False):
    n = int((beats * BEAT + r * .8) * SR); t = np.arange(n) / SR; y = np.zeros(n); f0 = hz(k)
    F = {'a': ((730, 90, 1), (1150, 110, .55), (2700, 170, .22), (3400, 220, .12)), 'o': ((430, 80, 1), (820, 100, .42), (2600, 170, .10), (3300, 220, .06)), 'u': ((330, 70, 1), (700, 90, .16), (2500, 170, .04), (3200, 200, .02))}[vowel]
    for _ in range(voices):
        sh = rng.normal(1.13 if high else 1, .025); amps = [i ** -.95 * sum(g / (1 + ((i * f0 - c * sh) / b) ** 2) for c, b, g in F) for i in range(1, 46)]
        f = f0 * 2 ** ((rng.normal(0, 8) + slow(n, 2.5, 6) + 16 * np.sin(2 * np.pi * rng.uniform(4.7, 5.8) * t + rng.uniform(0, 6)) * np.clip((t - .3) / .9, 0, 1)) / 1200)
        d = int(rng.uniform(0, .05) * SR); y += np.roll(partials(f, amps), d) * (1 + slow(n, 4, .08))
    breath = band(rng.normal(0, 1, n), 900, 5200) * .018; return (y / voices * 1.6 + breath) * env(n, a, r) * vel
def flute(k, beats, vel=.6, a=.09, r=.22, scoop=45):         # an end-blown reed flute: breath, a scoop into the note, late vibrato
    n = int((beats * BEAT + r * .7) * SR); t = np.arange(n) / SR; e = env(n, a, r) * (1 + slow(n, 3, .05)); f0 = hz(k)
    f = f0 * 2 ** ((-scoop * np.exp(-t / .05) + slow(n, 2, 4) + 20 * np.sin(2 * np.pi * 5.1 * t) * np.clip((t - .35) / .8, 0, 1)) / 1200)
    y = partials(f, [1, .42, .26, .09, .06, .03, .015]); b = rng.normal(0, 1, n)
    b = band(b, f0 * .8, f0 * 2.6) * .30 + band(b, 2500, 8000) * .045
    return (y * .55 + b * (.35 + .65 * np.exp(-t / .09))) * e * vel
def horn(k, beats, vel=.7, a=.12, r=.35, fall=0):            # a ram's horn: swells bright, starts below the note
    n = int((beats * BEAT + r * .7) * SR); t = np.arange(n) / SR; e = env(n, a, r); f0 = hz(k)
    f = f0 * 2 ** ((-170 * np.exp(-t / .055) + slow(n, 5, 7) + 9 * np.sin(2 * np.pi * 4.6 * t) - fall * np.clip((t - t[-1] + .5) / .5, 0, 1) ** 2) / 1200)
    swell = e * (.62 + .38 * np.sin(np.pi * np.clip(t / t[-1], 0, 1))); amps = [i ** -.35 * np.exp(-((i * f0 - 620) / 900) ** 2 * .8) + .02 for i in range(1, 22)]
    y = partials(f, amps, .70 + .27 * swell); return band(y + band(rng.normal(0, 1, n), 500, 3000) * .05, 90, 6000) * swell * vel * .42

THEME = [('D4', 1), ('A4', 1.5), ('G4', .5), ('A4', 1), ('Bb4', 1), ('A4', 1), ('G4', 1), ('F4', 1), ('G4', 1.5), ('F4', .5), ('Eb4', 1), ('F4', 1), ('D4', 4),
         ('F4', 1), ('A4', 1), ('C5', 1.5), ('Bb4', .5), ('A4', 1), ('G4', .5), ('A4', .5), ('Bb4', 1), ('A4', 1), ('G4', 1), ('F4', 1), ('Eb4', 1.5), ('F4', .5), ('D4', 4)]
BRIGHT = [('E4' if n == 'Eb4' else n, b) for n, b in THEME]      # the same tune without its dark second note
TURN = {'D4': 'F4', 'A4': 'C5', 'G4': 'Bb4', 'Bb4': 'D5', 'F4': 'A4', 'E4': 'G4', 'C5': 'E5'}
MAJOR = [(TURN[n], b) for n, b in BRIGHT]                     # and turned from minor to major, for the friendship
def tune(notes, at=0., speed=1.):
    for n, b in notes: yield at, (m(n) if n else None), b * speed; at += b * speed
ARP = {'Dm': (50, 57, 62, 65, 69, 65, 62, 57), 'Bb': (53, 58, 62, 65, 70, 65, 62, 58), 'Eb': (51, 58, 63, 67, 70, 67, 63, 58), 'F': (53, 60, 65, 69, 72, 69, 65, 60),
       'C': (48, 55, 60, 64, 67, 64, 60, 55), 'Gm': (55, 58, 62, 67, 70, 67, 62, 58)}
PAD = {'Dm': (38, 50, 57), 'Bb': (46, 53, 62), 'Eb': (39, 51, 58), 'F': (41, 53, 60), 'C': (36, 48, 55), 'Gm': (43, 50, 58), 'A': (45, 52, 57)}

def cover(x):
    x.put(strings(38, 32, .34, 2, 2, .5), 0, wet=.6); x.put(strings(45, 32, .20, 3, 2, .5), 0, pan=.2, wet=.6)
    for b, k, v in ((0, 62, 'u'), (8, 58, 'u'), (16, 65, 'u'), (24, 62, 'u')): x.put(choir(k, 8, .30, v, 2.2, 2.2), b, pan=-.25, wet=1.1); x.put(choir(k - 5, 8, .22, v, 2.4, 2.2), b, pan=.25, wet=1.1)
    for at, k, b in tune(THEME[:8]): x.put(pluck('harp', k, .55), at, .30, -.12, .7)
    for at, k, b in tune(THEME[13:21], 16): x.put(pluck('harp', k, .5), at, .27, -.12, .7)
    for b in (12, 28): x.put(pluck('harp', 62, .5), b, .28, -.1, .7); x.put(pluck('harp', 50, .5), b, .26, .05, .7)
    for b in (0, 16): x.put(hit('kick-deep', 3, .5, -5, 300), b, .30, 0, .9)
    return dict(room=4.2, wet=.75), -24.5
def brook(x):
    for bar, c in enumerate(('Dm', 'Bb', 'C', 'F', 'F', 'Dm', 'C', 'Dm')):
        for i, k in enumerate(ARP[c]): x.put(pluck('harp', k + 12 * (i % 4 == 3), .46 + .12 * (i == 0) + .05 * (i == 4)), bar * 4 + i / 2, .19, .22, .45, .012)
        x.put(strings(PAD[c][0], 4, .07, .9, 1.2, .5), bar * 4, wet=.7); x.put(strings(PAD[c][2], 4, .07, .9, 1.2, .6), bar * 4, pan=-.3, wet=.7)
    for at, k, b in tune(BRIGHT): x.put(pluck('harp', k + 12, .78), at, .38, -.18, .5)
    for at, k, b in tune([('A4', .5), ('Bb4', .5), ('A4', 1), ('G4', .5), ('F4', 1)], 12.5): x.put(flute(k + 12, b, .34), at, .55, .35, .9)
    for at, k, b in tune([('D5', .5), ('C5', .5), ('A4', 1), ('G4', .5), ('A4', 1)], 28.5): x.put(flute(k + 12, b, .32), at, .55, .35, .9)
    return dict(room=2.4, wet=.6), -22.5
def champion(x):
    for bar in range(8):
        for b, v in ((0, 1), (1.5, .55), (2, .85)) + (((3, .6), (3.5, .7)) if bar % 2 else ()):
            x.put(hit('kick-deep', 3, v, -4, 900), bar * 4 + b, .62, 0, .5); x.put(hit('tom-floor', 4, v, -6, 1400), bar * 4 + b, .42, -.2, .6)
        for i in range(8): x.put(strings(39 if (bar % 4 == 2 and i > 3) else 38, .32, .42 + .1 * (i % 4 == 0), .02, .10, .75, voices=4), bar * 4 + i / 2, .8, .1 * (-1) ** i, .4)
        x.put(strings(26, 4, .30, .4, .8, .35), bar * 4, wet=.3)
    for at, k, b in tune([('D3', 4), ('D3', 2), ('Eb3', 2), ('D3', 4), ('C3', 2), ('D3', 2), ('F3', 4), ('Eb3', 4), ('D3', 8)]):
        x.put(choir(k - 12, b, .55, 'o', .25, .6), at, .9, -.2, .8); x.put(choir(k, b, .50, 'o', .25, .6), at, .8, .25, .8)
    for at, k, b in list(tune([('D3', .5), ('A3', 3)], 0)) + list(tune([('D3', .5), ('A3', 1.5), ('Bb3', .5), ('A3', 2.5)], 16)): x.put(horn(k, b, .8, fall=60 * (b > 2)), at, .62, .4, 1.)
    for at, k, b in tune([('Eb3', .5), ('D3', 3)], 28): x.put(horn(k, b, .5), at, .5, .4, 1.)
    return dict(room=3.4, wet=.75), -19.5
def i0(b): return b % 2 == 0
def stone(x):
    run = (50, 50, 51, 50, 50, 53, 51, 50, 50, 50, 51, 50, 57, 55, 53, 51)
    for bar in range(8):
        lift = (bar % 4) / 3
        for i, k in enumerate(run): x.put(pluck('oud', k - 12 * (i % 4 == 0 and bar % 2), .50 + .22 * (i % 4 == 0) + .14 * lift, .30), bar * 4 + i / 4, .50 + .16 * lift, .25 * (-1) ** i, .30, .005)
        for b, v in ((0, 1), (.45, .6), (2, .9), (2.45, .55)): x.put(hit('kick-deep', 3, v, -2, 420), bar * 4 + b, .62, 0, .35)
        for i in range(16):
            if bar % 4 > 1: x.put(hit('tom-mid', 3, .20 + .45 * ((bar % 4 - 2) * 16 + i) / 32, -3, 2400), bar * 4 + i / 4, .42, -.3, .5, .006)
        x.put(pluck('harp', 74 if i0(bar) else 75, .7, .25), bar * 4 + 3.5, .22, .3, .5); x.put(strings(38, 4, .20, .3, .5, .6, trem=.6), bar * 4, wet=.4); x.put(strings((74, 74, 75, 75)[bar % 4], 4, .05 + .08 * lift, .8, .5, 1.2, trem=.85), bar * 4, 1, .35, .8)
        x.put(strings((69, 70, 70, 72)[bar % 4], 4, .045 + .07 * lift, .8, .5, 1.2, trem=.85), bar * 4, 1, -.35, .8)
    return dict(room=2.0, wet=.55), -20
def fall(x):
    for bar, (c, lo) in enumerate((('Dm', 38), ('C', 36), ('Bb', 34), ('A', 33), ('Dm', 38), ('C', 36), ('Gm', 31), ('A', 33))):
        x.put(strings(lo, 4, .40, .6, 1.4, .45), bar * 4, wet=.6)
        for i, k in enumerate(PAD[c][1:]): x.put(strings(k, 4, .17, .9, 1.4, .6), bar * 4, 1, -.3 + .6 * i, .8); x.put(choir(k + (12 if k < 52 else 0), 4, .26, 'u', 1.1, 1.4), bar * 4, 1, .3 - .6 * i, 1.)
    for b, v in ((0, 1), (8, .45), (16, .8), (24, .4)): x.put(hit('kick-deep', 3, v, -7, 500), b, .95, 0, .9); x.put(hit('tom-floor', 4, v, -9, 700), b, .5, .1, 1.)
    for at, k, b in list(tune([('A4', 2), ('G4', 1), ('F4', 1), ('Eb4', 3), ('F4', 1), ('D4', 3.5)], 4)) + list(tune([('D5', 2), ('C5', 1), ('Bb4', 1), ('A4', 3), ('G4', 1), ('A4', 3.5)], 20)): x.put(flute(k, b, .5, .16, .4, 60), at, .62, .1, 1.1)
    return dict(room=4.6, wet=.8), -22
def sword(x):
    for bar, c in enumerate(('Dm', 'F', 'C', 'Dm', 'Bb', 'F', 'C', 'Dm')):
        for b, v in ((0, 1), (1, .5), (2, .85), (3, .55), (3.5, .5)): x.put(hit('kick-deep', 3, v, -2, 900), bar * 4 + b, .60, 0, .4); x.put(hit('tom-floor', 4, v, -3, 2200), bar * 4 + b, .34, -.25, .5)
        for i in range(8): x.put(hit('tambourine-shake', 3, .35 + .3 * (i % 2), 0, None, 900), bar * 4 + i / 2, .13, .4, .4)
        for i, k in enumerate(PAD[c]): x.put(strings(k, 4, .36, .12, .5, 1.), bar * 4, 1, (-.4, 0, .4)[i], .5); x.put(choir(k + 12, 4, .34, 'a', .18, .6), bar * 4, .9, (.3, -.3, .1)[i], .8)
        for i, k in enumerate(ARP[c][:5]): x.put(pluck('harp', k + 12, .8), bar * 4 + i * .035, .22, .15, .4, .002)
    for at, k, b in tune(BRIGHT): x.put(horn(k, b * .96, .8, .07, .18), at, .60, .15, .7); x.put(horn(k - 12, b * .96, .6, .07, .18), at, .42, -.3, .7); x.put(strings(k + 12, b, .42, .06, .25, 1.3), at, 1, -.15, .5)
    return dict(room=2.8, wet=.62), -18.5
def tent(x):
    x.put(strings(50, 32, .05, 3, 2, .4), 0, wet=.5)
    for at, k, b in tune(BRIGHT[:13], 0, 2): x.put(pluck('harp', k, .58), at, .42, -.08, .45, .02)
    for bar, (k, up) in enumerate(((50, 57), (50, 62), (53, 58), (53, 60), (48, 55), (48, 60), (50, 57), (53, 57))): x.put(pluck('harp', k, .46), bar * 4, .32, .1, .45, .02); x.put(pluck('harp', up, .38), bar * 4 + 1.5, .24, .18, .45, .02)
    for b, k in ((3, 69), (11, 65), (19, 63), (27, 65), (29.5, 69), (30.25, 74)): x.put(pluck('harp', k, .34), b, .22, .2, .6, .02)
    return dict(room=1.5, bright=3800, wet=.55), -25
def robe(x):
    under = {77: 69, 72: 65, 70: 67, 74: 70, 69: 65, 67: 64, 65: 60, 76: 72}
    for bar, c in enumerate(('F', 'Bb', 'C', 'F', 'F', 'Bb', 'C', 'F')):
        for i, k in enumerate(PAD[c][1:]): x.put(strings(k, 4, (.10, .10)[i], .8, 1.1, .8), bar * 4, 1, (-.35, .35)[i], .7)
        for i, k in enumerate(ARP[c]): x.put(pluck('oud', k, .50 + .12 * (i == 0)), bar * 4 + i / 2, .24, .35, .4, .012)
    for at, k, b in tune(MAJOR): x.put(pluck('harp', k + 12, .74), at, .36, -.35, .45); x.put(pluck('oud', under[k], .66), at, .34, .30, .45, .016)
    for at, k, b in tune(MAJOR[13:], 16): x.put(flute(k + 12, b, .24, .12, .3, 30), at, .42, 0, .9)
    return dict(room=2.0, wet=.5), -21.5
def song(x):
    line = [(n, b / 2) for n, b in BRIGHT]
    for bar in range(8):
        for h in (0, 2):
            for i, kind, v in ((0, 'd', 1), (1, 't', .5), (3, 't', .6), (4, 'd', .85), (6, 't', .7)) + (((7, 't', .4),) if h else ()):
                if kind == 'd': x.put(hit('tom-floor', 4, v, 1, 2600), bar * 4 + h + i / 4, .50, -.1, .3, .006); x.put(hit('kick-deep', 3, v, 2, 500), bar * 4 + h + i / 4, .34, 0, .2, .006)
                else: x.put(hit('clap-hands', 3, v, -5, 4500, 300), bar * 4 + h + i / 4, .20, -.25, .3, .006)
        for i in range(16): x.put(hit('tambourine-shake' if i % 4 != 2 else 'tambourine-hit', 3, (.30, .22, .75, .22)[i % 4], 0, None, 700), bar * 4 + i / 4, .17, .38, .3, .007)
        for i in (1, 3): x.put(hit('clap-group', 4, .8), bar * 4 + i, .24, .1, .5, .012); x.put(hit('clap-hands', 3, .6), bar * 4 + i, .16, -.45, .5, .02)
    for bar, c in enumerate(('Dm', 'C', 'F', 'C', 'Dm', 'C', 'F', 'Dm')):
        for i, k in enumerate((ARP[c][0] - 12 if ARP[c][0] > 50 else ARP[c][0] - 0, ARP[c][1], ARP[c][0], ARP[c][1])): x.put(pluck('oud', k, .75, .7), bar * 4 + i, .34, .2, .25)
        for i in range(8): x.put(pluck('harp', ARP[c][2 + i % 3], .55, .5), bar * 4 + i / 2 + .25 * (i % 2), .15, -.4, .35)
    for at, k, b in list(tune(line)) + list(tune(line, 16)): x.put(flute(k + 12, b * .92, .52, .03, .08, 60), at, .55, -.12, .5, .008); x.put(pluck('harp', k + 12, .8), at, .24, .1, .35, .008)
    for at, k, b in tune(line, 16): x.put(choir(k + 12, b * .95, .55, 'a', .05, .12, 7, True), at, .85, .22, .6, .014); x.put(choir(k, b * .95, .40, 'a', .05, .12, 6), at, .7, -.3, .6, .014)
    return dict(room=1.7, wet=.5), -18.5

def loud(path):
    o = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', str(path), '-af', 'ebur128=peak=true:framelog=quiet', '-f', 'null', '-'], capture_output=True, text=True).stderr
    return float(re.findall(r'I:\s+(-?[\d.]+) LUFS', o)[-1]), float(re.findall(r'Peak:\s+(-?[\d.]+)', o)[-1])
def master(y, target, name):
    y = np.stack([band(np.tile(c, 2), 32)[L:] for c in y]); wav = here / f'{name}.wav'
    for _ in range(3):
        wavfile.write(wav, SR, y.T.astype(np.float32)); now, peak = loud(wav); y = y * 10 ** ((target - now) / 20)
        t = .70; over = np.abs(y) > t; y = np.where(over, np.sign(y) * (t + (.89 - t) * np.tanh((np.abs(y) - t) / (.89 - t))), y)      # only the tallest peaks are rounded
    wavfile.write(wav, SR, y.T.astype(np.float32)); now, peak = loud(wav)
    roll = int(.5 * SR); full = np.concatenate([y[:, -roll:], y, y[:, :roll]], 1); wavfile.write(here / f'{name}-roll.wav', SR, full.T.astype(np.float32))
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(here / f'{name}-roll.wav'), '-c:a', 'libmp3lame', '-b:a', '112k', str(here / f'm-{name}.mp3')], check=True)
    seam = np.abs(y[:, 0] - y[:, -1]).max(); print(f'{name:9s} {now:6.1f} LUFS  peak {peak:5.1f}  seam step {seam:.4f}  {(here / f"m-{name}.mp3").stat().st_size // 1000} KB', flush=True)
for name in sys.argv[1:]:
    BEAT, L = (16 / 15, 1_638_400) if name == 'song' else (60 / 72, 1_280_000)          # the crowd in the clip claps 112.5 times a minute: two claps to a beat
    rng = np.random.default_rng(sum(map(ord, name))); x = Mix(); o, target = globals()[name](x); master(x.out(**o), target, name)
