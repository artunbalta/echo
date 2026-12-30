# Forenod · Bir insan kendi haftasını modelden iyi tahmin edebilir mi?

30 Aralık 2026 · weekly-pilot-1 · Model weekly-1

**Bu sorunun gerçek kişiler için yanıtı henüz bilinmiyor.** Aşağıdaki sonuçlar sabit tohumlarla üretilmiş yapay kararlara aittir. Bu analize gerçek kişilerin kayıtları katılmadı. En önemli bulgu, kişinin geçmişi seçilen yoldaki tahmini iyileştirirken **seçimi değiştirmenin etkisi hakkında yanıltıcı bir izlenim verebilmesi**. Bu nedenle ürün tahmin puanını, iki yol arasındaki tahmini farkı ve rastgele atanan mesajın etkisini ayrı tutuyor.

[Protokol ve ekleri](PROTOCOL.md) · [Veri analiz aracı](cohort.mts)

## Üründe ilk hafta

1. Kendi profiline girip **Bu hafta** sekmesini aç. Doğrudan yol `/dashboard#hafta`. Örnek profil çalışmaya dahil edilemez.
2. **Forenod’u kendi planlarında sına** altında **Ben ve Forenod**, **Önerileri sına** veya **İkisi de, farklı planlarda** seç. Son seçenekle her plan için tek bir çalışma seçilir. Katılım varsayılan olarak kapalı.
3. İki seçeneği oluştur. Bir saatle yedi gün arasında bir son tarih ve onu izleyen hafta içinde bir değerlendirme zamanı seç. Her iki yola ortak zaman kaybı ve iş artışı uygula. Kaydırıcılar asıl planı ve ilk tahmini değiştirmez.
4. Uygun, düşük riskli planı kaydetmeden önce ayrıca işaretle. Tahmin modunda 0–100 arasında kendi olasılığını yaz. Mesaj modunda ilk bloktan sonra en az 30 dakika iş ve 15 dakika aradan sonra en az 30 dakika boşluk kalmalı. İkinci blok ancak kullanıcı isterse takvime eklenir.
5. Sonuç zamanında gerçekleşen yolu ve zamanında bitirip bitirmediğini kaydet. Hedefi ertelediysen ilk hedef ayrıca sorulur. Kişisel ekranda ilk yanıt sonrası tahminler açılır. Beş ortak sonuçtan itibaren ortalama beklentin ile gerçekleşme oranın yan yana görünür.
6. **Katılımı ve veriyi yönet** altında kodlu dosyayı indir veya deneyden ayrıl. Bekleyen kişisel tahminler açılmadan dosyaya girmez. Sonuca kadar web arayüzünde gizleme, kullanıcının kendi kayıtlarına teknik erişimini engellemez.

**Tek haftada ne işe yarar?** Pazartesi elinde 23 saat var. İşin 15 saat süreceğini, seyahatin 14 çalışma saatini alacağını varsay. Yolculukta 6 saat açık kalır. Şehirde kalırsan 8 saat payın olur. İş %25 uzar ve ayrıca 1 saat kaybedersen iş 18 saat 45 dakikaya çıkar. Yolculukta 10 saat 45 dakika eksik, şehirde 3 saat 15 dakika pay kalır. Bu hesap takvimin ve varsayımların sonucudur. Kişisel yüzde için en az beş ayrı plan günü ve gösterilen yoldaki seyahat durumuna uyan en az üç geçmiş sonuç gerekir.

## 1. Geçmiş ne kadar işe yarıyor?

[Deney kodu](benchmark.mts) · [Makine tarafından üretilen sonuçlar](benchmark.json)

Her koşulda 120 yapay kişinin 24 haftalık kararı var. Her haftada model yalnız önceki tarihlerde açıklanmış sonuçları görüyor. Önce olasılık üretiliyor, sonra yalnız seçilen yolun sonucu açıklanıyor. Brier hatası gerçekleşen 0 veya 1 ile tahmin edilen olasılık arasındaki farkın karesidir. Örneğin %80 denilen bir iş bitince hata 0,04, bitmeyince 0,64 olur. Düşük ortalama daha iyidir.

