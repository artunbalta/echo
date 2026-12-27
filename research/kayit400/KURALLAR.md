# Kayıtlar nasıl yazılır, nasıl işaretlenir

Bu dosya kayıtları yazan, denetleyen ve ikinci kez işaretleyen herkes içindir. Ölçülen programı anlatmaz ve ona bakılarak yazılmadı.

Bir **anlatan**, hayatını telefonuna sesli anlatan uydurma bir insandır. Birkaç hafta içinde on kısa **kayıt** bırakır. Her kaydın yanında, o kayıttan doğru anlaşılması gerekenler (**etiket**) durur.

## Metin

- 25–90 kelime. Konuşma gibi: yarım cümle, "ya", "şey", "you know" olabilir. Ama yazıya doğru geçmiştir: özel adlar büyük harfle, noktalama var.
- Anlatanlar birbirine benzemesin: yaş, iş, şehir, ülke, dert, konuşma biçimi ayrı olsun. Herkes kendi hayatını yaşıyor; göç, vize, girişim kimsenin zorunlu konusu değil.
- Kişiler, küçük işyerleri uydurma. Şehirler ve büyük okullar gerçek olabilir. Ünlü kimseyi yazma.
- Sayıların yarısı yazıyla ("üç buçukta", "forty five minutes"), yarısı rakamla ("15.40", "£320").
- Dil: `tr` Türkçe; `en` İngilizce (Amerika, İngiltere, Hindistan, Nijerya, Avustralya… karışık); `karisik` aynı cümlede iki dil ("Yarın Selma'yla lunch yapıyoruz, sonra deadline var").

## Anlatan

```json
{ "id": "A01", "dil": "tr", "anlatan": "Ad Soyad", "yer": "Şehir, Ülke", "kim": "kim olduğu, bir satır",
  "bilinen": [ { "ad": "Nurcan Efe", "tur": "kisi", "kim": "iş arkadaşın" } ],
  "kayitlar": [ … 10 kayıt … ] }
```

`bilinen`: kayıtlardan önce zaten tanınanlar, 6–9 tane, en az dördü kişi. `tur`: `kisi`, `is` (şirket, dükkân, proje), `okul`, `yer` (şehir, semt, ülke), `topluluk` (kulüp, takım, dernek). `kim`: anlatana göre kim, ikinci tekil kişi.
Her anlatanda **sesi birbirine benzeyen iki ad** olsun (Kerem ile Kerim, Erin ile Aaron gibi). Anlatanların yarısında ayrıca **aynı ön adı taşıyan iki kişi** olsun; ikisi de bilinenlerde soyadıyla dursun.

## Kayıt

```json
{ "id": "A01-03", "gun": "2027-03-09T19:30", "metin": "…", "zorluk": ["saat", "olumsuz"],
  "etiket": { "varlik": [], "bag": [], "gun_isi": [], "sure": [], "tutar": [], "guncelle": [], "yok": [] } }
```

`gun`: kaydın söylendiği yerel gün ve saat. Kayıtlar tarih sırasında. "Yarın", "cuma" bu günden sayılır.

### varlik: adı geçen gerçek şeyler
`{ "ad": "Nurcan Efe", "tur": "kisi", "yazilis": ["Nurcan'la"] }`
- `ad` doğru ve tam ad. Bilinen biriyse bilinenlerdeki adın aynısı. Yeni biriyse metinde söylendiği kadarı.
- `yazilis`: metinde geçtiği biçim, aynen.
- Yazma: adı olmayanlar ("annem", "patronum", "hastane"), geçerken anılan market ve marka adları, film, kitap ve oyun kişileri, düzeltilen yanlış ad.

### bag: bu kaydın söylediği bağlar
`{ "a": "Nurcan Efe", "b": "Deniz Matbaa", "tur": "is", "zaman": "simdi", "kip": "gercek" }`
- `a` bir kişi ya da `"ben"`. `b` listedeki ad. `tur`: `aile`; `sevgili` (eş, nişanlı da); `arkadas` (iki başka kişi arasında; tanışmak da); `is` (çalışmak, kurmak, ortak olmak); `okul` (okumak, ders vermek, mezun olmak); `yasam` (orada oturmak); `uyelik` (kulüp, takım).
- `zaman`: `simdi`, `gecmis` (artık öyle değil), `gelecek` (kesinleşmiş, henüz olmamış).
- `kip`: `gercek`; `dusunce` (istiyor, düşünüyor, başvurdu ama sonuç yok); `soylenti` ("galiba", "duydum ki", anlatan emin değil).
- Yalnız bu kayıtta söylenen ya da ondan kesin çıkan bağ. Anlatanın biriyle yalnızca arkadaş ya da tanıdık olduğunu yazma. Bilinenlerde zaten yazan bağ bu kayıtta yeniden söylenmediyse yazma.

