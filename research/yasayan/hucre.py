"""Groups of people alike, thirty or more in each, and how many of them it came true for within eleven months. For each a few sentences that any
of them might have said: `okuyucu.mts` has the product's own reader read those, and `okuyucu.py` holds its chance against the share.
Nothing of a single person is written. Run: python hucre.py <data> <0 build | 1 exam>
"""
import os, sys, json, warnings
import numpy as np, pandas as pd
from hal import panel, marks, A
warnings.filterwarnings('ignore'); D, HALF = sys.argv[1], int(sys.argv[2]); OUT = os.path.dirname(os.path.abspath(__file__)); H = 11
L, P, E = panel(D); ev = marks(L, E); h = pd.read_parquet(D + '/hal.parquet'); M = A.M; S = {k: A.since(L[k]) for k in ('firm', 'pair', 'study', 'work')}; raw = L['raw']
mar = np.stack([raw[f'MAR_STATUS_{A.Y0 + m // 12}.{m % 12 + 1:02d}@XRND'].to_numpy() for m in range(M)], 1) == 2
looks = np.stack([raw[f'EMP_STATUS_{A.Y0 + m // 12}.{min(52, round((m % 12) * 52 / 12) + 2):02d}@XRND'].to_numpy() for m in range(M)], 1) == 4
P = P[(P.id % 2 == HALF) & (P.t + H < M) & (P.t > 0)]; P = P[L['known'][P.i, P.t] & L['known'][P.i, np.minimum(M - 1, P.t + H)]]; i, t = P.i.to_numpy(), P.t.to_numpy(); age = P.age.to_numpy(); W, C, U = (L[k][i, t] for k in ('work', 'pair', 'study')); soon = lambda k: np.array([ev[k][a, b + 1:b + H + 1].any() for a, b in zip(i, t)]); then = lambda k: L[k][i, t + H] == 1
cells = []; word = {(19, 25): '22', (25, 31): '27', (31, 38): '34'}
def put(kind, key, mask, came, says, q):
    n = int(mask.sum()); cells.append(dict(id=f'{kind}:{key}', tur=kind, n=n, pay=round(float(came[mask].mean()), 4) if n >= 30 else None, metin=says, soru=q))
# Out of work and looking.
found = soon('ise_girdi'); d = np.where(W == 0, S['work'][i, t], -1)
for (a, b), y in word.items():
    for (lo, hi), s in {(0, 3): 'iki aydır', (3, 12): 'yedi aydır', (12, 900): 'iki yıldır'}.items(): put('is-arayan', f'{a}-{lo}', (W == 0) & (U == 0) & looks[i, t] & (age >= a) & (age < b) & (d >= lo) & (d < hi), found, [f'{y} yaşındayım, Amerika\'da yaşıyorum.', f'{s[0].upper() + s[1:]} işsizim, iş arıyorum.', 'Okula gitmiyorum.', 'Önümüzdeki on bir ay içinde bir iş bulur muyum bilmiyorum.'], 'Önündeki on bir ay içinde bir işe girdi')
# What they said themselves, in per cent.
B = {'0': (-1, 0, 'yüzde sıfır'), '1-20': (0, 20, 'yüzde on'), '21-49': (20, 49, 'yüzde otuz'), '50': (49, 50, 'yarı yarıya'), '51-89': (50, 89, 'yüzde seksen'), '90-99': (89, 99, 'yüzde doksan beş'), '100': (99, 100, 'yüzde yüz')}
def said(codes): return np.array([h[f'{codes[y]}@{y}'].iat[a] if y in codes else -9 for a, y in zip(i, P.year)]).astype(float)
v = said({2000: 'YEXP-750', 2001: 'YEXP-750A'}); wed = np.array([mar[a, b + 1:b + H + 1].any() for a, b in zip(i, t)]); single = ~mar[i, t] & (age >= 18)
for k, (lo, hi, s) in B.items():
    for c in (0, 1): put('evlenmek', f'{k}-{"birlikte" if c else "ayri"}', single & (v > lo) & (v <= hi) & (C == c), wed, ['20 yaşındayım, Amerika\'da yaşıyorum.', 'Sevgilimle aynı evde yaşıyoruz, evli değiliz.' if c else 'Evli değilim, kimseyle birlikte yaşamıyorum.', f'Önümüzdeki bir yıl içinde evlenme ihtimalim bence {s}.'], 'Önündeki on bir ay içinde evlendi')
