"""The sound of the film "It nods before you do.", made from nothing but numbers.

    python3 infra/film-sound.py            writes apps/web/public/film/nod.m4a  (needs numpy and ffmpeg)

Every time below is a time in apps/web/src/components/film/frames.ts (BEATS). Change both together.
"""
import pathlib, subprocess, tempfile, wave
import numpy as np

SR, LENGTH = 44100, 30.0
N = int(SR * (LENGTH + 0.4)); L, R = np.zeros(N), np.zeros(N)
rng = np.random.default_rng(4747)

def put(x, at, gain=1.0, pan=0.0):
    i = int(at * SR); n = min(len(x), N - i)
    if n <= 0: return
    a = (pan + 1) * np.pi / 4
    L[i:i + n] += x[:n] * gain * np.cos(a) * 1.414; R[i:i + n] += x[:n] * gain * np.sin(a) * 1.414

def t(d): return np.arange(int(d * SR)) / SR
def hz(m): return 440 * 2 ** ((m - 69) / 12)
def low(x, f):
    """one-pole low-pass, twice"""
    a = 1 - np.exp(-2 * np.pi * f / SR)
    for _ in range(2):
        y = np.empty_like(x); s = 0.0
        for i, v in enumerate(x): s += a * (v - s); y[i] = s
        x = y
    return x
def band(d, lo, hi):
    n = int(d * SR); s = np.fft.rfft(rng.standard_normal(n)); f = np.fft.rfftfreq(n, 1 / SR); s *= np.exp(-((np.log(np.maximum(f, 1)) - np.log((lo * hi) ** .5)) / (np.log(hi / lo) / 2)) ** 2); x = np.fft.irfft(s, n); return x / np.abs(x).max()

def knock(at, gain=0.8, deep=1.0, pan=-0.35):
    x = t(0.5); y = sum(a * np.sin(2 * np.pi * f / deep * x) * np.exp(-x * d) for f, a, d in [(138, 1, 27), (262, .7, 38), (431, .42, 55), (702, .2, 80)])
    click = band(0.012, 700, 4200) * np.linspace(1, 0, int(0.012 * SR)) ** 2; y[:len(click)] += .5 * click
    put(y, at, gain * .55, pan)
def pluck(at, m, gain=0.5, pan=0.0, d=1.9, soft=2600):
    """a plucked string: noise going round a short loop, duller each time"""
    f = hz(m); p = int(SR / f); buf = low(rng.uniform(-1, 1, p), soft); n = int(d * SR); y = np.empty(n); k = 0.997 if m < 62 else 0.9945
    for i in range(n): j = i % p; y[i] = buf[j]; buf[j] = k * .5 * (buf[j] + buf[(j + 1) % p])
    y *= np.exp(-t(d)[:n] * 1.5); y[-400:] *= np.linspace(1, 0, 400); put(y / max(np.abs(y).max(), 1e-6), at, gain * .82, pan)
def hum(at, down, gain=0.5, pan=0.3):
    """mm-hm: the two notes of a nod"""
    for k, (m, w) in enumerate(((down + 3, .17), (down, .34))):
        x = t(w + .22); env = np.minimum(x / .018, 1) * np.exp(-np.maximum(x - w * .55, 0) * 13); f = hz(m)
        put((np.sin(2 * np.pi * f * x) + .34 * np.sin(4 * np.pi * f * x) + .1 * np.sin(6 * np.pi * f * x)) * env, at + k * .23, gain * .36, pan)
def paper(at, d=.45, gain=.3, pan=.35, up=False):
    n = int(d * SR); e = np.sin(np.pi * np.linspace(0, 1, n)) ** (1.2 if up else .7) * (.55 + .45 * np.abs(np.interp(np.arange(n), np.linspace(0, n, 22), rng.uniform(0, 1, 22)))); put(band(d, 2100, 8200) * e, at, gain * .5, pan)
def stamp(at, gain=.9, pan=.3):
    x = t(.5); put(np.sin(2 * np.pi * (52 * x + 9 * (1 - np.exp(-x * 24)) / 2.4)) * np.exp(-x * 11), at, gain, pan); put(band(.03, 300, 2600) * np.linspace(1, 0, int(.03 * SR)) ** 2, at, gain * .45, pan)
def drone(a, b, notes, gain=.16):
    d = b - a; x = t(d); e = np.minimum(np.minimum(x / .9, 1), np.minimum((d - x) / .7, 1)); put(sum(np.sin(2 * np.pi * hz(m) * x + i) * (1 + .18 * np.sin(2 * np.pi * (.31 + .07 * i) * x)) for i, m in enumerate(notes)) * e / len(notes), a, gain * 1.6)
def rush(at, d=.5, gain=.2):
    n = int(d * SR); put(band(d, 160, 900) * np.linspace(0, 1, n) ** 2.2, at, gain)
