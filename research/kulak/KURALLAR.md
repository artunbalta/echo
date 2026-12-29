# Hayatlar nasıl yazılır, nasıl işaretlenir

Bu dosya kayıtları yazan herkes içindir. Ölçülen programı anlatmaz ve ona bakılarak yazılmadı.

Bir **anlatan**, hayatını bilgisayarına sesli anlatan uydurma bir insandır. Ayrı günlerde üç **anlatım** bırakır. Anlatımlar sonra makineye okutulur, başka bir makine duyduğunu yazar ve adları sık sık yanlış yazar. Etiket, söylenenin doğrusunu tutar.

## Anlatım

- Birinci anlatım 230–320 kelime: hayatı baştan. İkinci ve üçüncü 90–160 kelime: sonradan aklına gelenler, son günler.
- Konuşma gibi: yarım cümle, "ya", "şey", "neyse", geri dönüş. Özel adlar DOĞRU yazılır (yanlışları makine yapacak).
- Anlatanlar birbirine benzemesin: yaş, iş, şehir, ülke, dert ayrı olsun. Türkiye'de yaşayan da, Türkiye dışında yaşayan da olsun. Öğrenci en çok yarısı.
- Kişiler ve küçük işyerleri uydurma. Okullar, şehirler, semtler, büyük şirketler gerçek. Gerçek, tanınmış bir insanın adı yazılmaz. Hiçbir anlatan kurucunun okulunda okumasın, onun alanında çalışmasın.
- Her anlatanda:
  - 7–12 kişi, en az üçü yabancı ya da az duyulan ad.
  - En az bir okul (dünyaca ya da Türkiye'de bilinen), orada okuduğu bölüm ya da program, orada yaptığı bir iş (tez, proje, araştırma) ve onunla ilgilenen biri (hoca, danışman) YA DA bir işyeri, orada yürüttüğü bir proje ve o projedeki biri.
  - En az iki yabancı ya da az bilinen şehir. Biri en az iki anlatımda geçsin.
  - En az iki kişi iki ayrı anlatımda geçsin; ikinci kez anlatılırken kim olduğu baştan açıklanmasın, ama ne yaptığı ya da nerede olduğu öncekiyle aynı bağlamda olsun.
  - En az iki bağın iki ucu AYRI anlatımlarda söylensin (okul birincide, orada yaptığı tez ikincide gibi).
  - Anlatanların en az üçte birinde bir şehir (ya da eyalet, ülke) ile onun adını taşıyan okul birlikte geçsin (Boston ile Boston Üniversitesi, Michigan ile Michigan Üniversitesi gibi). Okuldan söz ederken en az bir yerde yalnız kısa adıyla söylensin ("Michigan'da okudu"). İkisi ayrı `varlik`tır.
  - Anlatanların en az üçte birinde adı birbirine yakın iki ayrı okul ya da işyeri geçsin (King's College ile Queen's College gibi), her biri başka kişilere bağlı.
  - Bir ya da iki **ayrı çift**: sesi birbirine benzeyen ama ayrı iki kişi (Selin ile Selim gibi), ayrı oldukları anlatılandan belli.

## Biçim

```json
{ "id": "K01", "anlatan": "Ad Soyad", "kim": "bir satır",
  "anlatimlar": [ { "id": "K01-1", "gun": "2027-01-09T21:10", "metin": "…" }, { "id": "K01-2", … }, { "id": "K01-3", … } ],
  "varlik": [ { "ad": "Doğru Ad", "kabul": ["aynı şeyin başka doğru yazılışı"], "tur": "kisi", "gecer": ["K01-1", "K01-3"] } ],
  "bag": [ { "a": "Doğru Ad", "b": "Başka Doğru Ad", "nasil": "okuduğu program", "ayri_anlatim": true } ],
  "ayri": [ ["Selin", "Selim"] ] }
```

- `varlik`: adı söylenen her gerçek şey, bir kez. `tur`: `kisi`, `okul`, `alan` (bölüm, program), `is` (şirket, dükkân, uygulama), `calisma` (tez, proje, araştırma; adı konmamışsa kısa bir ad ver ve `kabul`e onu anlatan birkaç söz koy), `yer`, `topluluk`. `kabul`: kısa ad, tam ad, Türkçe ve yabancı yazılış. Anlatanın kendisi yazılmaz. Adı olmayan ("annem", "patronum") yazılmaz.
- `bag`: anlatılandan kesin çıkan, iki ucu da `varlik`ta olan bağlar: program–okul, tez–okul, tez–danışman, tez–program, hoca–okul, proje–şirket, projedeki kişi–proje ya da şirket, kişi–okulu, kişi–işi, kişi–yaşadığı şehir, akraba ya da sevgili olan iki kişi. Anlatanın kendi bağları ("ben") yazılmaz. `ayri_anlatim`: iki ucu birlikte hiçbir anlatımda geçmiyorsa ya da bağ ancak iki anlatım birlikte düşünülünce anlaşılıyorsa `true`.
- `ayri`: birbirine benzeyen ama ayrı kişiler.
