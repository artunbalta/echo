# Forenod'un haritası

27 Aralık 2026. Rehberin 0. aşaması: hangi ekran hangi koddan geliyor, hangi sayı gerçek, hangi aşama nerede.

Bütün masa tek sayfadır (`/dashboard`). Durumun tamamı bir `Profile` nesnesidir (`dashboard/memory.ts`). Kendi bilgisayarında `.data/hesap.json` dosyasında, sitede Supabase'deki özel kovada (`kisi/<id>.json`) durur. Her şey bu nesneden yeniden hesaplanır; bir sayfa silinince ona dayanan her şey de gider.

## Ekran → kod → kayıt → test

Yollar `apps/web/src/app/(village)/dashboard/` altındadır.

| Ekran | Kod | Nereden besleniyor | Test |
|---|---|---|---|
| Şu an | `Now.tsx`, `ahead.ts`, `seal.ts`, `settle.ts` | günlük sayfaları | `unasked`, `past`, `sonuc` |
| Vaktin yetmiyor | `Choose.tsx`, `choice.ts`, `course.ts` | günlükte söylenen saatler | `karar`, `deger`, `kararsahne` |
| Dışarıda değişen | `Away.tsx`, `outside.ts`, `week.ts` | `/api/dashboard/disari` | `disari` |
| Resmî sayfalar | `Rules.tsx`, `official.ts`; dışarı çıkan: `src/lib/disari` (`izin` liste, `getir` kapı, `resmi` okuyucu, `nobet` tur, `depo` kayıt) | `/api/dashboard/disari` | `kapsam` |
| Taşınma | `Moving.tsx`, `move.ts`, `days.ts`, `climate.ts`, `street.ts`, `coat.ts` | günlükte söylenen günler; hava uydurma | `tasinma` |
| Dünyam | `Parallel.tsx`, `Opens.tsx`, `useHinges.ts`, `hinges.ts`, `worlds.ts`; 10.000 dünya: `lived.ts`, sıklıklar ve kaynakları: `rates.ts`, ülke ülke sayılar: `landrates.ts` (elle değil, `research/ulkeler/tablo.mjs` yazar), yakınların hayatı: `people.ts`, moral, para, uyku, saat: `states.ts`, "yaparsan, yapmazsan": `whatif.ts`, `IfDone.tsx`, sayılmış şeylerin payı: `bases.ts`, sözler: `says.ts`, oynanan: `stepin.ts`; resim: `scenes.ts`, `happenings.ts`, `stage.ts`; okuyan: `api/dashboard/hinges.ts` | anlatılanların ucu açık kalanları ve kimsenin anlatmadığı şeylerin gerçek hayattaki sıklığı (C180); anlatılmadıysa dünya yok. Yakınların da kendi hayatı var (C181), sıklıklar yaşadığı ülkenin (C182) | `hinges`, `worlds`, `yasanan`, `yasayan` |
| Mühürlü sınav | `Exam.tsx`, `sealed.ts`, `useSealed.ts` | Dünyam'ın önümüzdeki üç ay için söyledikleri, günü gelene kadar kapalı; yanında yalnız yaşı ve ülkeyi bilen birinin söyleyeceği (C181). Kuralları `research/yasayan/MUHUR.md` | `muhur` |
| Takvim, uyku, konum | `Connect.tsx`, `almanac.ts` (takvim), `FromPhone.tsx`, `measured.ts` (uyku, konum) | kişinin kendi seçtiği dosya; uyku ve konumdan yalnız birkaç sayı, yalnız o tarayıcıda; konuklar ve yerler hiç alınmaz (C181) | `takvim` |
| Başkaları ne yaşadı? | `Numbers.tsx`, `crossroads.ts` | `research/` sayıları, gerçek insanlar | `crossroads`, `yol` |
| Sen | `You.tsx`, `card.ts`, `Which.tsx` | anlatılan geçmiş | `card`, `past` |
| Harita | `Graph.tsx`, `atlas.ts`, `circle.ts` | kişiler, yerler, okullar, işler ve bağları. Sınav, teslim, randevu, görüşme haritada durmaz; takvimde ve ait olduğu okulun, işin kartında durur (C179) | `place`, `dashboard` |
| Günlük, takvim, hedefler, projeler | `Diary.tsx`, `Filled.tsx`, `agenda.ts`, `leg.ts` (gidiş ve dönüş), `when.ts`; okuyan: `api/dashboard/plans.ts` | okuyucunun buldukları; adı olmasa da haftalar süren iş Projeler'de durur (C177) | `agenda`, `yolculuk` |
| Yanlış duyulanı düzeltme | `straight.ts`, `useStraight.ts`; okuyan: `api/dashboard/straight.ts` | bütün harita bütün anlatılanla karşılaştırılır; emin olduğunu düzeltir, olmadığını düğmeyle sorar, düzelttiği Sen kartında geri alınır (C178); sözcük olan soyadı, aynı adlı iki kişi, sınavın hangi okulun olduğu (C179) | `dogru` |
| Açıklanması gerekenler | `asks.ts`, `hinges.ts` (`owed`), `value.ts` | hepsini okuyanın eksik bulduğu; günü gelen ucu açık iş düğmeyle sorulur (C175) | `gunu`, `past`, `deger` |
| Forenod'a sor | `Ask.tsx`, `answered.ts`; okuyan: `api/dashboard/answer.ts`; okuyucu yoksa `told.ts`, `recall.ts` | bütün anlatılanlar ve takvim; cevap hep kendi cümlesine dayanır (C175) | `sorulan`, `told`, `recall` |
| Şirket | `Firm.tsx`, `mates.ts`, `lib/desk/company.ts` | herkesin kendi bastığı düğme | `company` |
| Ayarlar, plan, halka | `Settings.tsx`, `Limit.tsx`, `lib/desk/` | hesap, sayaçlar | `desk`, `paid` |
| Kaydetme, iki sayfa | `account.ts`, `joined.ts`; sunucu: `lib/desk/order.ts`, `keep.ts`, `back.ts` | tarayıcıdaki ve hesaptaki masa | `kabul`, `ikisayfa` |

