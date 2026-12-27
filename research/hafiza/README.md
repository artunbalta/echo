# Hafıza denemesi (C162)

Sonuç: `RESULTS.md`. Plan ve kilit: `PLAN.md`, `kilit.txt`. Bütün insanlar uydurma.

- `dunya.ts`: uydurma günlükler ve doğru cevapları. `ayar.json` ve `sakli.json`: cümle ve soru kalıpları. `kontrol.py`: kalıpların denetimi.
- `deneme.mts`: satırları ve soruları yazar, sonra her kolu puanlar. `graf.py`: Graphiti kolu. `secim.py`: sorunun konusunu seçen kulaklar.

```sh
cd apps/web
node --import tsx ../../research/hafiza/deneme.mts kur sakli /tmp/in.json
# ayrı bir Python 3.12 ortamında: pip install "graphiti-core[relate]==1.0.1" "sentence-transformers==6.3.0"
HF_HUB_OFFLINE=1 python ../../research/hafiza/graf.py /tmp/in.json /tmp/graf.json
HF_HUB_OFFLINE=1 python ../../research/hafiza/secim.py anlam /tmp/in.json /tmp/anlam.json
SECIM_anlam=/tmp/anlam.json node --import tsx ../../research/hafiza/deneme.mts puan sakli /tmp/graf.json
```

`sonra.mts`: ikisine aynı kulak verilince ne oluyor. Saklı koşudan sonra yazıldı, kilitte yok, kanıt sayılmaz.

Lisanslar: Graphiti Apache-2.0, multilingual-e5-small MIT. İkisi de depoda ya da üründe değil, yalnız denemede kullanıldı. SemIf’in (MIT) kodu alınmadı, yalnız yöntemi denendi.
