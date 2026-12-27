"""Sesleri, kendi bilgisayarındaki dinleyiciye yazdırır (whisper large-v3-turbo; canlı sitedekiyle aynı açık model). Dinleyiciye, sayfanın yaptığı gibi, o ana kadar masada duran adlar söylenir.
   python3 dinle.py <kayıtlar.json> <wav klasörü> <olc çıktısı> <duyulan.json> <tr|auto> [--adsiz]"""
import json, re, subprocess, sys, time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
M = Path(__file__).parents[2] / 'apps/web/.data/ggml-large-v3-turbo-q5_0.bin'
kay, wav, desk, to, dil = sys.argv[1:6]; adsiz = '--adsiz' in sys.argv; AD = {r['id']: r['adlar'] for t in json.load(open(desk))['anlatanlar'] for r in t['kayitlar']}; t0 = time.time()
def one(i):
    ad = re.sub(r'[^\w ,.\'’&-]', '', ', '.join(AD[i]))[:480]; c = ['/opt/homebrew/bin/whisper-cli', '-m', str(M), '-np', '-nt', '-l', dil, '-f', f'{wav}/{i}.wav'] + ([] if adsiz or not ad else ['--prompt', ad + '.'])
    return i, ' '.join(subprocess.run(c, capture_output=True, text=True, timeout=120).stdout.split())
with ThreadPoolExecutor(3) as p: R = dict(p.map(one, [k['id'] for t in json.load(open(kay)) for k in t['kayitlar']]))
json.dump(R, open(to, 'w'), ensure_ascii=False, indent=1); print(len(R), 'kayıt', round(time.time() - t0), 's', 'boş', sum(not v for v in R.values()))
