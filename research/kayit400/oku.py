"""Kayıtları bilgisayarın kendi sesleriyle okur: 16 kHz tek kanal wav. İstenirse aynı kayıt kötü bir odada: yankı, arkada iki kişi, uğultu.
   python3 oku.py <kayıtlar.json> <klasör>            (macOS; dışarı hiçbir şey gitmez)"""
import array, json, os, re, subprocess, sys, wave
from concurrent.futures import ThreadPoolExecutor
SES = {'tr': ['Yelda'], 'karisik': ['Yelda']}; ULKE = [('Hindistan', 'Rishi'), ('India', 'Rishi'), ('Avustral', 'Karen'), ('Austral', 'Karen'), ('İrlanda', 'Moira'), ('Ireland', 'Moira'), ('Güney Afrika', 'Tessa'), ('South Africa', 'Tessa'), ('Nijerya', 'Tessa'), ('Nigeria', 'Tessa'), ('İngiltere', 'Daniel'), ('England', 'Daniel'), ('Birleşik', 'Daniel'), ('UK', 'Daniel'), ('İskoçya', 'Daniel')]
all_, out = json.load(open(sys.argv[1])), sys.argv[2]; os.makedirs(out + '/temiz', exist_ok=True); os.makedirs(out + '/oda', exist_ok=True)
def ses(t): return SES[t['dil']][0] if t['dil'] in SES else next((v for u, v in ULKE if u in t['yer']), 'Samantha')
# Sesler ₦ ve ₹ işaretini okumadan geçiyor; insan parasının adını söyler.
def soz(m): return re.sub(r'₹\s?([\d.,]*\d)', r'\1 rupees', re.sub(r'₦\s?([\d.,]*\d)', r'\1 naira', m))
def soyle(x):
    k, v = x; f = f"{out}/temiz/{k['id']}.wav"
    if not os.path.exists(f): subprocess.run(['say', '-v', v, '-o', f, '--data-format=LEI16@16000', soz(k['metin'])], check=True)
J = [(k, ses(t)) for t in all_ for k in t['kayitlar']]
with ThreadPoolExecutor(6) as p: list(p.map(soyle, J))
def rd(f): w = wave.open(f); return array.array('h', w.readframes(w.getnframes()))
import numpy as np
sn = 0; A = {k['id']: np.frombuffer(rd(f"{out}/temiz/{k['id']}.wav").tobytes(), dtype='<i2').astype('float64') for k, _ in J}; ids = list(A); r = np.random.default_rng(4); rms = lambda a: float(np.sqrt(np.mean(a * a))) or 1.0
for i, n in enumerate(ids):
    a = A[n]; sn += len(a) / 16000; o = a.copy()
    for t, g in ((.013, .5), (.029, .42), (.047, .36), (.083, .27), (.131, .2), (.19, .13)): d = int(16000 * t); o[d:] += g * a[:-d]
    q = rms(o)
    for j, g in ((7, .22), (19, .18)): b = A[ids[(i + j) % len(ids)]]; o += g * q / rms(b) * np.resize(np.roll(b, -5000 * j), len(o))
    h = r.normal(0, .34, len(o)); y = np.zeros(len(o)); acc = 0.0
    k = .94 ** np.arange(200); o += .16 * q * np.convolve(h, k)[:len(o)]
    o *= min(1, 30000 / np.abs(o).max()); w = wave.open(f'{out}/oda/{n}.wav', 'w'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(16000); w.writeframes(o.astype('<i2').tobytes()); w.close()
print(len(ids), 'kayıt', round(sn / 60, 1), 'dakika')