Okuma zinciri: `journal.ts` → `nearby.ts` (kendi bilgisayarında) ya da `/api/masa/oku` (sitede) → `api/dashboard/readers.ts` → `lib/desk/cloud.ts` (Claude Haiku 5.5). Okuyucu yoksa yalnız kurallar okur. Okumadan önce sayfaya bir kez "bu gerçekten onun hayatında mı?" diye bakılır (`real.ts`, `unsaid.ts`): geri alınan söz ve yaşanmamış sahne okunan hâlden çıkar, sayfa söylendiği gibi kalır (`gercek`).

## Ekrandaki yüzdeler neye dayanıyor

| Nerede | Ne | Gerçek mi |
|---|---|---|
| Dünyam | "100 dünyanın 34'ünde" (C180): yaşatılan 10.000 dünyanın sayımı. Anlatılanın ihtimali okuyucunun tahmini, anlatılmayanınki `rates.ts`'teki sıklık. "Ne sıklıkta, nereden biliyorum" listesinde her sayının kaynağı ve ölçüm mü, başka ülkeden ödünç mü, tahmin mi olduğu yazar | Dokuz büyük olayın sıklığı 4.226 gerçek hayatta tuttu, fark en çok 1,1 puan (`research/ufuk`). Ötekiler yayınlardan. Okuyucunun verdiği ihtimal hiç görmediği gruplarda ortalama 11,4 puan şaştı, sınır 10'du (C181, `research/yasayan`). Birinin kendi üç ayıyla hiç karşılaştırılmadı; bunu mühürlü sınav sayacak, otuz zarf açılmadan puan vermez. Belli oldukça önceden bilinip bilinmediği sayılıp yazılır. |
| Başkaları ne yaşadı? | benzer hayatlardan kaçının böyle gittiği | 855 gerçek kişide sınandı: yirmi yolun içinde olma %86,5, söylenen %88,7 (`research/twenty`). |
| Zarflar | sözünü tutma tahmini | Yüzde yazmaz (C175). Açılınca "yaparsın demiştim" ya da demediğim yazar. |
| Vaktin yetmiyor, Dışarıda değişen, Taşınma | yüzde yok | Yalnız dakika ve gün. Sonucu anlatılınca hesabın tutup tutmadığı yazılır. |
| Halka | kalan anlatış | Sayaç. |

