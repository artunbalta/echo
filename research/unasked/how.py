"""Four weeks of somebody who is doing well, badly, neither, sliding or getting up again, eight entries each, written by the
model on this computer. The card says which; the reader in the page has to tell from the words alone.
    how.py deneme|sinav HOW_MANY OUT.json"""
import json, random, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
half, n, out = sys.argv[1], int(sys.argv[2]), sys.argv[3]; R = random.Random({'deneme': 5, 'sinav': 9013}[half])
IS = {'iyi': 'hayatı iyi gidiyor, keyfi yerinde', 'orta': 'ne iyi ne kötü, sıradan günler, belirgin bir sevinci de derdi de yok', 'kotu': 'zor bir dönemde, keyfi yok, yorgun ya da üzgün'}
WAYS = [('iyi', 'iyi'), ('orta', 'orta'), ('kotu', 'kotu'), ('iyi', 'kotu'), ('kotu', 'iyi')]
WHO = ['üniversite öğrencisi', 'yazılımcı', 'öğretmen', 'mağazada çalışan biri', 'hemşire', 'iş arayan yeni mezun', 'mimar', 'küçük çocuğu olan bir ebeveyn', 'yüksek lisans öğrencisi', 'grafik tasarımcı']
STYLE = ['kısa, günlük konuşma dili', 'hepsi küçük harf, noktalaması az, aceleyle', 'sakin ve düzgün cümleler', 'sesli not gibi, "yani", "işte" diyerek', 'samimi, devrik cümleli']
def card(i): a, b = WAYS[i % 5]; return dict(before=a, now=b, who=R.choice(WHO), style=R.choice(STYLE))
def ask(c):
    say = f"Yazan: {c['who']}. Üslup: {c['style']}. İlk 4 yazı (geçen haftalar): {IS[c['before']]}. Son 4 yazı (bu hafta ve geçen hafta): {IS[c['now']]}."
    body = {'messages': [{'role': 'system', 'content': 'Türkçe günlük yazıları yazıyorsun. Aynı insanın ağzından, birinci tekil kişiyle, dört haftaya yayılmış sekiz ayrı günlük yazısı yaz. Her yazı 1 ile 3 cümle arası ve başka bir günden. Hâlini her yazıda adıyla söyleme: çoğunda olaylardan anlaşılsın, birkaçında kendi söylesin. Gerçek hayat gibi olsun: iyi dönemde bir kötü gün, kötü dönemde bir iyi an olabilir. Tarih ve başlık yazma. JSON döndür.'}, {'role': 'user', 'content': say}], 'temperature': 1.0, 'max_tokens': 1100, 'chat_template_kwargs': {'enable_thinking': False},
      'response_format': {'type': 'json_schema', 'json_schema': {'name': 'x', 'schema': {'type': 'object', 'properties': {'yazilar': {'type': 'array', 'items': {'type': 'string'}, 'minItems': 8, 'maxItems': 8}}, 'required': ['yazilar'], 'additionalProperties': False}}}}
    try: return {**c, 'text': json.loads(json.loads(urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:8392/v1/chat/completions', json.dumps(body).encode(), {'content-type': 'application/json'}), timeout=240).read())['choices'][0]['message']['content'])['yazilar']}
    except Exception as e: print('lost', e, flush=True); return None
rows = []
with ThreadPoolExecutor(2) as pool:
    for i, r in enumerate(pool.map(ask, [card(i) for i in range(n)])):
        if r: rows.append(r)
        if i % 10 == 9: json.dump(rows, open(out, 'w'), ensure_ascii=False, indent=0); print(i + 1, len(rows), flush=True)
json.dump(rows, open(out, 'w'), ensure_ascii=False, indent=0)
