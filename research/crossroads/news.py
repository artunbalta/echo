"""The world's news: GDELT writes down every article it sees, in 65 languages, every fifteen minutes, and publishes the
files for anybody to download. This reads the files of the last days one after another, keeps what touches a crossroads
and counts the rest. Nothing about whoever reads them here leaves this computer.
  news.py OUT.json [days=7] [every=30 minutes]"""
import io, json, re, sys, urllib.request, zipfile, html, datetime as dt
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
out = sys.argv[1]; days = float(sys.argv[2]) if len(sys.argv) > 2 else 7; every = int(sys.argv[3]) if len(sys.argv) > 3 else 30
R = {k: re.compile(v, re.I) for k, v in {
 'doktora': r"\bph\.?d\b|\bdoctora(l|te|tes)\b|\bdoktora(ya|da|nın|lı|sı|sını)?\b|doktorant|doctorant|doctorado|dottorato|graduate (students?|school)|postdoc|(research|science|university) funding|grad school",
 'yukseklisans': r"master'?s? (degree|program|student)|master’s|yüksek lisans|postgraduate|graduate program",
 'is': r"entry[- ]level|new grad(uate)?s?\b|recent (college )?grad|graduate (jobs|hiring|recruit|scheme|role)|(college|university) graduates|youth (un)?employment|young workers|job market|hiring (freeze|slows|slump|surge)|yeni mezun|genç işsiz|işsizlik|istihdam|işe alım|mühendis (alım|maaş|işsiz)|asgari ücret",
 'girisim': r"\bstart-?ups?\b|seed (round|funding)|series a\b|young (founder|entrepreneur)|small business(es)? (clos|fail|surviv)|girişimci|girişim sermaye|yatırım turu|teknopark|tekno-?girişim|kosgeb|venture capital",
 'yarisma': r"hackathon|teknofest|(student|university|startup|pitch|robotics|engineering|business plan) (competition|contest|challenge)|tübitak.*yarışma|(öğrenci|üniversite|proje|girişim).*yarışma",
 'arkadas': r"loneliness|friendships?\b|social isolation|yalnızlık|arkadaşlık|dostluk",
 'tasinma': r"(student|graduate|skilled worker|work) visa|international students?|brain drain|beyin göçü|yurt dışına (göç|giden)|expat",
}.items()}
now = dt.datetime.now(dt.timezone.utc).replace(second=0, microsecond=0) - dt.timedelta(minutes=60); now -= dt.timedelta(minutes=now.minute % 15)
stamps = [now - dt.timedelta(minutes=every * k) for k in range(int(days * 1440 / every))]
def one(job):
    t, tr = job; url = f"https://data.gdeltproject.org/gdeltv2/{t:%Y%m%d%H%M%S}{'.translation' if tr else ''}.gkg.csv.zip"
    for k in range(3):
        try: b = urllib.request.urlopen(urllib.request.Request(url, headers={'user-agent': 'research-reader/1.0'}), timeout=90).read(); break
        except Exception as e:
            if '404' in str(e): return 0, []
    else: return -1, []
    n, keep = 0, []
    with zipfile.ZipFile(io.BytesIO(b)) as z:
        for line in io.TextIOWrapper(z.open(z.namelist()[0]), encoding='utf-8', errors='replace'):
            c = line.rstrip('\n').split('\t')
            if len(c) < 27: continue
            n += 1; m = re.search(r'<PAGE_TITLE>(.*?)</PAGE_TITLE>', c[26])
            if not m: continue
            title = html.unescape(m[1]).strip(); hit = [k for k, r in R.items() if r.search(title)]
            if hit: lang = re.search(r'srclc:(\w+)', c[25] or ''); keep.append(dict(title=title, url=c[4], site=c[3], date=c[1][:8], lang=lang[1] if lang else 'eng', tone=float(c[15].split(',')[0] or 0), topics=hit, land=Counter(x.split('#')[2] for x in c[9].split(';') if x.count('#') > 2).most_common(1)[0][0] if c[9] else ''))
    return n, keep
jobs = [(t, tr) for t in stamps for tr in (False, True)]; seen = lost = 0; by = {}
with ThreadPoolExecutor(3) as ex:
    for k, (n, keep) in enumerate(ex.map(one, jobs)):
        if n < 0: lost += 1; continue
        seen += n
        for a in keep:
            key = re.sub(r'\W+', ' ', a['title'].split(' | ')[0].split(' - ')[0].lower()).strip()[:90]; had = by.get(key)
            if had: had['sites'].add(a['site'])
            else: a['sites'] = {a['site']}; by[key] = a
        if k % 60 == 0: print(k, 'of', len(jobs), seen, 'read', len(by), 'kept', lost, 'lost', flush=True)
A = [{**a, 'sites': len(a['sites'])} for a in by.values()]; day = defaultdict(Counter)
for a in A:
    for t in a['topics']: day[t][a['date']] += 1
json.dump({'from': f'{stamps[-1]:%Y-%m-%d}', 'to': f'{stamps[0]:%Y-%m-%d}', 'read': seen, 'lost': lost, 'files': len(jobs), 'kept': len(A), 'days': day, 'articles': A}, open(out, 'w'), ensure_ascii=False); print('read', seen, 'kept', len(A), {t: sum(c.values()) for t, c in day.items()}, 'lost', lost)