| Veri üreten koşul | Kişisel model | Yalnız zaman | Geçmiş oranı ve zaman ortalaması | Yapay öz tahmin | Gerçek olasılığı bilen yöntem |
|---|---:|---:|---:|---:|---:|
| Kalıcı kişisel farklar | 0,19934 | 0,23750 | 0,21277 | 0,21376 | 0,17616 |
| Sonucu yalnız zaman belirliyor | 0,19840 | 0,18695 | 0,19950 | 0,20160 | 0,18695 |

İlk koşulda kişisel modelin hatası ilk sekiz haftada 0,21105, son sekiz haftada 0,19269. Basit ortalamaya göre tüm haftalarda 0,01342 avantaj var. Katılımcı düzeyinde yeniden örneklenen %95 aralık 0,00997 ile 0,01724 arasında. İkinci koşulda kişiselleştirme yalnız zaman kuralına karşı 0,01146 kaybediyor. Her iki koşuldaki yapay öz tahmin özellikle gürültülü ve biraz iyimser kuruldu. Bir insanın performansı için ölçüt sayılamaz.

### Davranış değiştiğinde hangi yöntem ayakta kalıyor?

[Bağımsız simülasyon kodu](validation.mts) · [Altı çalıştırmanın tam çıktısı](validation.json)

İlk deneyden sonra ayrı bir yöntem tanımlandı. Geçmişte arşivlenen tahminlerde daha iyi çalışan yöntemin ağırlığı artar. Kişiselleştirmeye veya takvim kuralına sabit üstünlük tanınmaz. 160 kişi × 32 hafta × 3 koşul × 2 yeni tohum = **30.720 karar**. Sonuçlar birincil modeli değiştirmedi.

| Tohum | Koşul | Kişisel | Zaman | Birleşik | Birleşik, son 8 hafta | Birleşiğin kişisele göre hata avantajı, %95 aralık |
|---|---|---:|---:|---:|---:|---:|
| 150921 | Kalıcı fark | 0,18807 | 0,23320 | 0,19320 | 0,17844 | −0,00620 … −0,00405 |
| 593583 | Kalıcı fark | 0,18394 | 0,22522 | 0,18845 | 0,17556 | −0,00568 … −0,00331 |
| 150921 | Yalnız zaman | 0,21707 | 0,20820 | 0,21107 | 0,21137 | 0,00521 … 0,00678 |
| 593583 | Yalnız zaman | 0,21376 | 0,20669 | 0,20837 | 0,21086 | 0,00452 … 0,00628 |
| 150921 | Yön değişimi | 0,22026 | 0,22642 | 0,21885 | 0,21227 | 0,00056 … 0,00235 |
| 593583 | Yön değişimi | 0,21565 | 0,22175 | 0,21435 | 0,21578 | 0,00032 … 0,00227 |

Kalıcı kişisel farklarda saf kişisel model, yalnız zamana bağlı koşulda sabit kural önde. 16. haftadan sonra kişisel etkinin işareti değişince birleşik model iki koşuda da en düşük ortalama hatayı verdi. Kazanç küçük. Yeni yöntemin puanı da gönüllü kullanıcılar sonuç girdikçe hesaplanacak.

## 2. Karar değişseydi ne olurdu?

Her iki yolu aynı takvim anında ve aynı 512 parametre örneğiyle değerlendiriyoruz. Aynı yol kendisiyle karşılaştırılınca fark tam sıfır. Yer değiştirince farkın işareti ters dönüyor. Model aralığı parametre belirsizliğinin yaklaşık bir özetidir. Görülmeyen koşullar, uygulanabilirlik ve kişinin farklı bir seçim yapması bu aralığın dışında kalabilir.

Kişisel farklılıkların bulunduğu ilk sentetik deneyde iki yolun gerçek olasılık farkına göre **ortalama mutlak hata 11,94 yüzde puanı**. Yalnız zaman koşulunda 5,70 puan. Bunlar deneyin ortalamalarıdır. Tek bir kullanıcıya güven eşiği olarak uygulanamaz.

### Seyahatin etkisi gerçekte sıfırken

[Negatif kontrol](confounding.mts) · [Sonuçlar](confounding.json)