## Ücretli dış hizmetler

Yalnız metin okuyan model. Dış arama, konum, hava, takvim hizmeti yok. Testler ağ olmadan çalışır.

## Rehberin aşamaları

| Aşama | Durum | Geçme koşulu nerede sınanıyor |
|---|---|---|
| 0 Keşif | Bitti | Dünkü sürümle dondurulmuş eski masa bugün aynı açılıyor: `eskimasa` |
| 1 Kayıt | Vardı | `voice`, `speaking`, `desk`; onaysız dış çağrı yok |
| 2 Hafıza | Vardı | `past`, `card`, `company` (iki ayrı Ece) |
| 3 Karar | Bitti (C155) | 60 dakika devredilince sonuç değişiyor, yol 20 dakikaysa sınır 40: `karar` |
| 4 Dünya | Bitti (C155) | Aynı köyde yan yana; oynanan gerçeğe yazılmıyor: `kararsahne` |
| 5 İlk dış olay | Bitti, uydurma kaynakla (C156) | Ada'nınki değişiyor, Deniz'inki değişmiyor: `disari` |
| 6 Kalite ve maliyet | Bitti (C158) | Bölüm 9 aynen çıkıyor: `maliyet`; dondurulmuş tahmin: `seal`, `sonuc` |
| 7 Görsel çeşitlilik | Bitti (C159), gerçek telefonda denenmedi | Aynı an, nasıl gelinirse gelinsin aynı resim; anahtarsız ev yok; kar yalnız yağdığı yerde: `tasinma` |
| 8 Kapsam | Bitti (C160, C161), canlı yakalama henüz ölçülmedi | İzin yoksa bakılmıyor, aynı haber bir kez, ulaşılamayan sayfa ve kaçan duyuru görünüyor: `kapsam`; Türkiye, Amerika, Avrupa, Hollanda, Almanya, İngiltere: `ulkeler`; 12 yıllık defter: `research/kapsam` |
| 9 Deney | Bitti (C157, C162) | Hangi sayfaya bakmalı: `research/bilgi`. SQL/Graphiti ve soruyu kim anlasın (kural, anlam modeli, SemIf yöntemi, okuyucu): `research/hafiza`, plan ve kilit önce kaydedildi, aynı girdilerle yeniden koşulur. Kendi defterimizde kaldık. Jev denendi (C164, `research/jev`): soruyu bugünkü okuyucudan iyi dinliyor, duyulanı denetlemede düşünen okuyucuyla başa baş. Ürüne girmedi: anlatılanlar üçüncü bir şirkete gider, önce izin sorulur |
| 10 Ekip | Bitti (C163, C165) | Teslim günü ve seçenekler şirkete söylenenlerden sayılıyor: `research/teslim`. İkinci program 10.000 planda aynı sonucu buldu. Duyma ilk sınavdan kaldı, ikincisinden geçti (32 günde 5 yanlış), daha zor yazılmış 80 konuşmada kaldı (252 günde 62 yanlış, C164). İkinci bir dinleyici bunu 18’e indiriyor; C165’ten beri üründe, emin olmadığını “Doğru / Yanlış” diye soruyor. Gerçek teslimle doğrulanmadı, o yüzden yüzde yok. Resmî tatiller (1 Ocak dışında) ve teslimin içinde yürümek yok |

