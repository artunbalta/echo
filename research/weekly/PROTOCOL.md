# Haftalık plan deneyi · weekly-pilot-1

Bu metin ilk sentetik çalıştırmadan önce yazıldı. Dış bir ön kayıt veya insan deneyi izni yerine geçmez. Ürün için gerçek etki sonucu yok. Amaç, son tarihi bulunan işlerde kişisel tahminleri sınamak ve ek bir planlama mesajının etkisini ayrı bir deneyle ölçmek. İki mod da isteğe bağlıdır. Hesap sahibi, her planın dahil edilmesini ayrıca onaylar. Ücret veya özellik erişimi katılıma bağlı değildir.

## Ölçülecek olay

Soru “Bu işi ilk son tarihe kadar bitirdin mi?” Sonuç kişinin ilk açık beyanıdır. Kayıt saati sonuçtan önce olmalıdır. Hedef veya tarih sonradan değiştirilirse ilk hedef için ayrıca yanıt alınır. Düzeltmeler normal geçmişi günceller. Araştırma ilk açık yanıtla kalır. Tarih uzatımı başarı sayılmaz. İlk son tarihten itibaren 14 günlük pencere dolmadan **o planın olumlu veya olumsuz hiçbir yanıtı ana analize girmez**. Sonradan gelen yanıtlar bilinmeyen kalır. Takvimde görünen bir blok veya düğmeye basılması işin bittiği anlamına gelmez. Veri kaynağı öz bildirimdir.

Sadece son tarihi 1 saat ile 7 gün arasında olan, ilk son tarihten sonraki hafta içinde değerlendirilecek, değiştirilebilir, düşük riskli çalışma hedefleri uygundur. Sağlık, finans, güvenlik kararları veya başkaları adına kararlar çalışmanın dışındadır. Kapsam kişinin beyanına dayanır. Demo profili katılamaz. Adı aynı olan yakın tarihli planlar ve aynı kaynaktan aynı son güne alınan planlar yinelenmez. Düzenlemede yeni tahmin veya atama yapılmaz.

## 1. Kişisel tahmin

Birincil karşılaştırma aynı hedef için, aynı takvim bilgisiyle, kişinin kendi yüzde tahmini ile model tahmini arasındadır. Saat hesabı ve geçmiş performans bilgisi kullanıcıya açıktır. Yüzde varsayılanı yoktur. Kişi yüzdeyi girmeden kişisel olasılık gösterilmez. Model kullanıcı tahminini özellik olarak kullanmaz. Her iki sayı kayıt sırasında saklanır. İlk rapordan sonra görünür. Bu tasarım, Forenod'un planlama ekranını görmüş bir kişinin tahminini ölçer. Hiç yardım almamış kişiye üstünlük iddiasına izin vermez.

Bir katılımcının sonuçlanmış kayıtları üzerinde ortalama Brier hatası farkını al. İşaret insan hatası eksi Forenod hatasıdır. Kişileri eşit ağırlıkla ortala. Aynı planlarda karşılaştırılacak ek yöntemler sabit zaman kuralı, kişinin yumuşatılmış geçmiş oranı ve bu ikisinin ortalamasıdır. Beş ayrı geçmiş plan günü olan tahminleri ayrıca göster. Kalibrasyon tablosu plan bazlı beş sabit bölmeden oluşur. Bilinmeyen sonuçlar için iki olası sonuçtaki hata farklarının küçük ve büyük değerlerini kullanarak sınırları hesapla. Birden fazla kişiden gelen sonuçlar için katılımcıları küme olarak 2.000 kez yeniden örnekle. 30 katılımcıdan önce aralık yayımlama. Bu bir raporlama kuralıdır. Otuz kişi yeterli güç güvencesi vermez.