240 kişi × 32 hafta. Aynı yoğunluk ve sonuç dizisinde yalnız seyahatin nasıl seçildiğini değiştirdik. Yoğun haftalarda işi bitirmek zor. Seyahati değiştirmek her iki dünyada da sonuç üzerinde sıfır etkiye sahip. Son sekiz haftadaki 1.920 tahmini her koşul için karşılaştırdık.

| Koşul | Gözlenen seyahat farkı | Modelin ortalama farkı | Gerçek etki | Kişisel Brier | Yalnız zaman |
|---|---:|---:|---:|---:|---:|
| Seyahat rastgele | −0,49 puan | −1,02 puan | 0 | 0,25981 | 0,25432 |
| Seyahat yoğun haftalarda seçiliyor | −47,60 puan | −19,02 puan | 0 | 0,22086 | 0,25432 |

İkinci koşulda kişisel model seçilen yolda başarıyı daha iyi tahmin etti. Aynı zamanda vakaların %12,03’ünde modelin %90 aralığı gerçek nedensel etki olan sıfırı dışarıda bıraktı. Bu oran, parametre aralığının kapsama testi olarak okunamaz. Aralık farklı bir büyüklük için hesaplanıyor. Üründe takvim kuralının farkı ve kişisel modelin farkı ayrı gösterilir. Bir sonraki araştırmada karar verilmeden önce yoğunluğun ölçülmesi sınanabilir.

## 3. Kişisel öneri daha fazla işin bitmesini sağlıyor mu?

Öneri deneyi aynı ek takvim bloğunu iki farklı mesajla sunuyor. Bir mesaj standart. Diğeri o planın kalan işini ve ek oturumla ne kadarının kalacağını gösteriyor. **Test edilen müdahale bu kişisel açıklama.** Takvim özelliğinin, seyahatin veya aboneliğin toplam etkisi bu deneyden çıkarılamaz.

Her koşul 320 yapay kişi × 16 uygun karar. Her kararda 1/2 olasılıkla kişisel mesaj atanıyor. Başarılı olacakların öneriyi kabul etme ihtimalini özellikle yüksek tuttuk. Böylece rastgele atama ile kabul davranışını ayırmanın işe yarayıp yaramadığı denetlenebiliyor.

| Gerçek etki | Kabul edenler eksi etmeyenler | Atamaya göre tahmin | Kişi düzeyinde %95 aralık |
|---|---:|---:|---:|
| 0 puan | +51,64 | −0,35 | −3,16 … +2,58 |
| +5 puan | +51,02 | +4,45 | +1,76 … +7,34 |
| −5 puan | +51,90 | −5,04 | −7,62 … −2,19 |

**Kayıp yanıt deneyi.** Gerçek etki sıfırken bir kolda başarısız kişilerin daha az yanıt verdiği bir koşul kuruldu. 5.120 atamanın 1.062’sinde yanıt kayıp. Yalnız yanıt verenlerde +22,76 puan fark var. Analiz bu durumda tek bir etki değeri vermiyor. Bilinmeyen yanıtlar iki uçta ele alınınca −5,74 ile +35,74 puan mümkün. Kişi düzeyinde yeniden örneklemeyle yaklaşık belirsizlik zarfı −8,36 … +38,52 puan.

### Kaç kişiyle ne öğrenilebilir?

Kişi başı tam 12 uygun atama, bütün sonuçların alınması, sabit +5 puan gerçek etki, kişiler arasında bağımsızlık ve simülatördeki davranış dağılımı altında her satır ve her etki için 1.000 koşu yapıldı. İki taraflı sınır 1,96. Bu hesap sabit büyüklükte grupların ortalamalarına dayalı yaklaşık bir planlamadır. Ana analizdeki yeniden örneklemeyi birebir kullanmaz.

| Kişi | Atama | Gerçek etki 0 iken yanlış alarm | +5 puan etkiyi saptama oranı |
|---:|---:|---:|---:|
| 60 | 720 | %5,4 | %26,9 |
| 150 | 1.800 | %5,7 | %53,3 |
| 260 | 3.120 | %5,6 | %79,1 |
| 350 | 4.200 | %5,7 | %89,8 |

