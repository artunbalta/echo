"""The open way of doing what Jev does (as SemIf does it): no text is written, the odds of one letter are read off an open model on this computer (Gemma 4 12B, Q4).
llama-server -m gemma-4-12b-it-qat-q4_0.gguf --port 8791 -c 8192 -np 1 -ngl 99 --no-webui
python3 acik.py kulak questions.json out.json     python3 acik.py denetle in.json out.json"""
import json, math, re, sys, time, urllib.request

what, src, dst = sys.argv[1:4]; X = json.load(open(src, encoding='utf8')); URL = 'http://127.0.0.1:8791/v1/chat/completions'; code = open(__file__.replace('acik.py', 'kulak.py'), encoding='utf8').read(); ns = {}; exec(code[code.index('ABOUT = {'):code.index('def one')], ns)
def odds(system, user, letters, shown=()):
    r = json.load(urllib.request.urlopen(urllib.request.Request(URL, json.dumps({'messages': [{'role': 'system', 'content': system}, *({'role': 'assistant' if i % 2 else 'user', 'content': t} for i, t in enumerate(t for pair in shown for t in pair)), {'role': 'user', 'content': user}], 'max_tokens': 1, 'temperature': 0, 'logprobs': True, 'top_logprobs': 20, 'chat_template_kwargs': {'enable_thinking': False}, 'cache_prompt': True}).encode(), {'content-type': 'application/json'}), timeout=120)); p = {}
    for t in r['choices'][0]['logprobs']['content'][0]['top_logprobs']:
        k = t['token'].strip().upper()
        if k in letters: p[k] = p.get(k, 0) + math.exp(t['logprob'])
    s = sum(p.values()); return {k: v / s for k, v in p.items()} if s else {}
# The examples of the product's own brief (`heed.ts`): without them it answers B to nearly everything.
SHOW = [('Deniz’in evi hangi semtteydi?', 'A'), ('Mayısta bana sorsalar Deniz kimin yanında çalışıyor derdim?', 'B'), ('Meğer mayısta Deniz işini değiştirmiş miymiş, doğrusu neydi?', 'A'), ('O ara Deniz’i kiminle birlikte biliyordum?', 'B'), ('Kim Kuzey projesine bakıyor?', 'A'), ('Deniz’in okuduğu yer hakkında o zaman ne biliyordum?', 'B')]
out = {}; KEYS = list(ns['ABOUT']); L = [chr(65 + i) for i in range(len(KEYS))]; K = ns['QS']['sanma']; MS = []
for x in X:
    t = time.time()
    if what == 'kulak':
        a = odds('Biri kendi günlüğüne soru soruyor. Soru hangi bilgiyi istiyor? Yalnız harfi yaz.\n' + '\n'.join(f'{c}) {ns["ABOUT"][k]}' for c, k in zip(L, KEYS)), x['text'], L); b = odds(f'Biri kendi günlüğüne soru soruyor. Ne isteniyor? Yalnız harfi yaz.\nA) {K["criteria"]["false"]}\nB) {K["criteria"]["true"]}', x['text'], ['A', 'B'], SHOW); k = max(a, key=a.get) if a else 'A'
        out[x['id']] = {'rel': None if k == 'A' else KEYS[ord(k) - 65], 'p': a.get(k, 0), 'thought': b.get('B', 0) > .5, 'pt': b.get('B', 0), 'ms': (time.time() - t) * 1000}
    else:
        said = 'Mesajlar:\n' + '\n'.join(x['told']) + f"\n\nBugün: {x['now']}\n\nDuyulanlar:\n" + '\n'.join('- ' + h for h in x['heard'])
        out[x['id']] = [odds('Bir şirkettekilerin mesajları ve bir programın bunlardan duydukları verilir. Sorulan cümle, mesajlarda en son söylenenlere göre doğru mu? Yalnız harfi yaz.\nA) doğru\nB) yanlış', f'{said}\n\nCümle: {s}', ['A', 'B']).get('A', 0) for s in x['asked']]
    MS.append((time.time() - t) * 1000)
json.dump(out, open(dst, 'w', encoding='utf8'), indent=0); MS.sort(); print('gemma', len(X), 'ortanca', round(MS[len(MS) // 2]), 'ms')
