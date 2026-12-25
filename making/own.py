"""The clips' own sound, cut for a page that is scrolled: long seamless textures of each place, single moments tied to a frame, and
the crowd's clapping set on the beat of the song's music."""
import json, pathlib, subprocess, sys
import numpy as np, soundfile as sf
from scipy.signal import butter, sosfiltfilt, resample
d = pathlib.Path(__file__).parent; out = pathlib.Path(sys.argv[1]); SR = 48000; rng = np.random.default_rng(17)
src = {n: sf.read(d / f'{n}.wav')[0].T for n in ('brook', 'valley', 'throw', 'collapse', 'sword', 'tent', 'colonnade', 'path')}
def band(x, lo=None, hi=None): 
    if lo: x = sosfiltfilt(butter(2, lo, 'high', fs=SR, output='sos'), x)
    if hi: x = sosfiltfilt(butter(2, hi, 'low', fs=SR, output='sos'), x)
    return x
def lufs(y):
    sf.write(d / 't.wav', np.tile(y, 2 if y.shape[1] < 3 * SR else 1).T, SR)
    o = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', str(d / 't.wav'), '-af', 'ebur128=framelog=quiet', '-f', 'null', '-'], capture_output=True, text=True).stderr
    return float(o.split('I:')[-1].split('LUFS')[0])