## Kabul listesi (rehber 11.4)

Yirmi zor durum tek tek denendi (C169): tablo, ölçülenler ve yeniden koşma komutları `research/kabul/README.md` içinde. On dokuzu tutuyor. T09 (rakip ürününü incelemek) yapılmadı; rakip haberi izleyen bir parça yok.

Masanın kısa bir anlatıdan ne anladığı 400 uydurma kayıtla ölçüldü (C171): `research/kayit400/`. Kapalı 280 kayıtta on altı eşiğin onu tuttu. En zayıf yer rüya, dizi ve düzeltilen ad; sonra bağlar ve sesten gelen yeni adlar.

Rüya ve düzeltme için eklenen ilk bakış yeni 210 kapalı kayıtta ölçüldü (C172): `research/gercek/`. Aynı kayıtlarda tuzağa düşme %47,3'ten %8,8'e indi, sekiz eşiğin sekizi tuttu. "O iş sonra ne oldu" ölçüsü orada geriledi (93,5 → 85,7, 61 sonuç).

Bunun için yazılan 200 kapalı kayıtta gerileme görülmedi: canlıdaki sürüm 246 sonucun 228'ini yakaladı (C173, `research/sonuc/`). Denenen yeni okuma daha iyi çıkmadı, geri alındı. Yalnız gün ve saat sayan kuralların hataları düzeltildi.

## Bilinen sınırlar

- Gerçek telefonda (iOS, Android) denenmedi; yalnız telefon genişliğinde tarayıcıda.
- Canlıda Groq dinliyor (C168): herkesin toplamı günde 95 kayıt. Dolunca tarayıcı dinler; o iki kat yanlış duyar. Telefonda ve Safari'de sözler konuşurken değil bitince görünür.
- "Vaktin yetmiyor", "Dışarıda değişen" ve "Taşınma" yalnız uydurma günlüklerle ölçüldü.
- Dünyam gerçek insanda sınanmadı (C174, C180, C181). Sıklıklar on dört ülkenin kendi sayıları (C182); arkadaşlık, ilişki, terfi ve masraf yalnız ABD'de sayılmış, ödünç olduğu yazar. Yalnız ABD'de, 20-35 yaşta sınandı. Yapay zekâ, rakip ve kural değişimi bizim tahminimiz; yapay zekâya her çeyrek yeniden bakılır (`.github/workflows/oranlar.yml`, kalırsa GitHub posta atar). Hızı gerçek telefonda ölçülmedi.
- Takvim, uyku ve konumun bir dünyayı daha doğru yapıp yapmadığı ölçülmedi (C181). Yalnız uydurma dosyalarla denendi; gerçek bir Apple Sağlık ya da Google Zaman Çizelgesi dosyasıyla denenmedi.
- Zor dünyalar (hastane, deprem, tükenmek, ailede hastalık) yalnız "Zor olanları da göster" denince açılır. Bir klinisyen bakmadan gönüllülere açılmamalı.
- "Forenod'a sor" 48 soruyla, dokuz uydurma kişide denendi (C175); kapalı sınav değil.
- Projeler ve yolculuklar yalnız uydurma metinlerle denendi (C177). Projeler bundan sonra anlatılanlardan çıkar; eski sayfalar yeniden okunmaz. Okuyucu arada bir dönüşü kaçırıyor.
- Yanlış duyulan adlar ve günler arası bağlar on iki uydurma hayatta, bilgisayar sesiyle ölçüldü (C178, `research/kulak/`). Sesten yüz addan sekizi hâlâ doğru durmuyor ve çoğu sorulmuyor. Kendi bilgisayarında bu bakış kapalı. C179'un ölçüleri alıştırma hayatlarındandır, kapalı sınav değil.
- İnsan deneyi yok. Rehberin H1–H3'ü 30, sonra 120 gönüllü istiyor.