v = said({2000: 'YEXP-500'}); inn = then('study')
for k, (lo, hi, s) in B.items():
    for c in (0, 1): put('okulda', f'{k}-{"okuyor" if c else "okumuyor"}', (age >= 19) & (v > lo) & (v <= hi) & (U == c), inn, ['20 yaşındayım, Amerika\'da yaşıyorum.', 'Şu an üniversitede okuyorum.' if c else 'Lise bitti, şu an okumuyorum.', f'On bir ay sonra üniversitede okuyor olma ihtimalim bence {s}.'], 'On bir ay sonra üniversitede okuyordu')
v = said({2000: 'YEXP-700'}); wk = then('work')
for k, (lo, hi, s) in {'0-49': (-1, 49, 'yüzde yirmi'), '50': (49, 50, 'yarı yarıya'), '51-89': (50, 89, 'yüzde seksen'), '90-100': (89, 100, 'yüzde yüz')}.items():
    for c in (0, 1): put('calisiyor', f'{k}-{"iste" if c else "issiz"}', (age >= 19) & (v > lo) & (v <= hi) & (W == c) & (L['study'][i, t + H] == 0), wk, ['20 yaşındayım, Amerika\'da yaşıyorum, okula gitmiyorum.', 'Bir işim var.' if c else 'Şu an çalışmıyorum.', f'On bir ay sonra bir işte çalışıyor olma ihtimalim bence {s}.'], 'On bir ay sonra bir işte çalışıyordu')
v = said({2000: 'YEXP-900', 2001: 'YEXP-900A'}); born = np.array([ev['cocuk'][a, min(M - 1, b + 9):min(M, b + 20)].any() for a, b in zip(i, t)])
for k, (lo, hi, s) in {'0': (-1, 0, 'yüzde sıfır'), '1-49': (0, 49, 'yüzde on beş'), '50': (49, 50, 'yarı yarıya'), '51-100': (50, 100, 'yüzde doksan')}.items(): put('hamile', k, (P.woman.to_numpy() == 1) & (age >= 18) & (v > lo) & (v <= hi), born, ['20 yaşında bir kadınım, Amerika\'da yaşıyorum.', f'Önümüzdeki bir yıl içinde hamile kalma ihtimalim bence {s}.'], 'Önündeki on bir ay içinde hamile kaldı ve çocuğu oldu')
# The place they work at: liked or not, and for how long they have been there.
sat = np.full(len(P), np.nan)
for y in np.unique(P.year):
    m = (P.year == y).to_numpy(); ids = i[m]; c = f'YEMP-101200.01@{y}'
    if c in h: x = h[c].to_numpy()[ids].astype(float); sat[m] = np.where((x >= 1) & (x <= 5), x, np.nan)
same = np.array([L['firm'][a, b] == L['firm'][a, b + H] and not ev['isten_cikti'][a, b + 1:b + H + 1].any() and not ev['is_degisti'][a, b + 1:b + H + 1].any() for a, b in zip(i, t)]); ten = S['firm'][i, t]
for (lo, hi), s in {(0, 12): 'altı aydır', (12, 48): 'iki yıldır', (48, 900): 'altı yıldır'}.items():
    for (x0, x1), q in {(1, 1): 'İşimi çok seviyorum.', (3, 3): 'İşim idare eder, ne iyi ne kötü.', (4, 5): 'İşimi sevmiyorum.'}.items(): put('isyeri', f'{lo}-{x0}', (W == 1) & (U == 0) & (age >= 22) & (age < 36) & (ten >= lo) & (ten < hi) & (sat >= x0) & (sat <= x1), same, [f'28 yaşındayım, Amerika\'da yaşıyorum, {s} aynı işyerindeyim.', q, 'Önümüzdeki on bir ay boyunca bu işyerinde kalır mıyım bilmiyorum.'], 'On bir ay sonra hâlâ aynı işyerindeydi, hiç ayrılmadı')