**Model weekly-1.** Tek kişi için düzenlileştirilmiş Bayesçi lojistik model. Başlangıç log-odds değeri 0,25 + 1,35 × log₂((boş dakika + 30) / (gereken dakika + 30)). Logaritma ±2 ile sınırlıdır. Kişiye ait ek terimler sabit, seyahat, log iş büyüklüğü, log zaman ufku ve kesintisiz blok eksikliğidir. Sıfır ortalamalı bağımsız normal öncüllerin standart sapmaları sırasıyla 1,15, 1, 0,8, 0,7 ve 0,8. Bu değerler tasarım varsayımlarıdır. Bir UTC gününde toplam ağırlık en çok bir. Geçmişin yarı ömrü 90 gündür. Sadece tahmin anından önce girilmiş açık sonuçlar alınır. İlk saat planı korunur. Önceki sürümde kaydedilmemiş kesintisiz süre nötrdür. Model her karşılaştırmada yeniden kurulur. Laplace yaklaşımı ve 256 karşıt çiftle olasılık ortalaması, %5 ve %95 noktaları hesaplanır. Bunlar yaklaşık parametre belirsizliğidir. Ampirik kapsama garantisi yoktur.

## 2. Aynı haftanın iki yolu

Takvim aynı ve başlangıç anı ortaktır. Yalnız seçeneğin süresi ve bağlamı değişir. Her iki yolda aynı parametre örnekleri kullanılır. Olasılık farkı aynı örnekte A eksi B olarak alınır. Kullanıcının ortak iş artışı ve zaman kaybı sürgüleri için kapasite hesabı ayrı yapılır. O hesabın tahminle karıştırılmaması gerekir. Sonucu olmayan yola etiket yazma. İki seçenek arasındaki tahmini fark, seyahatin nedensel etkisi olarak yorumlanamaz. Kişinin geçmişinden en az beş gün ve ilgili seyahat durumunda üç sonuç dolmadan normal plan ekranında o yola kişisel yüzde gösterme. Tahmin deneyinde soğuk başlangıç puanları ayrı işaretlidir.

## 3. Öneri deneyi

Birincil etki ölçütü uygun ve atanan plan başına, kişiselleştirilmiş mesajın standart mesaja göre ilk son tarihe yetişme olasılığındaki farktır. Her iki koşulda aynı ilk blok, aynı ek 30–90 dakika, aynı eylem düğmesi ve aynı sonuç sorusu bulunur. Ek süre ilk bloğun bitiminden en az 15 dakika sonra başlar. Kontrolde genel bir gözden geçirme çağrısı yer alır. Diğer mesaj ilk bloktan sonra kalan kişisel iş yükünü ve ikinci bloktan sonra kalacak süreyi açıklar. Deney yalnızca **bu ek açıklamayı** sınar.

Atama kayıt sırasında bağımsız 1/2 olasılıkla yapılır. Aynı gün veya 24 saat içinde ikinci atama yapılmaz. Önceki hedefin son tarihi geçmeden yeni atama yapılmaz. Ekrana geldiğinde görünürlük, ikinci bloğu ekleme ve sonuç ayrı tutulur. Görmeyen ve kabul etmeyen kişiler atandıkları kolda kalır. Birincil tahmin, sonuç Y ve kişisel mesaja atama A için 2(2A−1)(Y−0,5) değerlerinin ortalamasıdır. Eşit olasılıklı atamada geçmişe koşullu beklenti iki olası sonuç arasındaki farktır. Birim uygun karar anıdır. Kişi sayısı ile karar sayısını ayrı bildir.

Bir sonuç bile eksikse tam veri etki tahmini basılmaz. Her eksik skor için −1 ile +1 uçlarını kullan. Katılımcı kümelerini yeniden örnekleyerek alt ve üst uçların ayrı yüzdeliklerinden duyarlılık zarfı oluştur. Bu zarf yaklaşık bir belirsizlik özetidir. Yanıt verenler içindeki ham fark yalnızca tanı içindir. İkincil sonuçlar ikinci bloğun eklenmesi, plan değişikliği, pişmanlık ve başka işin aksamasıdır. İlk 7 gün ve daha sonrası keşif amaçlıdır. Kayıt paylaşan gönüllülerin dışına genelleme, tamamlanmadan ardışık üstünlük iddiası veya bireysel tedavi önerisi yapma.

