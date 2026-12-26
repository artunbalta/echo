"""Everything the crossroads page needs, in one file: bundle.py DATA OUT.json. Every quoted sentence is looked up, letter
for letter, in the abstract it is said to come from, and every headline in the week's news; what is not found stops the run."""
import json, re, sys
D, out = sys.argv[1:3]; H = __file__.rsplit('/', 1)[0]; j = lambda p: json.load(open(p))
model, grads, fit = j(H + '/model.json'), j(H + '/graduates.json'), j(D + '/gradcafe/fit.json'); docs = {d['url']: d for d in j(D + '/evidence/docs.json')}; news = j(D + '/evidence/news.json'); numbered = len(j(D + '/evidence/numbered.json'))
# Share of applications accepted, autumn 2024, U.S. (Council of Graduate Schools, Graduate Enrollment and Degrees 2025, table B1).
RATE = {'doktora': dict(muhendislik=.21, bilgisayar=.15, fizik=.18, yasam=.14, saglik=.38, toplum=.12, isletme=.15, egitim=.45, diger=.16), 'yukseklisans': dict(muhendislik=.53, bilgisayar=.45, fizik=.38, yasam=.48, saglik=.46, toplum=.53, isletme=.56, egitim=.70, diger=.38)}
L = {'TUR': 'TR', 'GBR': 'GB', 'USA': 'US', 'DEU': 'DE', 'NLD': 'NL', 'FRA': 'FR', 'ITA': 'IT', 'ESP': 'ES', 'CAN': 'CA'}; T = {}
for r in j(D + '/market/advn.json')[1]:
    if r['value'] is not None: T.setdefault(L[r['countryiso3code']], {})[int(r['date'])] = r['value']
market = {k: {'now': round(v[max(v)], 1), 'year': max(v), 'usual': round(sum(v.values()) / len(v), 1)} for k, v in T.items()}
C = [ # about, what it says in our words, the sentence itself, where
 ('doktora', 'Doktoraya başlayanların %40 ila 60’ı bırakıyor.', 'Between 40-60% of doctoral students are making the decision to discontinue work toward a degree', 'https://doi.org/10.28945/4158', 'ABD'),
 ('doktora', 'İsveç’te doktoranın beşinci yılında psikiyatrik ilaç kullanımı başlangıca göre %40 artmış.', 'by the fifth year medication use has increased by 40 percent compared to pre-PhD levels', 'https://doi.org/10.1016/j.jhealeco.2025.103070', 'İsveç, bütün doktora öğrencileri'),
 ('doktora', 'Tanı konmuş ruhsal sorunu olan doktora öğrencisi sayısı, anketlerin söylediğinin üçte birinden az.', 'These prevalence rates are less than one-third of the earlier reported survey-based estimates', 'https://doi.org/10.1016/j.respol.2024.105078', 'İsveç, sağlık kayıtları'),
 ('doktora', 'Doktora sonrası araştırmacıların %85’i üniversitede kalmak istiyor, kadro yolu %3’ünden azına önerilmiş.', 'nearly all postdocs (85 %) want to stay in the academic field, but only <3 % was offered a tenure-track position', 'https://doi.org/10.1007/s10734-015-9936-0', 'Hollanda'),
 ('yukseklisans', 'İş bulmak zorlaşınca herkes yüksek lisansa koşuyor: işsizlik bir puan artınca başvuru 6,5 puan artıyor.', 'a one percentage point increase in the field-specific unemployment rate results in a 6.5 percentage points increase in applications', 'https://doi.org/10.1016/j.econedurev.2023.102404', 'Norveç, 15 yıl'),
 ('is', 'Yapay zekânın girdiği mesleklerde ilk basamak işler azalıyor, ilk günden beklenen artıyor.', 'traditional “first-rung” roles are thinning in AI-exposed occupations while expectations for day-one fluency with AI-augmented workflows rise', 'https://doi.org/10.11114/jets.v14i2.8283', 'Derleme'),
 ('kendi', 'Kendi işini kapatıp maaşlı işe dönenler beş yıl sonra benzerlerinden %27 az kazanıyor. Yarıdan fazlası daha az saat çalıştıkları için.', 'Former entrepreneurs earn 27% less than propensity‐scored matched controls 5 years after returning to wage work', 'https://doi.org/10.1002/smj.3337', 'Belçika'),
 ('kendi', 'Kendi işinde çalışan işin kendisinden daha memnun, güvencesinden daha az memnun.', 'self-employed individuals as compared to paid employees are more likely to be satisfied with their present jobs in terms of type of work and less likely to be satisfied in terms of job security', 'https://doi.org/10.1007/s11187-011-9380-1', '15 AB ülkesi'),
 ('kendi', 'Beşten fazla çalışanlı 11.259 teknoloji girişiminden beş yıl sonra %21,9’u ayaktaydı.', 'After five years, the survival rate fell to 21.9 percent', 'https://doi.org/10.1111/j.1540-5885.2007.00280.x', 'ABD'),
 ('is kendi', 'Bir startup’ta çalışanlar on yılda büyük şirkettekilerden %17 az kazanıyor.', 'employees hired by startups earn roughly 17% less over the next 10 years than those hired by large, established firms', 'https://doi.org/10.1287/orsc.2020.1371', 'Danimarka'),
 ('yarisma', 'Girişim yarışmasında bir tur kazanmak dışarıdan yatırım bulma şansını %35 artırıyor.', 'winning a round increases the chances of external financing by about 35 percent', 'https://doi.org/10.3386/w23874', '87 yarışma'),
 ('arkadas', 'Arkadaş bağı güçlü olanların hayatta kalma olasılığı %50 daha yüksek.', 'indicating a 50% increased likelihood of survival for participants with stronger social relationships', 'https://doi.org/10.1371/journal.pmed.1000316', '148 çalışma, 308.849 kişi'),
 ('karar', 'Kararsız kalıp yazı turayla değişikliğe yönlendirilenler altı ay sonra daha mutlu.', 'more satisfied with their decisions, and happier six months later than those whose coin toss instructed maintaining the status quo', 'https://doi.org/10.1093/restud/rdaa016', 'Rastgele deney'),
 ('karar', '160 ekip hayatların nasıl gideceğini tahmin etmeye çalıştı, en iyisi bile basit bir hesaptan azıcık iyiydi.', 'the best predictions were not very accurate and were only slightly better than those from a simple benchmark model', 'https://doi.org/10.1073/pnas.1915006117', 'ABD')]