stay = ~soon('ayrildi'); long = S['pair'][i, t]; mood = P.mood.to_numpy()
for m, ms in ((0, 'Sevgilimle aynı evde yaşıyoruz, evli değiliz'), (1, 'Evliyim')):
    for (lo, hi), s in {(0, 24): 'bir yıldır', (24, 72): 'dört yıldır', (72, 900): 'sekiz yıldır'}.items():
        for b, bs in ((0, 'Son bir ayda çoğu zaman iyiydim, mutluydum.'), (1, 'Son bir ayda çoğu zaman mutsuzdum, moralim bozuktu.')): put('birlikte', f'{"evli" if m else "sevgili"}-{lo}-{"kotu" if b else "iyi"}', (C == 1) & (mar[i, t] == bool(m)) & (long >= lo) & (long < hi) & ((mood < 58) if b else (mood >= 75)) & (age >= 20) & (age < 38), stay, ['28 yaşındayım, Amerika\'da yaşıyorum.', f'{ms}, {s}.', bs, 'Bir yıl sonra hâlâ birlikte olur muyuz, onu soruyorum.'], 'On bir ay boyunca ayrılmadılar, hâlâ birlikte yaşıyorlardı')
# Groups nobody looked at before the exam: their sentences are written in the build half, their shares are counted in the exam half only.
old = len(cells); let_ = np.zeros((L['n'], M), bool)
from hal import FORCED
e = E[E.why.isin(FORCED)]; let_[e.i, e.t] = True; ago = lambda x, n: np.stack([x[i, np.maximum(0, t - j)] for j in range(n)], 1).any(1); wo = P.woman.to_numpy(); out5 = np.stack([raw[f'EMP_STATUS_{A.Y0 + m // 12}.{min(52, round((m % 12) * 52 / 12) + 2):02d}@XRND'].to_numpy() for m in range(M)], 1) == 5; US = "Amerika'da yaşıyorum"
for (a, b), y in word.items():
    ag = (age >= a) & (age < b)
    put('cikarildim', f'{a}', ag & (W == 0) & ago(let_, 3), found, [f'{y} yaşındayım, {US}.', 'Geçen ay işten çıkarıldım, şu an işsizim.', 'On bir ay içinde yeni bir işe girer miyim bilmiyorum.'], 'Önündeki on bir ay içinde bir işe girdi')
    put('yeni-ayrildim', f'{a}', ag & (C == 0) & ago(ev['ayrildi'], 4), then('pair'), [f'{y} yaşındayım, {US}.', 'İki ay önce birlikte yaşadığım kişiden ayrıldım, evden çıktım.', 'Bir yıla kalmadan yeniden biriyle aynı evde yaşar mıyım bilmiyorum.'], 'On bir ay sonra biriyle aynı evde yaşıyordu')
    put('yeni-tasindim', f'{a}', ag & ago(ev['tasindi'], 3), soon('tasindi'), [f'{y} yaşındayım, {US}.', 'Geçen ay başka bir şehre taşındım.', 'Bir yıla kalmadan yine başka bir şehre taşınır mıyım bilmiyorum.'], 'Önündeki on bir ay içinde yeniden başka bir şehre taşındı')
    put('yeni-is', f'{a}', ag & (W == 1) & (U == 0) & (ten < 3), same, [f'{y} yaşındayım, {US}.', 'Geçen ay yeni bir işe başladım.', 'Bir yıl sonra hâlâ bu işyerinde olur muyum bilmiyorum.'], 'On bir ay sonra hâlâ aynı işyerindeydi, hiç ayrılmadı')
    put('evde-cocuk', f'{a}', ag & (wo == 1) & (W == 0) & (U == 0) & out5[i, t] & (L['ev'][6].cumsum(1)[i, t] > 0), then('work'), [f'{y} yaşında bir kadınım, {US}.', 'Çalışmıyorum, iş de aramıyorum, evde çocuğuma bakıyorum.', 'Bir yıl sonra çalışıyor olur muyum bilmiyorum.'], 'On bir ay sonra bir işte çalışıyordu')
    put('yeni-evli-cocuk', f'{a}', ag & mar[i, t] & ~mar[i, np.maximum(0, t - 8)] & (L['ev'][6].cumsum(1)[i, t] == 0), soon('cocuk'), [f'{y} yaşındayım, {US}.', 'Birkaç ay önce evlendim, çocuğumuz yok.', 'On bir ay içinde bir çocuğumuz olur mu bilmiyorum.'], 'Önündeki on bir ay içinde bir çocuğu oldu')
    put('yeni-anne-is', f'{a}', ag & (wo == 1) & (W == 1) & ago(ev['cocuk'], 6), then('work'), [f'{y} yaşında bir kadınım, {US}.', 'Dört aylık bir bebeğim var, bir işte çalışıyorum.', 'Bir yıl sonra hâlâ çalışıyor olur muyum bilmiyorum.'], 'On bir ay sonra bir işte çalışıyordu')