## Sentetik denetim

Rastgelelik tohumları sabittir. Model ayarı için bu koşular kullanılmayacak.

- 120 yapay kişi, kişi başına 24 sıralı karar. İlk 8 ve son 8 ayrı ölçülür. Bir rejimde kişi etkisi ve seyahat hassasiyeti vardır. Diğerinde zaman kuralı tek başına doğrudur. Her iki rejimde kusurlu ve gerçek olasılığı bilen karşılaştırıcılar bulunur. Gerçek kişilerin olasılık verme becerisi hakkında çıkarım yapılmaz.
- Alternatifleri ters çevirdiğinde işaret değişmelidir. Özdeş yollarda fark her örnekte sıfır olmalıdır. Gözlenmemiş gelecekteki yanıtı değiştirmenin bugünkü skora etkisi sıfırdır.
- Müdahale simülasyonunda 0, +5 ve −5 yüzde puan bilinen etkileri karşılaştır. Yalnız başarılı işlere bağlı kabul ve eksik yanıt durumlarını bilerek üret. Eksik veride işaret değişebilir. Örneklem planı gerçek pilot sonrasında tekrar hesaplanmalıdır.
- Ham günlük, plan adı, takvim başlığı, ses, isim, mutlak tarih ve hesap kimliği analiz dosyasına alınmaz. Katılımcı kendi isteğiyle kodlu JSON indirir. Otomatik araştırma aktarımı yoktur. Aynı kişinin birden çok dışa aktarımını veya sürüm uyuşmazlığını birleştirme. Kimliksizleştirme garantisi yoktur. Dosyayı katılım onayından ayrı bir veri paylaşımı süreci olmadan toplama.


## İkinci yöntem için ek protokol

İlk sentetik veri üzerinde kişiselleştirme zaman kuralının tek başına doğru olduğu durumda daha kötü çıktı. Bu bulgu görüldükten sonra aşağıdaki **ikincil** yöntem seçildi. İlk deneye ait model, ana kıyaslama ve sonuçlar değişmeyecek.

Karar anında iki öngörüyü de sakla. Bir sonraki tahminde kişisel model ve sabit zaman kuralına eşit başlangıç ağırlığı ver. Daha önce sonuçlanmış planlarda ikili log-olabilirlik farklarını topla. Günde toplam bir gözlem ağırlığına sınırla, aynı 90 gün yarı ömrünü kullan. Kişisel ağırlık toplam farkın lojistiğidir. Birleşik olasılık kişisel ve zaman tahminlerinin bu ağırlıktaki ortalamasıdır. İki seçeneğe aynı ağırlık uygulanır. Eski tahmini yeniden üretme, bilgi yoksa ağırlık güncelleme. Bunu kullanıcıya asıl modelden ayrı göster.

Yeni sentetik sınama tohumları 150921 ve 593583. Her tohumda 160 kişi, kişi başına 32 hafta. Düzenler kalıcı kişisel fark, yalnız zaman ve ortada kişisel etkinin yön değiştirmesi. Aynı kişi, hafta ve rastgele sayıları yöntemler arasında koru. Tüm haftaları, son 8 haftayı, ortalama karesel hata farkını ve kişi düzeyinde aralığı raporla. Sonuç ne olursa olsun tek modelin yerine otomatik geçiş yapma.


## Karıştırıcı değişken denetimi

