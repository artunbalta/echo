"""Who else can say what a question is about? Closed choices: one of eight things or none, and whether it asks how it was or what was believed.

anlam: the nearest of the practice questions by meaning (multilingual-e5-small).   python secim.py anlam in.json out.json
kucuk: one letter read off the odds of a small open model, no text written (as SemIf does): needs llama-server on a port.   python secim.py kucuk in.json out.json http://127.0.0.1:PORT
"""
import json, os, re, sys, time, urllib.request

kind, src, dst = sys.argv[1:4]; Q = [q for w in json.load(open(src, encoding='utf8')) for q in w['questions']]; here = os.path.dirname(os.path.abspath(__file__)); B = json.load(open(here + '/ayar.json', encoding='utf8')); out = {}
RELS = ['is', 'ev', 'okul', 'takim', 'sevgili', 'spor', 'gezi', 'borc']; MONTHS = 'ocak|şubat|mart|nisan|mayıs|haziran|temmuz|ağustos|eylül|ekim|kasım|aralık'
if kind == 'anlam':
    from collections import Counter
    from sentence_transformers import SentenceTransformer
    m = SentenceTransformer('intfloat/multilingual-e5-small', device='cpu'); bare = lambda s: re.sub(r'\{(K|Y|AY)(:\w+)?\}', lambda x: {'K': 'o', 'Y': 'orası', 'AY': 'o ay'}[x[1]], s)
    P = [(bare(t), r, k == 'sanmak') for r in RELS for k in ('simdi', 'gecmis', 'sanmak', 'ters') for t in B[r][k]]; pv = m.encode(['query: ' + p[0] for p in P], normalize_embeddings=True)
    # Names and months are the same for every kind of thing: they are taken out before it is compared.
    strip = lambda q: re.sub(rf'(?i)\b({MONTHS})\w*', 'o ay', re.sub('|'.join(map(re.escape, sorted(q['asked']['who'], key=len, reverse=True))) + r'(’\w+)?' if q['asked']['who'] else '(?!)', 'o', q['text']))
    for q in Q:
        t = time.time(); s = pv @ m.encode(['query: ' + strip(q)], normalize_embeddings=True)[0]; top = sorted(range(len(P)), key=lambda i: -s[i])
        rel = Counter({}); [rel.update({P[i][1]: float(s[i]) - 0.7}) for i in top[:5]]; dated = [i for i in top if 'o ay' in P[i][0]][:5]
        out[q['id']] = {'rel': rel.most_common(1)[0][0], 'thought': 'month' in q['asked'] and sum(P[i][2] for i in dated) >= 3, 'ms': round((time.time() - t) * 1000, 1)}
else:
    url = sys.argv[4]; SAY = [('is', 'hangi şirkette çalıştığı, işi, maaşı'), ('ev', 'hangi şehirde yaşadığı, evi, adresi'), ('okul', 'hangi okulda ya da üniversitede okuduğu'), ('takim', 'işteki takımı, ekibi, projesi'), ('sevgili', 'kiminle sevgili olduğu'), ('spor', 'hangi sporu ya da hobiyi yaptığı'), ('gezi', 'nereye geziye ya da tatile gittiği'), ('borc', 'benden ödünç aldığı, onda duran eşyam')]
    def ask(sys_, user, letters):
        body = {'messages': [{'role': 'system', 'content': sys_}, {'role': 'user', 'content': user}], 'max_tokens': 1, 'temperature': 0, 'logprobs': True, 'top_logprobs': 20, 'chat_template_kwargs': {'enable_thinking': False}, 'cache_prompt': True}
        r = json.load(urllib.request.urlopen(urllib.request.Request(url + '/v1/chat/completions', json.dumps(body).encode(), {'content-type': 'application/json'}), timeout=60)); top = r['choices'][0]['logprobs']['content'][0]['top_logprobs']; p = {}
        for x in top:
            k = x['token'].strip()
            if k in letters: p[k] = max(p.get(k, -99), x['logprob'])
        return max(p, key=p.get) if p else None
    S1 = 'Birinin sorduğu sorunun neyle ilgili olduğunu seç. Yalnız harfi yaz.\n' + '\n'.join(f'{chr(65 + i)}) {t}' for i, (_, t) in enumerate(SAY)) + '\nI) hiçbiri'; S2 = 'Soru geçmişteki bir ay hakkında. Ne soruluyor? Yalnız harfi yaz.\nA) o ay gerçekte nasıldı\nB) o ay ben öyle mi sanıyordum, o zaman ne biliyordum'
    for q in Q:
        t = time.time(); a = ask(S1, q['text'], 'ABCDEFGHI'); b = ask(S2, q['text'], 'AB') if 'month' in q['asked'] else 'A'; i = ord(a) - 65 if a else 8
        out[q['id']] = {**({'rel': SAY[i][0]} if i < 8 else {}), 'thought': b == 'B', 'ms': round((time.time() - t) * 1000, 1)}
json.dump(out, open(dst, 'w', encoding='utf8')); print(kind, len(out), 'soru, ortanca', sorted(x['ms'] for x in out.values())[len(out) // 2], 'ms')