### gun_isi: takvime girecekler
`{ "ne": "bütçe toplantısı", "kiminle": ["Nurcan Efe"], "gun": "2027-03-12", "saat": "15:40", "saat_soz": "dörde yirmi kala", "durum": "olacak" }`
- Yalnız anlatanın kendi işleri: belli biriyle buluşma, arama, toplantı; günü olan sınav, randevu, yolculuk, son teslim, etkinlik.
- Olmuş buluşma da yazılır (`oldu`). Günlük ufak işler (alışveriş, yemek, spor), alışkanlıklar ve "belki", "bir ara", "maybe" ile söylenenler yazılmaz.
- `kiminle`: adı geçenler; adsız akrabayı "annem" gibi yaz. `gun` söylenmediyse `null`. `saat` söylenmediyse `null` ve `saat_soz` yok.
- Sayma: tek başına gün adı önümüzdeki ilk o gündür. "Haftaya salı" ve "next Tuesday" bir sonraki takvim haftasının salısıdır; bu ikisini yalnız bu anlamda kullan. Geçmişte gün adı son geçen o gündür.
- Öğleden önce mi sonra mı söylenmediyse 1–7 öğleden sonra, 8–12 söylendiği gibidir. Britanyalı "half five" 17:30'dur.

### sure: önündeki bir gün için kendi saatleri
`{ "ne": "rapor", "dakika": 150, "tur": "is", "soz": "iki buçuk saat" }`
`tur`: `bos` (boş vakti), `is` (yapacağı işin süresi), `yol` (gidiş ya da dönüş). Uyku, geçmişte harcanan süre, filmin uzunluğu, başkasının süresi yazılmaz.

### tutar: söylenen her para
`{ "miktar": 450, "birim": "EUR", "soz": "dört yüz elli euro" }` (`TRY`, `USD`, `EUR`, `GBP`, `INR`, `NGN`, `AUD`, …)

### guncelle: önceki bir kaydın takvim işine ne oldu
`{ "kayit": "A01-02", "ne": "o kayıttaki `ne`nin aynısı", "sonuc": "ertelendi", "gun": "2027-03-15", "saat": null }`
`sonuc`: `oldu`, `olmadi` (iptal, vazgeçti), `ertelendi`. Güncellenen iş bu kayıtta `gun_isi`ne yeniden yazılmaz.

### yok: dikkatsiz birinin yazacağı, ama yazılmaması gereken
`{ "tur": "varlik", "ad": "Kerim", "neden": "duzeltme" }`
`{ "tur": "bag", "a": "Nurcan Efe", "b": "Deniz Matbaa", "bag": "is", "neden": "olumsuz" }`
`{ "tur": "gun_isi", "ne": "sinema", "kiminle": ["Kerem"], "gun": "2027-03-12", "neden": "olumsuz" }`
- `neden`: `olumsuz` (öyle değil, olmayacak), `duzeltme` (yanlış söyleyip düzeltti), `kurgu` (rüya, dizi, oyun, şaka), `baskasi` (başkasının işi), `belirsiz` ("belki", "keşke").
- `varlik` için: o ad bu kayda hiç bağlanmamalı. `bag` için: bugün geçerli, gerçek bir bağ gibi durmamalı. `gun_isi` için: takvimde olacak ya da olmuş bir iş gibi durmamalı.
- Metin gerçekten yanıltıcı olmalı; kimsenin yanılmayacağı şeyi yazma.

## Yazarların sorduğu yerler

Beş yazar da aynı yerlerde durdu; hepsi böyle yaptı, ikinci işaretleyen de böyle yapar.
- İstenen, başvurulan bağın `zaman`ı `gelecek` yazılır ama puanlanmaz.
- `guncelle`de gün ve saat yalnız `ertelendi` için yazılır (öne alınan iş de `ertelendi`dir; "aynı saatte" denmişse eski saat).
- `yok` satırındaki ad, metinde söylendiği biçimdedir.
- Rüyada, şakada, iptal olan işte adı geçen gerçek kişi ve şehir yine `varlik`tır; yalnız olmayan şey `yok`tur.
- Belli bir günde yapılmış telefon konuşması ya da birlikte yenen yemek `gun_isi`dir (`oldu`); mesaj ve mektup değildir.
- Bitmiş bağ `gecmis` diye yazılır; metin bugün için açıkça yalanlıyorsa ayrıca `yok`a da yazılır.
- Kulübün başkanı `uyelik`tir. Bir takımın antrenörlüğü `is` de `uyelik` de sayılır.
- "Dolar" tek başına anlatanın yaşadığı ülkenin dolarıdır.
- Adsız işyerine ("muhasebeden", "müfettiş") bağ yazılmaz.

## Her anlatanda en az

`zorluk` işaretleri, on kayıtta: `benzer_ad` 2, `olumsuz` 3, `saat` 3 (dakikalı: "dörde çeyrek kala", "18.25"), `sure` 2, `para` 2, `duzeltme` 1, `dusunce` 2, `gecmis` 1, `kurgu` 1, `guncelle` 1, `bos` 1 (gündelik, içinde kaydedilecek hiçbir şey olmayan kayıt: bütün etiketler boş).
Bir kayıt birden çok işaret taşıyabilir. İşaretler sırayla ve kalıpla dizilmesin.

## Kaydetmeden önce

`node research/kayit400/dogrula.mjs <dosya>` hatasız bitmeli. Sonra her kaydı bir kez daha, yalnız metni okuyarak gözden geçir: etiket metnin söylediğinden fazlasını ya da azını mı söylüyor? Günleri takvimden say.