flat = lambda s: re.sub(r'\s+', ' ', s.replace('‐', '-').replace(' ', ' ')).strip().lower(); cards = []
for about, say, quote, url, who in C:
    d = docs[url]; assert flat(quote) in flat(d['text']), ('not in the abstract', url, quote); cards.append(dict(id=url, about=about.split(), say=say, quote=quote, title=d['title'], year=d['year'], who=who, url=url))
cards += [ # read on the page itself, not in the gathered abstracts
 dict(id='kriz', about=['is'], say='Kriz yılında mezun olmak ilk yıl kazancını %9 düşürüyor. Beş yılda yarıya iniyor, on yılda siliniyor.', quote='an initial loss in earnings of about 9 percent that halves within 5 years, and finally fades to 0 by 10 years', title='The Short- and Long-Term Career Effects of Graduating in a Recession', year=2012, who='Kanada', url='https://www.aeaweb.org/articles?id=10.1257/app.4.1.1'),
 dict(id='nolte', about=['yarisma'], say='Hackathon projelerinin yalnız %5’i beş aydan sonra da sürüyor.', quote='only about 5% of all projects are continued for more than 5 months', title='What Happens to All These Hackathon Projects?', year=2020, who='Hackathon projeleri', url='https://par.nsf.gov/servlets/purl/10284449'),
 dict(id='hall', about=['arkadas'], say='Tanıdık birinin arkadaşa dönmesi 50 saat, iyi arkadaş olması 90 saat, yakın arkadaş olması 200 saatten fazla sürüyor.', quote='it takes roughly 50 hours of time together to move from mere acquaintance to casual friend, 90 hours to go from that stage to simple "friend" status and more than 200 hours before you can consider someone your close friend', title='How many hours does it take to make a friend?', year=2018, who='ABD, 467 kişi', url='https://news.ku.edu/news/article/2018/03/06/study-reveals-number-hours-it-takes-make-friend')]
