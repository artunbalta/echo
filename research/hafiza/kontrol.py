#!/usr/bin/python3
"""ayar.json ve sakli.json denetimi. Şablon metni basmaz: yalnız yer ve sorun (sakli görülmesin diye).
Metinleri de görmek için: kontrol.py --metin"""
import json, os, re, sys
from collections import Counter

KLASOR = os.path.dirname(os.path.abspath(__file__))
METIN = "--metin" in sys.argv
ILISKI = ["is", "ev", "okul", "takim", "sevgili", "spor", "gezi", "borc"]
SAYI = {"anlat": 7, "eski": 4, "niyet": 4, "simdi": 7, "gecmis": 6, "sanmak": 4, "ters": 4}
# liste -> (bulunması gereken, bulunmaması gereken)
KURAL = {
    "anlat": ("K Y", "AY"), "eski": ("K Y AY", ""), "niyet": ("K Y", "AY"),
    "simdi": ("K", "Y AY"), "gecmis": ("K AY", "Y"), "sanmak": ("K AY", "Y"), "ters": ("Y", "K AY"),
}
SORU = {"simdi", "gecmis", "sanmak", "ters"}
EK = {"K": {"in", "i", "e", "de", "den", "le"}, "Y": {"in", "i", "e", "de", "den", "le"}, "AY": {"de", "den", "e"}}
YER = re.compile(r"\{([^{}]*)\}")
# yer tutucudan sonra ayrı yazılsa da ünlü uyumu isteyen kelimeler: program bunları düzeltemez
UYUMLU = {"da", "de", "ta", "te", "mi", "mı", "mu", "mü", "ydi", "miş"}
HARF = "a-zA-ZçğıöşüâîûÇĞİÖŞÜÂÎÛ"

hatalar = []
def hata(yer, ne, metin=""):
    hatalar.append(f"{yer}: {ne}" + (f"  [{metin}]" if METIN and metin else ""))

def kucuk(s):
    return s.replace("İ", "i").replace("I", "ı").lower()

def kelimeler(s):
    return re.findall(r"\{[^}]*\}|[" + HARF + r"]+", kucuk(s))

def sablon(yer, s, gerek, yasak):
    if not isinstance(s, str) or not s.strip():
        return hata(yer, "boş ya da metin değil")
    if s != s.strip() or "  " in s:
        hata(yer, "fazla boşluk", s)
    if re.search(r"[{}]", YER.sub("", s)):
        hata(yer, "eşi olmayan süslü ayraç", s)
    var = set()
    for ic in YER.findall(s):
        ad, iki, ek = ic.partition(":")
        if ad not in EK or (iki and ek not in EK[ad]):
            hata(yer, f"izinsiz yer tutucu {{{ic}}}", s)
        var.add(ad)
    for g in gerek.split():
        if g not in var: hata(yer, f"{{{g}}} eksik", s)
    for g in yasak.split():
        if g in var: hata(yer, f"{{{g}}} olmamalı", s)
    if re.search(r"\}[" + HARF + r"0-9'’`\-]", s):
        hata(yer, "yer tutucuya elle ek yapıştırılmış", s)
    if re.search(r"[" + HARF + r"0-9'’`\-]\{", s):
        hata(yer, "yer tutucunun önüne harf yapışmış", s)
    for k in re.findall(r"\} ([" + HARF + r"]+)", s):
        if k in UYUMLU: hata(yer, f"yer tutucudan sonra ünlü uyumu isteyen '{k}'", s)
    if re.search(r"[^" + HARF + r"\s.,:;?!{}]", YER.sub("", s)):
        hata(yer, "beklenmeyen işaret", s)
    if s[-1] not in ".?!":
        hata(yer, "noktalama eksik", s)

hepsi = []  # (dosya, iliski, liste, sıra, metin)
for dosya in ("ayar", "sakli"):
    with open(os.path.join(KLASOR, dosya + ".json"), encoding="utf-8") as f:
        d = json.load(f)
    if set(d) != set(ILISKI) | {"gurultu"}:
        hata(dosya, f"anahtarlar yanlış: {sorted(set(d) ^ (set(ILISKI) | {'gurultu'}))}")
    for i in ILISKI:
        if set(d.get(i, {})) != set(SAYI):
            hata(f"{dosya}.{i}", "liste adları yanlış")
        for l, n in SAYI.items():
            liste = d.get(i, {}).get(l, [])
            if len(liste) != n: hata(f"{dosya}.{i}.{l}", f"{len(liste)} tane, {n} olmalı")
            for no, s in enumerate(liste):
                yer = f"{dosya}.{i}.{l}[{no}]"
                sablon(yer, s, *KURAL[l])
                if l not in SORU and "?" in s: hata(yer, "günlük cümlesi soru olmuş", s)
                if l in SORU and "?" not in s and "söyle" not in s: hata(yer, "soru değil", s)
                hepsi.append((dosya, i, l, no, s))
    g = d.get("gurultu", [])
    if len(g) != 40: hata(f"{dosya}.gurultu", f"{len(g)} tane, 40 olmalı")
    kli = [s for s in g if "{K" in s]
    bos = [s for s in g if "{" not in s]
    if len(kli) != 20 or len(bos) != 20:
        hata(f"{dosya}.gurultu", f"{len(kli)} tane {{K}} ile, {len(bos)} tane yer tutucusuz; 20 + 20 olmalı")
    for no, s in enumerate(g):
        sablon(f"{dosya}.gurultu[{no}]", s, "", "Y AY")
        hepsi.append((dosya, "gurultu", "gurultu", no, s))
    print(f"{dosya}.json: {sum(1 for h in hepsi if h[0] == dosya)} şablon")

# tekrar ve neredeyse tekrar (bir kelime değişmiş ya da bir iki kelime eklenmiş), dosya içinde ve arasında
torba = [Counter(kelimeler(h[4])) for h in hepsi]
for a in range(len(hepsi)):
    for b in range(a + 1, len(hepsi)):
        A, B = hepsi[a], hepsi[b]
        fark = sum(((torba[a] - torba[b]) + (torba[b] - torba[a])).values())
        ya, yb = (f"{h[0]}.{h[1]}.{h[2]}[{h[3]}]" for h in (A, B))
        if fark == 0:
            hata(f"{ya} = {yb}", "aynı şablon", A[4])
        elif A[1] == B[1] and A[2] == B[2] and (fark == 1 or (fark == 2 and len(kelimeler(A[4])) == len(kelimeler(B[4])) and len(kelimeler(A[4])) > 3)):
            hata(f"{ya} ~ {yb}", "tek kelime farklı", A[4] + " | " + B[4])

# bilgi: sakli'deki kelimelerin ne kadarı aynı ilişkide dev'de hiç geçmiyor
print("sakli'de olup aynı ilişkinin dev'inde olmayan kelime oranı:")
for i in ILISKI + ["gurultu"]:
    k = {d: {w for h in hepsi if h[0] == d and h[1] == i for w in kelimeler(h[4]) if w[0] != "{"} for d in ("ayar", "sakli")}
    print(f"  {i:8s} %{100 * len(k['sakli'] - k['ayar']) / len(k['sakli']):.0f}  ({len(k['sakli'])} kelime)")

if hatalar:
    print(f"\n{len(hatalar)} HATA")
    print("\n".join(hatalar))
    sys.exit(1)
print("\nTAMAM: bütün denetimler geçti")