def tick(at, gain=.2, pan=-.1, m=96):
    x = t(.06); put(np.sin(2 * np.pi * hz(m) * x) * np.exp(-x * 95), at, gain, pan)

# knock, knock, and an eye at the peephole
for a in (0.55, 0.78, 1.01): knock(a, .95)
pluck(1.78, 50, .5, -.3)
# the door, the question, the first nod
rush(2.6, .25, .1); pluck(2.82, 38, .75); pluck(3.35, 57, .42, -.25); pluck(3.6, 62, .42, -.2); pluck(3.85, 65, .42, -.15); hum(4.86, 57, .62); pluck(5.1, 45, .5); pluck(5.6, 38, .45); knock(6.2, .35, 1.25)
# again, and again, and lower every time
for i, (a, m) in enumerate(zip((6.5, 7.2, 7.8, 8.3, 8.7), (55, 53, 50, 46, 43))):
    knock(a - .09, .8 + .05 * i); knock(a + .02, .9 + .05 * i); hum(a + .13, m, .52 - .03 * i); pluck(a, 38 - i, .42)
pluck(9.25, 34, .7, d=2.2); x = t(1.1); put(np.sin(2 * np.pi * (hz(43) * x - 14 * x ** 2)) * np.minimum(x / .05, 1) * np.exp(-x * 2.6), 9.45, .2, .3)
rush(10.02, .55, .3)
# somebody is counting
drone(10.5, 13.5, (38, 45, 50), .15)
for i in range(9): tick(11.05 + .25 * i, .17 if i % 4 else .28, -.2 + .05 * i, 96 if i % 4 else 91)
rush(12.85, .55, .26)
# a guess goes in, and is sealed
pluck(13.42, 50, .55); pluck(13.42, 57, .4, .2); paper(14.0, .62, .34); paper(14.55, .34, .3, up=True); stamp(15.15, .95); pluck(15.2, 38, .7); pluck(15.5, 62, .3, .3)
# each envelope opens on the same word
for a, m in zip((16.2, 16.95, 17.7), (62, 66, 69)): paper(a - .18, .24, .24, .5, True); paper(a + .1, .26, .22, .3, True); pluck(a + .26, m, .55, .25); pluck(a + .26, m - 12, .4, .1); pluck(a + .3, 43 if m != 69 else 45, .4)
# the same knock; this time you sleep through it
pluck(18.78, 38, .6)
for a in (18.95, 19.17): knock(a, .6)
pluck(19.75, 57, .36, -.25); pluck(19.98, 62, .36, -.2); pluck(20.21, 66, .36, -.15); hum(20.86, 66, .6, .08); pluck(20.9, 50, .5); pluck(21.15, 62, .42, .1); pluck(21.4, 69, .38, .15); pluck(21.9, 38, .5); knock(22.42, .3, 1.25)
# a heavier one
for a in (22.75, 23.02): knock(a, 1.15, 1.75); stamp(a, .42, -.3)
drone(23.0, 24.9, (37, 43, 49), .16); pluck(24.36, 74, .34, .05); pluck(24.62, 61, .5, .35); pluck(24.62, 49, .5, .2); pluck(25.5, 57, .34, .3)
# the name
for i, m in enumerate((26, 38, 45, 50, 54, 57, 62)): pluck(26.7 + .028 * i, m, .78 if i < 2 else .55, -.3 + .1 * i, 3.2, 3600)
hum(27.5, 66, .5, 0); pluck(28.1, 74, .3, .2, 1.8); pluck(28.35, 69, .28, -.2, 1.6)

# a small room, then a ceiling
n = int(.95 * SR); wet = []
for ch in (L, R):
    ir = rng.standard_normal(n) * np.exp(-np.arange(n) / SR * 6.8); ir = low(ir, 3600); ir /= np.sqrt((ir ** 2).sum()); size = 1 << int(np.ceil(np.log2(N + n))); wet.append(np.fft.irfft(np.fft.rfft(ch, size) * np.fft.rfft(ir, size), size)[:N])
mix = np.stack([L + .16 * wet[0], R + .16 * wet[1]]); mix /= np.abs(mix).max(); mix = np.tanh(mix * 1.75) / np.tanh(1.75) * .84
fade = int(.35 * SR); end = int(LENGTH * SR); mix = mix[:, :end]; mix[:, -fade:] *= np.linspace(1, 0, fade)
out = pathlib.Path(__file__).resolve().parent.parent / 'apps/web/public/film/nod.m4a'; out.parent.mkdir(parents=True, exist_ok=True)
with tempfile.TemporaryDirectory() as d:
    with wave.open(f'{d}/a.wav', 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix.T * 32767).astype('<i2').tobytes())
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f'{d}/a.wav', '-c:a', 'aac', '-b:a', '112k', '-movflags', '+faststart', '-map_metadata', '-1', str(out)], check=True)
print(out, out.stat().st_size // 1024, 'kB', 'rms', round(float(np.sqrt((mix ** 2).mean())), 3))