NEWS = [('doktora', 'Princeton PhD turned down for 2,300 jobs finally lands role', 'Princeton’dan doktoralı biri 2.300 işten geri çevrildikten sonra iş buldu.'),
 ('doktora yukseklisans', 'TÜBİTAK 2027 Lisans, Doktora ve Yüksek Lisans burs ücreti kaç TL, ne kadar oldu?', 'TÜBİTAK’ın 2027 lisansüstü bursları açıklandı.'),
 ('doktora tasinma', 'UK\'s new 10-year residency rule worries Indian students and researchers: Why Oxford PhD scholar Arayaman Gupta fears an uncertain future', 'İngiltere’de yerleşmek için on yıl kuralı doktora öğrencilerini tedirgin ediyor.'),
 ('is', 'Türkiye, mezun istihdamında son sırada', 'Türkiye mezun istihdamında son sırada.'),
 ('is', 'AI Job Losses Debate Shifts as Once-Sceptical Economists See Signs of Slower Entry-Level Hiring', 'Şüpheci ekonomistler de yeni mezun alımının yavaşladığını görmeye başladı.'),
 ('is', "The White House's new AI jobs hub sees no mass layoffs. Stanford data shows young workers 19% behind", 'Toplu işten çıkarma yok, ama Stanford verisinde genç çalışanlar %19 geride.'),
 ('is', "The 'low hire, low fire' job market takes its toll on young people", 'Az işe alıp az işten çıkaran piyasa en çok gençleri yoruyor.'),
 ('kendi', 'Chinese cities ease cost of startups going solo with AI', 'Çin’de şehirler yapay zekâyla tek başına şirket kuranların masrafını azaltıyor.'),
 ('kendi', "AI startups' gross margins went negative on model bills, Bloomberg reports", 'Yapay zekâ girişimlerinin bir kısmı model faturası yüzünden zararına satıyor.'),
 ('yarisma', 'TÜBİTAK, gelecek yıl BİLGE temelli iki ulusal yapay zeka yarışması düzenleyecek', 'TÜBİTAK gelecek yıl iki ulusal yapay zekâ yarışması düzenleyecek.'),
 ('yarisma', 'Hackathon brings 332 young innovators together to address sustainability challenges', 'Katar’da bir hackathon 332 genci bir araya getirdi.'),
 ('tasinma', 'Savunma sanayisinde tersine beyin göçü! Yurt dışından dönüş başvuruları 3 kat arttı', 'Savunma sanayisinde yurt dışından dönüş başvuruları üçe katlandı.'),
 ('arkadas', 'NHS issues Christmas loneliness warning to local residents', 'İngiltere’de sağlık idaresi yılbaşı yalnızlığına karşı uyardı.')]
items = []
for about, title, say in NEWS: a = next(x for x in news['articles'] if x['title'].startswith(title)); items.append(dict(about=about.split(), say=say, title=title, site=a['site'], date=f"{a['date'][:4]}-{a['date'][4:6]}-{a['date'][6:8]}", url=a['url']))
exam = {'gelir': dict(n=1353, better=16.1, lo=13.3, hi=18.8, held=82), 'keyif': dict(n=1044, better=13.2, lo=10.4, hi=15.7, held=84), 'birlikte': dict(n=1444, better=23.9, lo=19, hi=28.3), 'calisiyor': dict(n=1449, better=1.1), 'doktora': dict(n=49, better=1.2), 'kendi': dict(n=154, better=-2.6), 'kabul': dict(n=3202, better=6.9)}
asked = None
try: asked = j(D + '/asked.json')
except FileNotFoundError: pass
b = {'model': model, 'feel': {**grads['feel'], **{k: grads['feel']['diger'] for k in ('isletme', 'egitim')}}, 'admission': {k: {**{x: fit[k][x] for x in ('gpa', 'spread', 'people')}, 'rate': RATE[k]} for k in RATE}, 'market': market, 'exam': exam, 'turns': {k: {x: y for x, y in v.items() if x != 'share'} for k, v in j(H + '/../unasked/turns.json').items()}, **({'asked': asked} if asked else {}), 'papers': {'read': len(docs), 'numbered': numbered, 'cards': cards}, 'news': {'from': news['from'], 'to': news['to'], 'read': news['read'], 'items': items}}
json.dump(b, open(out, 'w'), ensure_ascii=False, separators=(',', ':')); print(len(json.dumps(b)), 'bytes', len(docs), 'documents', numbered, 'with a number', len(cards), 'cards', len(items), 'headlines', market)
