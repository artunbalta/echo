# ECHO · Pre-seed için ürün ve kanıt planı

**Seni en iyi kim tanıyor?** Sen, yakın bir arkadaşın, yoksa bir kararını görmüş olan ECHO mu?

İlk beş aşamadaki ürün ve araştırma araçları tamamlandı. Stage 6.1 canlıya alındı. Gönüllü katılımı, ticari görüşmeler ve bağımsız doğrulama henüz yapılmadı. Bu dosyadaki sayısal ürün ve satış hedefleri ilk deneme için öneridir. İşaretler geliştirme durumunu gösterir.

[Ürün ve kanıt özeti](preseed.html) · [İlk 90 saniye gözlem formu](first-session.html) · [Araştırma protokolü](../../research/next_choice/README.md) · [Uzaktan test](https://echovirtualworld.com/playtest) · [Raporları incele](field-review.html)

## Stage 1 · İlk 90 saniye

- [x] 1.1 Türkçe `/tr` ve İngilizce `/` üzerinden tek tıkla `/first`. Üyelik ve 3B dünyanın yüklenmesi gerekmez. Siyah beyaz ana sayfa ve metin tabanlı ilk tur, isteğe bağlı müzik, hareket azaltma seçeneği. Görselli önceki sürümün kayıtları [arşivde](FIRST-ART.md).
- [x] 1.2 Son Vapur'da bir gözlem ve üç tahmin. Oyuncu isterse başta kendi üç niyetini kilitler. Mühürler önceki seçimleri, o andaki olasılığı ve önceki mührü içerir. İlk seçim puanlanmaz.
- [x] 1.3 Dört ekran boyutu, dokunmatik kullanım, klavyeyle seçim, sayaç istekleri engellendiğinde devam etme, hasarlı kayıt, sürenin dolması ve silme kontrolleri.

**Gösterim sırası** — İlk 10 saniyede soruyu göster. Sonraki 40 saniyede limonlar, el arabası, sağanak ve şapka kararlarını ver. Sonraki 20 saniyede bir zarfı aç ve mümkünse yanıldığı anı göster. Son 20 saniyede “Neden?” ve alternatif geçmişi dene. Bu bir gösterim planı. Gerçek bitirme süreleri henüz ölçülmedi.

**Model** — Yeni turlar [model 2](../../apps/web/src/lib/first/MODEL.md) kullanır. Durup yardım etme, zamandan vazgeçme ve fiziksel çaba için üçer olası düzeyin 27 birleşimi üzerinden Bayes güncellemesi yapılır. Başlangıç katsayıları tasarım varsayımlarıdır. Eski turlar kendi ilk sürümüyle tamamlanır. Kendi ön beyanın ve arkadaşın tahminleri modele girdi olmaz. SHA-256 zinciri yerel tutarlılığı kontrol eder. Haricî zaman damgası veya hile önleme garantisi sağlamaz.

## Stage 2 · Arkadaşın seni tanıyor mu?

- [x] 2.1 `/first#invite` üzerinden oyuncunun isteğiyle yedi günlük kayıt ve davet. Cevaplar davete girmez. Arkadaşın tahminleri asıl tarayıcıya şifreli yanıt bağlantısıyla döner.
- [x] 2.2 Aynı üç kararda arkadaş, ECHO ve varsa kişinin niyeti. Erken yanıtı gizleme, beraberlik, yanlış cihaz, bozuk bağlantı ve yeniden yükleme denendi.
- [x] 2.3 Tek cihazda ekran devri, sadece puanları gösteren önizlenebilir PNG kartı ve arkadaşın kendi turuna başlaması.

**Kullanım sınırı** — Her iki kişi de aynı site adresine ulaşabilmeli. Paylaşım için [canlı davet akışını](https://echovirtualworld.com/first#invite) kullan. Yerel geliştirme adresi `localhost` başka bir telefona hizmet vermez. Daveti alan herkes tahmin gönderebilir. Kimlik doğrulaması yoktur. Telefonda perde, ekranı yanlışlıkla görmeyi önler. Anahtar ilk tarayıcıda kalır. Dönen bağlantıyı aynı profilde aç veya yanıt alanına yapıştır. Tarayıcı temizlenirse anahtar kurtarılamaz. Kaydın süresi turun başlangıcından itibaren yedi gündür. Temizlik sayfa kullanıldığında çalışır.

## Stage 3 · Meet Your Echo

- [x] 3.1 İlk hikâyeden sonra “Yankınla tanış”. Hangi kararın etkili olduğunu gör, alternatif bir önceki kararı dene, asıl tahmini koru.
- [x] 3.2 Tam erişimli tek kişilik köyde `/parcel/84dcee5ffffffff#meet-your-echo`. Açtığın zarfı sorgula, bir anıyı gelecek öğrenmeden çıkar veya geri al. Kayıt yoksa kalıcı iz bırakmayan prova. Hareket azaltma ve eksik karakter dosyası için yedek görünüm.
- [x] 3.3 İzinli tarayıcıda 20 saat sonra açılan dönüş bileti. Kısa hikâye, köy ve araştırma ayrı kalır. Köydeki buluşma mevcut pilotta, çok oyunculu odada ve kısa ziyaretçi önizlemesinde açılmaz.

Diyaloglar eldeki kararlara göre seçilen yazılı repliklerdir. Hikâye köyde kişiye özel eğitime dönüşmez. Zarfı kapatıp köye döndüğünde buluşma sırasında askıya alınan olay saati devam eder.

## Stage 4 · Araştırma

- [x] 4.1 `/audit` içinde eşleşmiş ve karıştırılmış tahminleri karşılaştır. Her ortak maddede diğer uygun kişilerin tahminlerine göre beklenen skoru hesapla. Tek gözlemi olan maddeleri her iki taraftan çıkar. Aynı kişileri eşit ağırlıkla değerlendir. Yerel dosyadan indirilebilir rapor al.
- [x] 4.2 [Sıradaki karar](../../research/next_choice/README.md) deneyi için iki kol, eşit süre, tahmin kilidi, ortak saklı görevler, tekrar ve yeni madde ayrımı, eşleştirilmiş geçmiş kontrolü, belirsizlik ve kayıp katılımcı duyarlılığı.
- [x] 4.3 Önceki pilotun ön kaydına dokunmadan ayrı bir protokol taslağı, örüntülü ve bağımsız yapay veri denemeleri, örneklem duyarlılığı ve isteğe bağlı dış görev.

**Araştırma kararı** — İlk soru aynı madde tekrarlandığında kişi geçmişinin ne kattığı. İkinci soru yeni bir karara aktarım. [Mevcut iç analiz §3.1](../../research/paper/brief.md) ilk soruya aittir. Yeni çalışmanın birincil ölçümü altı ortak görevdeki birleşik Brier kaybıdır. Yeni görevler alt grubunu ve dış görevi ayrı raporla. Sadece birleşik sonuçtan yeni kararlara aktarım çıkarma.

Varsayımsal simülasyonda uyarlamalı seçimin beklenen kazancı 0,00274. Altmış tam blokta, yani 120 kayıtta, yüzde 80 güç için görülebilir yaklaşık fark 0,0330. Bu koşullarda küçük bir deneme üstünlük göstermek için yetersiz. Önce ayrı fizibilite verisiyle senaryoları, kaybı ve anlamlı en küçük farkı belirle. Duyarlılık hesabını yenile ve protokolü veriye bakmadan dondur.

## Stage 5 · Pre-seed dosyası ve doğrulama

- [x] 5.1 [İki sayfalık İngilizce özet](preseed.html), örnek denetim raporu ve ilk satış deneyi. Önceki 55 saniyelik filmler arşiv kaydıdır. Yeni arayüzü doğrudan canlıdan göster.
- [x] 5.2 C92 adım sayaçları ve [çevrimdışı gözlem formu](first-session.html). Bu form ad, e-posta veya oyun kararları istemez. Gözlemleri yalnızca açık sayfada tutar. CSV indirilirse dosya gözlemcide kalır.
- [x] 5.3 Web, araştırma ve tarayıcı testleri, üretim derlemesi, tablet ve telefon boyutlarında kontrol.

### Satış deneyi

İlk hedef, sentetik katılımcı kullanan araştırma ekiplerinin model veya araştırma sorumluları. Satın alma kararı yeni modelin yayımlanması, bir tedarikçinin yenilenmesi veya pahalı bir kişiselleştirme adımının korunması olabilir. İlk konuşmada son verdikleri bu tür kararı, yanlış kararın maliyetini ve bütçenin kimde olduğunu sor.

**İki hafta ve 5.000 USD** ilk fiyat hipotezi. Bir model, önceden ayrılmış bir sonuç tablosu ve bir ticari karar. İlk iki gün ölçüt, veri izni, sızıntı ve karşılaştırma zemini kontrol edilir. Sonraki beş iş gününde ortak maddelerde model, kalabalık ve karıştırılmış kimlik skorları karşılaştırılır. Son üç günde belirsizlik, kapsam dışı satırlar, tekrar çalıştırma tarifi ve önerilen karar teslim edilir. Anlaşma, fiyat kabulü veya gelir henüz yok.

İlk görüşme için gönderilmemiş taslak

> **Subject — Would your audience model notice a swap?**
>
> We built a browser audit that pairs each prediction with its intended respondent, then measures what changes when identities are shuffled. It runs on an approved local CSV. Which release or vendor decision would change if the difference were small? Could we spend 20 minutes looking at a synthetic example together? No customer files are needed for the call.

### Ölçüm ve kararlar

| Gözlem | Ne gösterir | Sınır |
| --- | --- | --- |
| `ferry_arrived`, `ferry_chose`, `ferry_finished`, `ferry_revealed` | Hikâyeye geliş, ilk seçim, son seçim ve zarfları açma | Sayaçlar süreyi ölçmez. |
| `ferry_duel`, `duel_arrived`, `duel_finished`, `ferry_compared` | Davet düğmesi, misafir akışı, yanıt ve eşleştirme | Kişi veya davet bazında bağlantı kurulmaz. |
| `ferry_met`, `ferry_returned` | İlk buluşma düğmesi ve dönüş kararının verilmesi | Benzersiz oyuncu, D1 veya D7 bağlılığı ölçülmez. |
| İlk 12 gözlem | Süre, yardım ihtiyacı, tahmini anlama, açıklamayı bulma, arkadaşla kıyaslama | Gözlenmeyen sosyal görevleri kendi paydasına katma. |
| Alıcı görüşmeleri | Teklif verilen, ödeme yapan ve tekrar alan ekip sayıları | Görüşmeyi veya sözlü ilgiyi gelir sayma. |

Adım istekleri sayfa başına bir kez, sadece adım adıyla gönderilir. Kayıt için mevcut `0041_steps` ve saklama yapılandırması gerekir. Yönetici `GET /api/steps` ile günlük toplamları alır. Yenilemeler ve eksik istekler sayıları etkiler. Ham oyun seçimleri veya davet anahtarları bu sayaçlara girmez.

### Yeniden doğrulama

```sh
npm run typecheck
npm run check:register
(cd apps/web && TSX_TSCONFIG_PATH="$PWD/tsconfig.json" node --import tsx --test --test-concurrency=4 tests/*.test.mts)
(cd apps/web && ../../node_modules/.bin/playwright test tests/e2e/firstStory.spec.ts tests/e2e/field.spec.ts tests/e2e/friendDuel.spec.ts tests/e2e/encounter.spec.ts --workers=1)
VECLIB_MAXIMUM_THREADS=1 OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 services/ml/.venv/bin/python -m pytest research/next_choice/tests research/pilot/tests -q
python3 -m research.next_choice sensitivity --pairs 60
NEXT_DIST_DIR=.next-check npm run build -w @echo/web
```

Tarayıcı testleri kurulu Chromium kullanır. Bu makinede mevcut Chrome for Testing çalıştırılabilir dosyası yerel test ayarında gösterildi. Üretim derlemesi türleri kontrol eder, lint çalıştırmaz. Canlı site GitHub main üzerinden Vercel’e dağıtıldı. Gerçek ödeme, dışa e-posta veya üretim veritabanı şeması değişikliği yapılmadı.

## Stage 6 · Saha

- [x] **6.1.1** [İngilizce ana sayfa](https://echovirtualworld.com/) ve [ilk tur](https://echovirtualworld.com/first). Köyü ayrı rotada tut. Açılış dili kayıtlı çerezden etkilenmesin.
- [x] **6.1.2** Geçmişi görmeyen karşılaştırma modeli ve güncellenen kişisel olasılıkları seçimden önce birlikte kilitle. 16 olası sonucu, geçmişte tek cevabı tersine çevirmeyi ve eski kayıtları doğrula.
- [x] **6.1.3** [Gönüllü uzaktan test](https://echovirtualworld.com/playtest). 18 yaş teyidi, onam, ayrı oturum, erken çıkış, geri çekilme, rapor inceleme ve isteğe bağlı paylaşım. [Uygulama kılavuzu](playtest.md).
- [x] **6.1.4** [Gözlem formu](first-session.html) ile [uzaktan rapor inceleme aracını](field-review.html) ayrı tut. [Kayıp gözlemler ve tekrarlı dosyalar](FIELD-REVIEW.md) için kuralları belirle.
- [x] **6.1.5** [Yayın e91fab6](https://github.com/artunbalta/echo/commit/e91fab6a0326c7c9e0cedc7cbfb1fe126395b15a). 786 yerel web testi, üretim kopyasında 11, canlı sitede 7 Chromium senaryosu geçti. Sayım istekleri otomatik testlerde engellendi. GitHub'ın ayrı performans işinde köyün rota planlaması ve bölge oluşturma süreleri 400 ms sınırını aştı. Yerel seri testte ikisi de geçti.
- [x] **6.1.5a** [Köy ve ECHO](https://echovirtualworld.com/parcel/84dcee5ffffffff#meet-your-echo). Misafir karşılaşmasında süre durur. Dört kapıda 12 yaklaşım denendi. 11 yaklaşımda karakter kapıya dönerek üç vuruş yaptı. Engelli yaklaşımda vuruş iptal edildi.
- [x] **6.1.5b** [Harita ve seçimler](https://github.com/artunbalta/echo/commit/c35de2def4b4d8134053b53b765612711bf78bea). Film ve seçim sahnesi aynı kese çizimini kullanıyor. Yerel üretim derlemesinde, Chromium'da iki ekran genişliğiyle yapılan dört açılışın ortanca etkileşime hazır olma süresi 1,75 saniyeden 0,41 saniyeye indi. Ölçüm /village sayfasında gezinme başlangıcından haritanın hazır sinyaline kadar yapıldı. Sahiplik servisi test verisiyle yanıtladı. Bu süre gerçek ziyaretçilerin bağlantı hızını temsil etmiyor. Haritada 49 noktaya tıklandı. 48 seçimde koordinatlar ve arazi doğrulandı. Kalan seçim ortak alana denk geldi. 794 web testi, 19 araştırma aracı testi ve yerel üretim derlemesindeki 13 tarayıcı senaryosu geçti.
- [ ] **6.1.6 · İlk 14 gün.** Onay veren, oyunu ilk kez gören 12 yetişkin. İlk hedef 9 kişinin yardımsız 90 saniye içinde zarfları açması ve tahminin ne zaman yazıldığını doğru açıklaması. Hedefi tutturamazsak en sık engeli düzelt ve yeni bir grupla tekrar dene. Sonraki görevlerde tahminin gerekçesini ve arkadaşla kıyaslamayı ayrı gözle.
- [ ] **6.2 · Gün 15–45.** On alıcı görüşmesi, üç uygun deneme dosyası ve bir ücretli pilot hedefle. Yeniden sipariş sorusunu bir sonraki model sürümünde sor. Teklif karar değiştirmiyorsa alıcı ve kapsamı gözden geçir.
- [ ] **6.3 · Gün 46–90.** Bağımsız tekrar için araştırmacı bul. Ayrı araştırma onamı, örneklem hesabı ve dondurulmuş protokol sonrası ilk uygun çalışmayı yürüt. Transfer kanıtı yetersizse iddiayı daralt. Yatırımcıya yalnızca ölçülen sonuçları taşı. Finansman ihtiyacını gerçek ekip maliyetleri ve çalışmanın örneklem bütçesiyle hesapla.



### Katılımcı gelmeden önce

İlk 12 kişilik ana grup için yöntem seç. Gözlemci eşliğinde ana sayfadan başlayan test ve onay sonrası başlayan uzaktan test farklı süreler ölçer. İlkinde oyuncu kendi sözcükleriyle açıklar, ikincisinde seçeneklerden işaretler. Örneklemleri ve sonuçları ayrı raporla. İletişim ve silme politikasını önceden belirle. İstekli olmayanları takip etme. Geri gönderilen dosya kimlik taşıyan bir mesajla gelmiş olabilir.

Uzaktan testte rapor gönderme otomatik çalışmaz. Bu davranış oyuna müdahale etmeden onay alma amacı taşır. Rapor vermeyenleri eksik olarak kaydet. İsteğe bağlı kişisel tahmin farkı 0,05 aralıklara yuvarlanır ve bazı tutarlı tercih örüntülerini gösterebilir. Kullanılabilirlik çalışmasında bu sayıyı paylaşmak gerekmez. Bu veriden bir model üstünlüğü iddiası çıkarma.