def write(name, y, roll):
    full = np.concatenate([y[:, -SR // 2:], y, y[:, :SR // 2]], 1) if roll else y
    sf.write(d / f'own-{name}.wav', full.T.astype(np.float32), SR)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(d / f'own-{name}.wav'), '-c:a', 'libmp3lame', '-b:a', '112k', str(out / f'own-{name}.mp3')], check=True)
def texture(name, clip, ranges, target, length=16, grain=1.3, lap=.45, lo=60, tame=None, hi=None):
    """random overlapping slices of the real sound, laid round a circle, so there is no seam and no pattern to notice"""
    x = band(src[clip], lo, hi); L = int(length * SR); n = int(grain * SR); f = int(lap * SR); step = n - f; count = L // step; step = L / count
    if tame: g = np.minimum(1, tame / (np.abs(x).max(0) + 1e-9)); g = -np.array([(-g)[max(0, i - 480):i + 480].max() for i in range(0, x.shape[1], 240)]); g = np.interp(np.arange(x.shape[1]), np.arange(len(g)) * 240, g); x = x * np.maximum(g, .02)
    w = np.ones(n); w[:f] = np.sin(np.linspace(0, np.pi / 2, f)); w[-f:] = np.cos(np.linspace(0, np.pi / 2, f)); y = np.zeros((2, L)); last = -9
    for i in range(count):
        for _ in range(40):
            a, b = ranges[rng.integers(len(ranges))]; s = rng.uniform(a, max(a, b - grain - .01))
            if abs(s - last) > .25: break
        last = s; s = int(s * SR); g = x[:, s:s + n][:, :n]; g = g[::-1] if rng.random() < .5 else g; at = (int(i * step) + np.arange(g.shape[1])) % L; y[:, at] += g * w[:g.shape[1]]
    for _ in range(2): y *= 10 ** ((target - lufs(y)) / 20)
    p = np.abs(y).max(); y = y if p < .8 else np.tanh(y / p * 1.4) * .8 / np.tanh(1.4)
    write(name, y, True); print(f'{name:8} loop {length:5.1f} s  {lufs(y):6.1f} LUFS  peak {20 * np.log10(np.abs(y).max()):5.1f}  seam {np.abs(y[:, 0] - y[:, -1]).max():.4f}')
def shot(name, clip, a, b, peak=-2., fi=.004, fo=.25, lo=30, hi=None):
    x = band(src[clip], lo, hi)[:, int(a * SR):int(b * SR)].copy(); n = x.shape[1]; i, o = int(fi * SR), int(fo * SR)
    x[:, :i] *= np.sin(np.linspace(0, np.pi / 2, i)) ** 2; x[:, -o:] *= np.cos(np.linspace(0, np.pi / 2, o)) ** 2; x *= 10 ** (peak / 20) / np.abs(x).max()
    write(name, x, False); e = np.abs(x).max(0); print(f'{name:8} shot {n / SR:5.2f} s  loudest at {np.argmax(e) / SR:.2f} s')
texture('valley', 'valley', [(.15, 3.95)], -27)
texture('brook', 'brook', [(.15, 2.5), (2.7, 3.5)], -27, grain=1.1, lo=90, tame=.09, lap=.35)
texture('sword', 'sword', [(.62, 1.66), (2.3, 3.98)], -24, lo=45, hi=2600, grain=1.02, lap=.4)
texture('tent', 'tent', [(.12, 3.98)], -30, lo=70, grain=1.2, tame=.035)
texture('robe', 'colonnade', [(.15, 3.95)], -30, lo=70)
shot('swing', 'throw', .50, 1.25, -4, fi=.08, fo=.3)              # the sling
shot('whistle', 'throw', 1.15, 2.41, -5, fi=.06, fo=.1)            # the stone in the air
shot('strike', 'throw', 2.42, 4.0, -1, fi=.003, fo=.5)             # the blow, and the cry after it
shot('ring', 'sword', 1.66, 2.11, -12, fi=.03, fo=.2, lo=2800)            # the blade, faintly
shot('crash', 'collapse', .05, 2.40, -1, fi=.02, fo=.7)
for k, (a, b) in enumerate(((2.43, 2.90), (2.925, 3.26), (3.28, 3.64), (3.68, 4.0))): shot(f'rubble{k + 1}', 'collapse', a, b, (-6, -8, -7, -14)[k], lo=60, fo=.16)
for k, (a, b) in enumerate(((2.60, 2.85), (3.55, 3.80))): shot(f'drop{k + 1}', 'brook', a, b, (-9, -10)[k], lo=200, fo=.12)
# the crowd: find each clap, put them exactly one beat apart, and build 24 beats from the 6 the clip has
x = band(src['path'], 70); e = np.abs(band(src['path'].mean(0), 2500)); e = np.convolve(e, np.ones(480) / 480, 'same')
claps = [int((t - .07) * SR) + int(np.argmax(e[int((t - .07) * SR):int((t + .09) * SR)])) for t in (.70, 1.23, 1.77, 2.30, 2.85, 3.38, 3.92)]
gaps = np.diff(claps) / SR; print('claps at', [round(c / SR, 3) for c in claps], 'gaps', gaps.round(3), 'mean', gaps.mean().round(4), '=', (60 / gaps.mean()).round(1), 'a minute')
B = SR * 8 // 15; lead = int(.10 * SR); beats = []                                              # one beat = 0.5333 s = 112.5 a minute
for a, b in zip(claps, claps[1:]):
    s = x[:, a - lead - 1200:b - lead + 1200]; n = round(s.shape[1] * B / (b - a)); s = resample(s, n, axis=1); beats.append((s, round(1200 * B / (b - a))))
N = 24; L = N * B; y = np.zeros((2, L)); order = [0, 1, 2, 3, 4, 5]
def lay(i, k, g, swap):
    s, pre = beats[k]; n = s.shape[1]; w = np.ones(n); w[:2 * pre] = np.sin(np.linspace(0, np.pi / 2, 2 * pre)); w[-2 * pre:] = np.cos(np.linspace(0, np.pi / 2, 2 * pre))
    y[:, (i * B - lead - pre + np.arange(n)) % L] += (s[::-1] if swap else s) * w * g
for i in range(N): lay(i, i % 6, 1. if (i // 6) % 2 == 0 else .62, (i // 6) % 2 == 1); lay(i, (i + 3 + (i // 6)) % 6, .55 if (i // 6) % 2 == 0 else .8, (i // 6) % 2 == 0)
for _ in range(2): y *= 10 ** ((-24 - lufs(y)) / 20)
p = np.abs(y).max(); y = y if p < .8 else np.tanh(y / p * 1.6) * .8 / np.tanh(1.6)
write('song', y, True); z = np.convolve(np.abs(band(y.mean(0), 2500)), np.ones(480) / 480, 'same'); f = z[:L // B * B].reshape(-1, B).mean(0); print(f'song     loop {L / SR:5.1f} s  {lufs(y):6.1f} LUFS  claps land {np.argmax(f) / SR * 1000 if np.argmax(f) < B / 2 else (np.argmax(f) - B) / SR * 1000:.0f} ms from the beat')
# how loud each place is at each frame of its clip, so that the texture swells where the clip did
for n in ('valley', 'sword', 'tent', 'colonnade', 'brook', 'path'):
    p = src[n].mean(0) ** 2; k = 9600; r = 10 * np.log10(np.convolve(p, np.ones(k) / k, 'same') + 1e-9); v = r[[min(len(r) - 1, int((f + .5) / 24 * SR)) for f in range(0, 96, 8)]]; print(n, (v - np.percentile(r, 90)).round(0).astype(int).tolist())