for (lo, hi), s_ in {(0, 12): 'Üniversiteye bu yıl başladım.', (12, 30): 'Üniversitede ikinci yılımdayım.', (30, 60): 'Üniversitede dördüncü yılımdayım.'}.items(): put('ogrenci', f'{lo}', (U == 1) & (age >= 18) & (age < 25) & (S['study'][i, t] >= lo) & (S['study'][i, t] < hi), inn, [f'21 yaşındayım, {US}.', s_, 'On bir ay sonra hâlâ üniversitede okuyor olur muyum bilmiyorum.'], 'On bir ay sonra üniversitede okuyordu')
for (a, b), y in {(18, 22): '20', (22, 28): '24'}.items(): put('okulu-birakti', f'{a}', (U == 0) & (age >= a) & (age < b) & ago(ev['okul_bitti'], 6), inn, [f'{y} yaşındayım, {US}.', 'Birkaç ay önce üniversiteden ayrıldım, şu an okumuyorum.', 'Bir yıl içinde okula döner miyim bilmiyorum.'], 'On bir ay sonra üniversitede okuyordu')
for c in cells[old:]: c['kume'] = 'yeni'
if HALF == 0: json.dump([dict(id=c['id'], tur=c['tur'], metin=c['metin'], soru=c['soru'], kume='yeni') for c in cells[old:]], open(f'{OUT}/yeni-hucre.json', 'w'), indent=1, ensure_ascii=False); print('bakılmamış gruplar', len(cells) - old, 'en azı', min(c['n'] for c in cells[old:])); cells = cells[:old]
cells = [c for c in cells if c['pay'] is not None]; r = np.random.default_rng(11); key = sorted({c['id'] for c in cells})
if HALF == 0:
    for kind in sorted({c['tur'] for c in cells}):
        own = [c for c in cells if c['tur'] == kind]; order = r.permutation(len(own))
        for n, j in enumerate(order): own[j]['kume'] = 'kur' if n % 2 == 0 else 'dene'
json.dump(cells, open(f'{OUT}/{"kur" if HALF == 0 else "sinav"}-hucre.json', 'w'), indent=1, ensure_ascii=False)
for c in cells: print(f"{c['id']:32s} n {c['n']:5d}  %{100 * c['pay']:5.1f}  {c.get('kume', '')}")
