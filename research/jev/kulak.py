"""What is asked for, and whether what was believed is meant: Jev, one request a question.   TYPESAFE_API_KEY=… python3 kulak.py questions.json out.json"""
import json, sys
from jev import MODEL, ask, bill, many

src, dst = sys.argv[1:3]; Q = json.load(open(src, encoding='utf8'))
ABOUT = {
    'hicbiri': 'aşağıdakilerden hiçbirini istemiyor: sağlık, yemek, randevu, buluşma, birinin söylediği söz, film, para, ruh hâli gibi başka bir şey',
    'is': 'birinin nerede, hangi şirkette, kimin yanında çalıştığı; mesleği, maaşı. Ya da bir şirkette kimin çalıştığı', 'ev': 'birinin nerede, hangi şehirde ya da semtte yaşadığı, oturduğu; evi, adresi. Ya da bir yerde kimin yaşadığı',
    'okul': 'birinin hangi okulda, üniversitede ya da bölümde okuduğu. Ya da bir okulda kimin okuduğu', 'takim': 'birinin iş yerinde hangi takımda, ekipte, projede, vardiyada olduğu, işte neye baktığı. Ya da bir projeye, ekibe kimin baktığı',
    'sevgili': 'birinin kiminle birlikte, sevgili, nişanlı ya da evli olduğu, hayatında kimin olduğu. Ya da adı geçen kişiyle kimin birlikte olduğu', 'spor': 'birinin hangi sporu, uğraşı, hobiyi yaptığı, neye merak sardığı, hangi kursa gittiği. Ya da bir sporu kimin yaptığı',
    'gezi': 'birinin nereye geziye, tatile, yolculuğa gittiği, nereden döndüğü. Ya da bir yere kimin gittiği', 'borc': 'soranın hangi eşyasının kimde olduğu; ödünç verdiği, alınıp götürülen, geri gelecek eşya'}
QS = {'konu': {'type': 'choice', 'instructions': 'Biri kendi günlüğüne soru soruyor. `soru` hangi bilgiyi istiyor?', 'criteria': ABOUT},
      'sanma': {'type': 'noul', 'instructions': '`soru`, gerçekte ne olduğunu değil de soranın kendisinin o zaman ne sandığını, ne bildiğini ya da ne duymuş olduğunu mu istiyor?',
                'criteria': {'true': 'soranın o zamanki sanısı, bilgisi, tahmini ya da duyduğu isteniyor', 'false': 'gerçekte ne olduğu, ne olmuş olduğu isteniyor'}}}
def one(q):
    a, ms = ask({'soru': q['text']}, QS); return q['id'], {'rel': None if a['konu']['choice'] == 'hicbiri' else a['konu']['choice'], 'p': a['konu']['probabilities'][a['konu']['choice']], 'thought': a['sanma']['noul'] > .5, 'pt': a['sanma']['noul'], 'ms': ms}
R = dict(many(one, Q)); json.dump(R, open(dst, 'w', encoding='utf8'), indent=0); ms = sorted(r['ms'] for r in R.values()); print(MODEL, len(Q), 'soru, ortanca', round(ms[len(ms) // 2]), 'ms, %95', round(ms[int(len(ms) * .95)]), 'ms;', bill())