İlk pilotta kaç planın uygun olduğu, sonuç verme, ayrılma ve silme oranları, aynı kişinin kararları arasındaki ilişki ve yük ölçülmeli. Bir kişi haftada bir uygun plan yapıyorsa 12 atama yaklaşık 12 hafta sürer. Yanıt eksikliği nokta tahminini engelleyebilir. Tablodaki 260 kişi gerçek çalışma için yeterlilik garantisi taşımaz.

## Gerçek pilotu yorumlama kuralları

- **Kişisel tahmin.** Aynı son tarihe bağlı iki tahminin hata farkını hesapla. Her kişiye eşit ağırlık ver. Ana tabloda `prediction.vsSelf.gain` pozitifse gözlenen örneklemde model daha yakın. Aralık sıfırı kapsıyorsa üstünlük belirsiz. Bilinmeyen sonuçlarda yön değişiyorsa bunu da bildir. Basit yöntemlere, soğuk başlangıca ve kalibrasyona ayrıca bak.
- **Senaryo.** Bir kişi için kaçırılan yolun gerçek sonucu yok. Bağımsız bir deneme olmadan iki tahminin farkına müdahale etkisi deme. Geriye dönük olarak bir seçeneği gerçek diye etiketleme.
- **Öneri.** Atanan herkes kendi kolunda kalır. `offers.adjustedITT` önceden belirlenmiş etki tahminidir. Eksik yanıtta `null` döner. `missingScoreRange` ve `cluster95Envelope` alanlarını izle. Mesajı gören, bloğu ekleyen, plan değiştiren, pişman olan ve başka işi aksayan kişileri ayrıca incele.
- **Örneklemin sınırı.** Dosyayı paylaşan kişiler seçilmiş bir gruptur. Silinen planlar, silinen deneyler ve paylaşılmayan hesaplar dosyada bulunmaz. Kayıp yanıt sınırları görünmeyen bu atamaları kapsamaz. Aynı kişinin yeniden katılması farklı bir kod üretir. İki kodun aynı kişiye ait olduğunu araç kendiliğinden tespit edemez. İki cihazın aynı anda çevrimdışı karar kaydetmesi ayrıca incelenmelidir.
- **Pilot öncesi.** Katılım ve veri paylaşımı için ayrı süreç kur. İlgili araştırma ve gizlilik incelemesini yap. Veri toplama sonunu, ilk hedefi, sürümü, etki ölçütünü ve durdurma kuralını baştan kayda geçir. Paylaşım seçiminden kaynaklanan yanlılığı azaltmayı tasarla. Bu klasördeki protokol bir iç çalışma kaydıdır. Dış ön kayıt yapılmadı.
- **Ücretli ürün.** İyi tahmin, haftalık geri dönüş, gerçek ödeme ve üçüncü ay yenileme birbirinden farklı sonuçlardır. Pilot koşulları bu üç iş metriğini kanıtlamaz. Abonelik deneyi ayrı yürütülmeli.

## Tekrarlama

Depo kökünden, projenin mevcut Node ve tsx bağımlılıklarıyla çalıştır.

```sh
cd apps/web
TZ=Europe/London node --import tsx --test tests/weeklyResearch.test.mts tests/decision.test.mts
TZ=America/New_York node --import tsx --test tests/weeklyResearch.test.mts tests/decision.test.mts
node --import tsx ../../research/weekly/benchmark.mts
node --import tsx ../../research/weekly/validation.mts
node --import tsx ../../research/weekly/confounding.mts
../../node_modules/.bin/playwright test --config playwright.week.config.ts
# Yerel sunucu açamayan ortamlarda yalnız taşıma katmanını değiştirir
FORENOD_TEST_TRANSPORT=pipes node --import tsx --test tests/sealed.test.mts tests/zihin.test.mts
```

Kodlu dışa aktarımlar rastgele katılımcı kodu ve göreli gün içerir. Anonimlik garantisi yoktur. Yalnız ayrıca paylaşım izni alınan son dosyaları depo dışındaki boş ve korunan bir dizinde işle. Kişi başına tek kod ve tek dosya kullan. Tüm kararlar için ilk son tarihten 14 gün sonrasını bekle. Erken indirilen dosyalarda henüz açıklanmamış kişisel tahminler yer almaz. Ham dosyaları Git’e ekleme.

