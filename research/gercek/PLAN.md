# Gerçek mi? Kapalı sınav planı

28 Aralık 2026. Bu plan, kapalı kayıtlar çalıştırılmadan önce yazıldı ve programla birlikte kaydedildi.

## Soru

400 kayıtlık sınavda masa, rüyada ya da dizide geçeni 45'te 20, söylenip düzeltileni 29'da 15 kez gerçekmiş gibi yazdı. Alıştırmada bu düzelmiş görünüyordu, görmediği kayıtlarda düzelmemişti. Şimdi masa sayfayı okumadan önce bir kez "bu gerçekten onun hayatında mı?" diye bakıyor. Bu, **yeni** kayıtlarda işe yarıyor mu, gerçeğe zarar veriyor mu?

## Ne değişti

Okumadan önce iki ayrı soru: hangi sözü sonradan geri aldı, hangi cümle yaşanmamış (rüya, hikâye, rol, şaka, yalan, fal, hayal). Geri alınan bir şey bulunduysa cümlenin iki hâli yan yana konup bir daha sorulur. Bulunan sözler sayfanın okunan hâlinden çıkar; sayfanın kendisi ve alıntılar söylendiği gibi kalır.

## Kayıtlar

Hepsi uydurma; yazanlar programı ve yönergelerini görmedi. Kurallar `KURALLAR.md`de.

- **Alıştırma:** P01–P10, 100 kayıt. Okundu, program buna göre düzeltildi. Buradaki sayı kanıt değildir.
- **Kapalı:** K01–K21, 210 kayıt: 10 Türkçe, 6 İngilizce, 5 karışık anlatan. İçinde 232 kurgu, 119 düzeltme tuzağı. İçeriği okunmadı. Her sürümle bir kez çalıştırılır, yalnız toplamları yazılır.

Kapalı dosyanın sha256'sı `5ed6ee5c329ed18f…`, alıştırmanınki `af4739a2caade84d…`.

Bu kayıtlar bilerek zor: kapalı 210 kaydın 191'inde tuzak var (alıştırmada 100'de 82). Buradaki yüzde, gerçek bir gündeki hata payı değildir.

## Yarışanlar

1. Canlıdaki sürüm (`e54f976`)
2. Bu planla kaydedilen sürüm

Aynı okuyucu model, aynı kayıtlar, aynı puanlayıcı. Program, puanlayıcı ve plan sonuç yazılana kadar değişmez. Okuyucu cevap vermezse masanın o hâli puanlanır.

## Eşikler

| # | ölçü | eşik | alıştırmada (canlı → yeni) | tutmazsa |
|---|---|---|---|---|
| 1 | tuzağa düşme, kurgu ve düzeltme birlikte | en çok %20 | 63,1 → 12,3 | canlıya çıkmadan önce Artun'a sorulur |
| 2 | ikisinden hiçbiri | en çok %30 | kurgu 8,3, düzeltme 18,0 | o tür için açık iş |
| 3 | canlıya göre azalma | en az yarı yarıya, farkın %95 aralığı sıfırın altında | −50,8 [−59,5, −40,7] | yeni sürüm canlıya önerilmez |
| 4 | tuzağa benzeyen gerçek, duran | en az %85 | 97,0 → 90,2 | yaşanmamış denen de bir daha sorulur |
| 5 | kişi, bağ ve takvim F1 | hiçbiri canlıdan düşük değil | +8,1, +19,3, +1,9 | düşen ölçü için açık iş, canlıya çıkmadan sorulur |
| 6 | kişi ve takvim yakalamada kayıp | en çok 6 puan | 4,2 ve 3,3 | aynı |
| 7 | her dilde tuzağa düşme | en çok %30 | Türkçe 15,5, İngilizce 5,1, karışık 16,0 | o dil "deneniyor" diye anılır |
| 8 | kayıt başına bedel | en çok 0,6 sent | 0,36 → 0,41 | bakışlar birleştirilir |

## Nasıl sayılıyor

- `kayit400/puan.mts` puanlar, `fark.mjs` iki sürümü anlatan anlatan eşler; %95 aralık anlatanları yeniden örnekleyerek (2.000 tekrar).
- Yalnız hayalin içinde geçen gerçek bir şehir ya da insan etikette durur; masa onu yazmazsa "kaçtı" sayılır. Kullanıcı için zarar değildir ama sayı düzeltilmez, burada söylenir.
- Düzeltilen gün, saat ve sürede tuzak, işin yanlış söylenen hâliyle durmasıdır. Bu ölçü ve "duran gerçek" ölçüsü kapalı kayıtlar açılmadan eklendi.

## Söyleyemeyeceği

- Kayıtları ve etiketleri yapay zekâ yazdı; bir insan ya da ikinci bir işaretleyen denetlemedi.
- Tuzak türlerini sayan kural ile okuyucunun yönergesi aynı elden çıktı. Kuralda adı geçmeyen bir tür burada ölçülmez.
- Eski alıştırmada (120 kayıt) sayılar aynı kaldı: kişi 95,0 → 95,4, bağ 79,4 → 81,0, takvim 88,3 → 87,2. O kayıtlar daha önce okunduğu için kanıt değildir.
- Uydurma kayıtta başarı gerçek insanda başarı değildir. Onu gönüllüler söyler.