İlk iki sentetik karşılaştırmadan sonra eklenen bir hata arama deneyi. Modeli değiştirmeden seyahatin gerçek etkisini sıfır tut. Her hafta gözlenmeyen yoğunluk olasılığı 1/2. Yoğun haftada son tarihe yetişme olasılığı 0,20, diğerinde 0,80. Takvimde boş süre ve iş yükü sabit. Bir dünyada seyahat bağımsız bir yazı tura. Diğerinde yoğun haftaların %90'ında, diğerlerinin %10'unda seyahat seçiliyor. İki dünya için aynı sayı dizisini kullan. Gözlenen ilişkiler teorik olarak 0 ve −0,48 iken aynı haftada yalnızca seyahati değiştirmek hiçbir etki yaratmıyor. 240 kişi × 32 hafta, tohum 670233. İlk 24 hafta öğrenme başlangıcı, son 8 haftada öğrenme devam ederken tahminleri puanla. Gerçek farkı, tahmin edilen farkı, aralığın sıfırı dışlama oranını ve seçilen yoldaki hatayı ayrı raporla. Model aralığını nedensel güven aralığı olarak kullanma.


Hesap düzeltmesi. İlk kontrolün teorik farkı −0,36 yazılmıştı. Olasılık tanımları aynı bırakıldı. Doğru değer (0,9 × 0,2 + 0,1 × 0,8) − (0,1 × 0,2 + 0,9 × 0,8) = 0,26 − 0,74 = −0,48. Otomatik denetim bunu yakaladı.

## Aynı katılımcıda üç ölçüm · saha eki

Gerçek bir yanıt alınmadan önce 30 Aralık 2026 tarihinde eklendi. Yalnız tahmin ve yalnız mesaj seçenekleri korunur. Yeni "İkisi de, farklı planlarda" seçeneği tek katılımcı koduyla ayrı kararlar üzerinde iki deneye katılmaya izin verir. Her yeni hedef için deney türü ve dahil etme kararı atamadan önce seçilir. Son tarihi henüz geçmemiş başka türden bir çalışma varken yeni tür başlatılmaz. Bir tahminin sonucu aynı hedefte rastgele verilen bir mesajdan etkilenmemelidir. Mesajın türünü kullanıcı seçemez. Katılımcı her iki türe birden katıldıysa dosyayı ve örnekleme birimini ikiye bölme. Tipi kişi seçtiği için türlerin kendi aralarındaki sonuç farkından nedensellik çıkarma.

Üçüncü ölçüm keşif amaçlıdır. İlk 28 günde kaydedilen tahminler ile sonraki 28 gündekileri **aynı kişide** karşılaştır. Önceki kurallara göre süresi dolan kayıtları kullan. Dönem başına en az üç ortak sonuç, kişi başına her iki dönemde veri ve ikinci dönemde ortalama daha fazla geçmiş plan günü ara. Kişisel modelin sabit takvim kuralı ve öz tahmin karşısındaki Brier avantajının değişimini ayrı ver. Pozitif daha iyidir. İkili katılımda aynı tahmin planlarında "Karar almana yardımcı oldu mu?" yanıtlarının olumlu oranındaki değişimi ayrı ver. İki dönemin her birinde en az üç açık fayda yanıtı ara. Yanıt vermeyenleri olumsuz sayma. Sayıları ve kaç kişinin karşılaştırmaya alınamadığını göster. Yeni bir fayda yanıtı önceki tahminle beraber saptanan kullanıcı beyanıdır. Dönemler eşit kişi ağırlıklı, belirsizlik kişi kümeleri üzerinden hesaplanır. Zaman, değişen zorluk ve çalışmaya devam edenlerin seçilmiş olması nedeniyle bu değişimi geçmiş biriktirmenin nedensel etkisi olarak tanımlama.

İlk katılımcı kurucunun kendi kullanımıdır. Bu kaydı ürün geliştirme ve kişisel izleme için ayrı tut. Bağımsız katılımcıların etkinlik analiziyle birleştirme. Paylaşımı onaylamamış hiçbir hesaptan veri çekme. Kullanıcı kendi masasında görür ve isterse kodlu çıktı alır.