```sh
# apps/web içinden, yalnız ayrıca izin alınmış dosyaların dizinini kullan
node --import tsx ../../research/weekly/cohort.mts "${PILOT_DIR:?}"/*.json
```

Analiz herhangi bir ağa yazmaz. Katılımcı, hedef adı, günlük ve takvim başlığı çıktıya taşınmaz. Sürüm uyuşmazlığı, yabancı alan, farklı dosyalarda aynı katılımcı kodu, yinelenen atama, geçersiz olasılık ve tutarsız etiketler reddedilir. Araç dosyanın kim tarafından oluşturulduğunu doğrulayamaz. Az kişili sonuçları yayımlama.

### Doğrulama kaydı

- [Kişisel model ve deney testleri](../../apps/web/tests/weeklyResearch.test.mts) ile [karar akışı testleri](../../apps/web/tests/decision.test.mts) Londra ve New York saatinde 41/41 geçti. Saat dilimleri mükerrer sayılmadı. İki ayrı geçici hesapla defter API’sinde kayıt, okuma, ek blok, sonuç ve silme sınandı. Hesaplar bellekteydi.
- Komut satırı analiz aracı, ürünün dışa aktarım işlevinden geçirilen 80 yapay profilin 40 tahmin ve 40 mesaj atamasını okudu. Dengeli sıfır etki örneğinde tahmin 0, yaklaşık aralık −0,30 … +0,30.
- Web ve araştırma TypeScript denetimleri geçti. İzole kopyada Next.js üretim derlemesi tamamlandı. Ağ erişimi yerine yerel önbellekteki yazı tipleri kullanıldı. Mevcut `contextNet.ts` içe aktarımlarında ve tarayıcı verisi güncelliğinde uyarılar vardı.
- 1.749 web testi geçti. Atlanan test yok. Önceden çalışmayan yedi test dahil, iki test dosyasında HTTP iletişimi bellek ve alt süreç bağlantılarına taşındı. TCP ve Unix soketlerini denemek için `FORENOD_TEST_TRANSPORT` değişkenini tanımlamadan çalıştır.
- Safari’de üretim bileşenleriyle beş senaryo geçti. İki genişlikte karar akışı ile tahmin, mesaj ve iki deneyli katılım denendi. `node research/weekly/standalone.mjs` komutuyla oluşturulan yerel `release/Forenod-UI-Check.html` bu testleri tekrarlar. Ağ katmanı yoktur.
- [Dört Playwright akışı](../../apps/web/tests/e2e/week.spec.ts) için ayrı bir geçici hesap ve geliştirme sunucusu kullanılır. Bu ortamda `listen EPERM 127.0.0.1` ile sunucu açılmadığı için bu testlerin sonucu yok. Canlı yayın doğrulaması ayrıca yapılmalıdır.

## Yöntem kaynakları

- [Gneiting ve Raftery, 2007](https://sites.stat.washington.edu/raftery/Research/PDF/Gneiting2007jasa.pdf) olasılık tahminlerini uygun puanlama kurallarıyla değerlendirmeyi açıklar.
- [Glasserman ve Yao](https://business.columbia.edu/sites/default/files-efs/pubfiles/4261/glasserman_yao_guidelines.pdf) iki simülasyonda ortak rastgele sayılar kullanmanın hangi koşullarda yararlı olduğunu inceler.
- [Qian ve çalışma arkadaşları](https://pmc.ncbi.nlm.nih.gov/articles/PMC9276848/) tekrarlanan karar anlarında mikro-randomize denemelerin tasarımını açıklar. [HeartSteps çalışması](https://pmc.ncbi.nlm.nih.gov/articles/PMC6401341/) önerilerin kısa dönem etkisini bu yolla sınayan bir uygulamadır.

Bu çalışmalar yöntem seçimlerini destekliyor. Forenod’un başarısına ilişkin kanıt sunmuyorlar.
