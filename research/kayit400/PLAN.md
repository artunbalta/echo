# 400 kısa kayıt: masa söylenenden ne anlıyor? Kapalı sınav planı

27 Aralık 2026. Bu plan, kapalı yarı çalıştırılmadan önce yazıldı ve kaydedildi. Rehberin 8. bölümündeki "elle etiketli metin ve ses" maddesi.

## Soru

Birisi gününü birkaç cümleyle anlatınca masa doğru kişiyi, bağı, günü, saati, süreyi yazıyor mu? Söylenmeyeni yazıyor mu? Ses araya girince ne kaybediliyor?

## Kayıtlar

40 uydurma anlatan, her biri on kayıt: 200 Türkçe, 100 İngilizce, 100 karışık. Kurallar `KURALLAR.md`de; yazanlar ölçülen programı görmedi.

- **Alıştırma:** A01–A12, 120 kayıt (60 Türkçe, 30 İngilizce, 30 karışık). Bakıldı, program buna göre düzeltildi. Buradaki sayı kanıt değildir.
- **Kapalı yarı:** S01–S28, 280 kayıt (140, 70, 70). İçeriği okunmadı. Bir kez çalıştırılır, yalnız toplamları yazılır.
- **İkinci işaretleyen:** kapalı yarıdan sekiz anlatanı (80 kayıt) ilk etiketleri görmeden yeniden işaretledi. İki işaretleyenin uyuşması, bu sınavda beklenebilecek üst sınırdır; masa aynı sekiz anlatanda ayrıca puanlanır.

Kapalı dosyanın sha256'sı `4bcfb9640518ff15…`, alıştırmanınki `6c373c5f57b1e78a…`.

Program ve puanlayıcı bu planla aynı anda kaydedildi; sonuç yazılana kadar ikisi de değişmez.

## Yarışanlar

1. Masa (`olc.mts okuyucu`, canlıdaki okuyucu)
2. Yalnız kurallar, modelsiz (`olc.mts kural`)
3. Hiçbir şey yazmayan
4. İkinci işaretleyen

Masa kayıtları sırayla dinler ve bilinenlerle başlar, yani bir kullanıcıda nasılsa öyle. Bir kayıtta okuyucu cevap vermezse masanın o hâli puanlanır, yeniden denenmez.

## Eşikler

Sınavdan önce bağlandı. Alıştırmada tutmayan eşik de yerinde bırakıldı.

| # | ölçü | eşik | alıştırmada | tutmazsa |
|---|---|---|---|---|
| 1 | kişi F1 | en az 90 | 95,0 | yeni kişi, onaylanana kadar "yeni" diye işaretli kalır |
| 2 | yanlış kişiye yazılan | 100 kişide en çok 1 | 0,0 | benzer adda masa sorar, kendisi seçmez |
| 3 | yer, iş, okul, topluluk F1 | en az 85 | 92,4 | açık iş olarak yazılır |
| 4 | bağ ve türü F1 | en az 80 | 79,4 | bağlar kesin bilgi gibi önerilere girmez; açık iş |
| 5 | bulunan bağın zamanı ve kipi | ikisi de en az 90 | 94,4 ve 87,0 | "istiyor, duydum" bağları ayrı gösterilene kadar bugünün bağı sayılmaz |
| 6 | takvim: yakalama ve kesinlik | ikisi de en az 80 | 98,8 ve 79,8 | takvime yazılan, silinmesi kolay taslak kalır |
| 7 | takvim: gün doğru, yanlış gün, yanlış saat | en az 90, en çok 5, en çok 5 | 97,6, 2,4, 0,0 | günü masa yazmaz, sorar |
| 8 | süre F1 | en az 85 | 98,3 | süre plana kendiliğinden girmez |
| 9 | sonradan ne oldu F1 | en az 80 | 92,1 | plan kendiliğinden kapanmaz |
| 10 | tuzağa düşme | en çok %10; hiçbir neden %20'yi geçmez | 5,6; en kötüsü %14 | o neden için açık iş |
| 11 | boş kayıtta uydurma | en çok %10 | 8,3 | açık iş |
| 12 | İngilizce ve karışık, Türkçeden geri kalma (kişi, bağ, takvim F1) | en çok 10 puan | en çok 3,8 | o dil "deneniyor" diye anılır |
| 13 | her F1'de kuraldan iyi | kişi başı aralıklar ayrık | ayrık | model yerine kural kullanılır |

Ses (bilgisayar sesiyle okunur, `dinle.py` ile dinlenir: canlıdaki dinleyicinin aynısı, masanın tanıdığı adlar önceden verilir):

| # | ölçü | eşik | alıştırmada | tutmazsa |
|---|---|---|---|---|
| 14 | temiz seste yanlış duyulan kişi adı | en çok %10 | 10,5 | sesten gelen yeni ad, ilk seferde "doğru mu duydum" diye durur |
| 15 | temiz seste yanlış saat ve tutar | ikisi de en çok %5 | 5,4 ve 0,0 | aynı |
| 16 | sesten başlayınca kişi ve takvim F1 kaybı | en çok 5 puan | 12,2 ve 0,0 | aynı |

Gürültülü oda yalnız anlatılır, eşiği yok. Alıştırmada kişi F1 66,4'e iniyordu.

## Nasıl sayılıyor

- Bütün kayıtlar üzerinden ve ayrıca kişi başına; %95 aralık anlatanları yeniden örnekleyerek (2.000 tekrar). Kayıtlar aynı ağızdan çıktığı için bağımsız birim anlatandır.
- Payda sıfırsa "hesaplanamadı" yazılır.
- Fazla sayılmayanlar (kapalı yarı görülmeden, alıştırmada karar verildi): bilinenlerde zaten yazan bağ; bir bağın ucu olarak tahmin edilen ve metinde geçmeyen yer; adı söylenmeden anılan ama doğru bulunan tanıdık ("ablam"). Üçünün de sayısı ayrıca yazılır.
- İstenen, başvurulan bağın zamanı puanlanmaz.
- Etiketi eksik görünen kayıt atılmaz, etiketi sonradan değiştirilmez.
- Masa söylenen parayı ayrı bir yere yazmıyor. O yüzden tutar yalnız seste ölçülür; bu, sonuçlarda eksik olarak söylenir.

## Söyleyemeyeceği

- Kayıtları da etiketleri de yapay zekâ yazdı, bir insan tek tek denetlemedi. İki işaretleyenin uyuşması, ikisinin birlikte yanılmadığını göstermez.
- Uydurma kayıtta başarı, gerçek insanda başarı değildir. Bunu gönüllü denemesi söyler.
- Sesler bilgisayar sesi. Karışık cümlede yabancı kelimeyi yanlış okuyor; oradaki hata yalnız dinleyicinin değil.
- Sayıların hiçbiri uygulamada yüzde olarak gösterilmez.
