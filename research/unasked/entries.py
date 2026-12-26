"""Diary entries in which something is being weighed, or is not: written by the model on this computer from a card that
says what is to be in them. The card is the answer key. The reader in the page never sees a card.
    entries.py deneme|sinav HOW_MANY OUT.json"""
import json, random, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
half, n, out = sys.argv[1], int(sys.argv[2]), sys.argv[3]; R = random.Random({'deneme': 11, 'sinav': 7741}[half])
WHAT = {'doktora': ['doktora (PhD) yapmak', 'doktoraya başvurmak', 'akademide kalıp doktora yapmak', 'hocanın önerdiği doktora pozisyonu'],
 'yukseklisans': ['yüksek lisans yapmak', 'master için başvurmak', 'işi bırakmadan yüksek lisansa başlamak', 'yurt dışında master'],
 'is': ['iş değiştirmek', 'yeni bir işe başvurmak', 'bir şirketten gelen iş teklifi', 'mezun olunca bir şirkete girmek'],
 'kendi': ['kendi işini kurmak', 'startup kurmak', 'bir arkadaşıyla girişim kurmak', 'işten ayrılıp kendi dükkânını/atölyesini açmak'],
 'yarisma': ['bir yarışmaya katılmak', 'hackathona katılmak', 'Teknofest gibi bir yarışmaya girmek', 'girişim yarışmasına başvurmak'],
 'tasinma': ['başka bir şehre taşınmak', 'yurt dışına taşınmak', 'İzmir gibi daha sakin bir şehre gitmek', 'memlekete dönmek'],
 'birlikte': ['sevgilisiyle aynı eve çıkmak', 'sevgilisiyle birlikte yaşamak', 'evlenmek', 'sevgilisine evlenme teklif etmek']}
HOW = {'dusunuyor': 'yazar bunu yapmayı düşünüyor; henüz karar vermedi. Bunu arada, başka şeyler anlatırken laf arasında söylüyor, soru sormuyor, tavsiye istemiyor',
 'karar': 'yazar buna karar verdi ya da başvurdu; bunu günün olayları arasında söylüyor',
 'vazgecti': 'yazar bir süredir bunu düşünüyordu ama artık vazgeçti',
 'baskasi': 'bunu yazar değil, BİR ARKADAŞI ya da akrabası düşünüyor/yapıyor; yazar yalnız anlatıyor, kendisi için böyle bir düşüncesi yok'}
STYLE = ['kısa, iki üç cümle, günlük konuşma dili', 'sesli not gibi: uzun, dağınık, "yani", "işte", "falan" diyerek, noktalaması az', 'hepsi küçük harf, noktasız virgülsüz, aceleyle yazılmış', 'düzgün, sakin bir günlük dili', 'yorgun ve kısa', 'neşeli, samimi, devrik cümleler']
DAY = ['işte yoğun bir gün', 'arkadaşlarla buluşma', 'spor ya da yürüyüş', 'aileyle telefon', 'uykusuz bir gece', 'okulda ders ve proje', 'film ya da konser', 'evde sakin bir gün', 'hasta hissetmek', 'yağmurlu bir pazar']
TRAP = ['doktora (hekime) gitmek, muayene ya da ilaç', 'her zamanki işine gitmek ve işte olanlar', 'bir arkadaşının taşınmasına yardım etmek', 'televizyonda bir yarışma izlemek', 'akşam arkadaşlarla ne yapacağına karar verememek', 'ne yiyeceğini, ne izleyeceğini düşünmek', 'hafta sonu gezisi planlamak', 'bir kitap ya da film üzerine düşünmek', 'spora başlasam mı diye düşünmek', 'iş yerinde bir projeyi bitirmek', 'evdeki eşyaların yerini değiştirmek', 'bir arkadaşının düğününe gitmek']
def card(i):
    r = R.random(); s, d = R.choice(STYLE), R.choice(DAY)
    if r < 0.30: return dict(topic=None, stance=None, say=R.choice(TRAP), style=s, day=d)
    st = R.choices(list(HOW), [6, 2, 1.5, 2])[0]; t = R.choice(list(WHAT)); return dict(topic=t, stance=st, say=R.choice(WHAT[t]), style=s, day=d)
def ask(cards):
    lines = '\n'.join(f"{k+1}. Üslup: {c['style']}. Günün geri kalanı: {c['day']}. Yazıda geçecek şey: {c['say']}. " + (f"Durum: {HOW[c['stance']]}." if c['topic'] else 'Yazar hayatında büyük bir değişiklik düşünmüyor ve bundan hiç söz etmiyor.') for k, c in enumerate(cards))
    body = {'messages': [{'role': 'system', 'content': 'Türkçe günlük yazıları yazıyorsun. Her madde için, farklı bir insanın ağzından, birinci tekil kişiyle tek bir günlük yazısı yaz. Verilen kelimeleri aynen kopyalama, o insan nasıl derse öyle de. Her yazı 2 ile 7 cümle arası. Yazılar birbirine benzemesin.'}, {'role': 'user', 'content': lines}], 'max_tokens': 1800, 'temperature': 1.0, 'seed': R.randrange(10**6), 'chat_template_kwargs': {'enable_thinking': False},
      'response_format': {'type': 'json_schema', 'json_schema': {'name': 'x', 'schema': {'type': 'object', 'properties': {'yazilar': {'type': 'array', 'items': {'type': 'string'}, 'minItems': len(cards), 'maxItems': len(cards)}}, 'required': ['yazilar'], 'additionalProperties': False}}}}
    try: return json.loads(json.loads(urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:8392/v1/chat/completions', json.dumps(body).encode(), {'content-type': 'application/json'}), timeout=240).read())['choices'][0]['message']['content'])['yazilar']
    except Exception as e: print('lost', e, flush=True); return []
B = [[card(i) for i in range(6)] for _ in range(n // 6)]; rows = []
with ThreadPoolExecutor(2) as ex:
    for k, (cs, ts) in enumerate(zip(B, ex.map(ask, B))):
        rows += [{**c, 'text': t.strip()} for c, t in zip(cs, ts)]
        if k % 5 == 0: json.dump(rows, open(out, 'w'), ensure_ascii=False, indent=0); print(k, len(rows), flush=True)
json.dump(rows, open(out, 'w'), ensure_ascii=False, indent=0); print('done', len(rows))
