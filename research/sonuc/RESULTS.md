# O iş sonra ne oldu? Ne çıktı

28 Aralık 2026. Kapalı 200 kayıt (20 uydurma anlatan, 246 sonuç), plan ve program kaydedildikten sonra iki sürümle birer kez çalıştırıldı. İçeriğine bakılmadı; burada yalnız toplamlar var.

**Kısaca:** İki cevap çıktı.

1. **Canlıdaki sürüm bu işte gerilemiş görünmüyor.** 246 sonucun 228'ini yakaladı (%92,7, aralık 89,1 … 96,2). Önceki sınavda 61'de 51'di (%83,6). İkisi başka kayıtlar olduğu için kesin denemez, ama en olası açıklama o sınavdaki sayının azlığı.
2. **Yeni sürüm daha iyi değil.** Alıştırmadaki kazanç görülmemiş kayıtlarda yok oldu. Dokuz eşiğin üçü tutmadı; biri asıl ölçü, biri de "canlıya önerilmez" diyen eşik. Yeni sürüm geri alındı; içinden yalnız gün ve saat kurallarının düzeltmesi kaldı (aşağıda).

## Eşikler

| # | ölçü | eşik | alıştırma (iki koşu) | **kapalı** | |
|---|---|---|---|---|---|
| 1 | sayfadan sonra takvimde doğru duran | ≥ 88 ve canlıdan yüksek, aralık > 0 | 95,6 ve 97,8 | **90,2** (canlıda 91,9), fark −1,6 [−5,1, 2,0] | **tutmadı** |
| 2 | sonucu yakalama | ≥ 90 | 97,8 ve 97,8 | **93,1** (canlıda 92,7) | tuttu |
| 3 | yazılan sonucun doğruluğu | ≥ 92 | 96,7 ve 97,8 | **95,0** (canlıda 97,0) | tuttu |
| 4 | yeni gün ve saat doğru | ≥ 90 | 91,7 ve 100 | **85,5** (55'te 47; canlıda 58'de 51) | **tutmadı** |
| 5 | olmayan sonucu yazma | ≤ 5 | 0 ve 0 | **3,8** (80'de 3; canlıda 1) | tuttu |
| 6 | tuzağa düşme, canlıya göre | en çok +2 puan | −1,8 ve −5,3 | **+4,4** (135'te 10 → 16) | **tutmadı** |
| 7 | kişi, bağ, takvim: aralığı bütünüyle sıfırın altında düşüş yok | – | – | kişi F1 −1,8 [−4,0, 0,2], bağ +4,1, takvim −1,7 [−4,1, 1,0] | tuttu |
| 8 | her dilde sonucu yakalama | ≥ 85 | en düşük 95,5 | Türkçe **95,3**, İngilizce **87,1**, karışık **95,8** | tuttu |
| 9 | kayıt başına bedel, sent | ≤ 0,6 | 0,50 | **0,49** (canlıda 0,46) | tuttu |

Yeni sürüm `ee78375`, canlı `7d24d26`. Eşiği olmayan bir ölçü de düştü: tuzağa benzeyen gerçeğin duran payı 96,6'dan 93,7'ye indi, aralığı bütünüyle sıfırın altında [−5,5, −0,6].

## Bundan ne öğrenildi

- **Seksen kayıtlık alıştırma küçük farkları ölçmeye yetmiyor.** Aynı sürüm iki koşuda dört puan oynuyordu; dört puanlık kazancı da kazanç sandık. Canlı zaten yüzde doksanın üstündeyken yönergeyi örneklere bakarak düzeltmek, örnekleri düzeltiyor.
- **Tuzaktaki artışın bir bölümü şans olabilir.** Altı eksiğin üçü geri alınan adlarda; o adıma iki sürümde de dokunulmadı. Ama eşik önceden konmuştu, sonradan yumuşatılmaz.
- Önceki sınavdaki "gerileme" 61 sonuca dayanıyordu. Bu kadar az sayıyla söylenen bir düşüş, bir sonraki sınavda yeniden ölçülmeden iş listesine "bozuldu" diye yazılmamalı.

## Geri alındıktan sonra ne kaldı

Geri alınan sürümün içinde okuyucuya hiç dokunmayan bir bölüm vardı: günü ve saati sayan kurallar ve takvime yazma. Bunlar tahmin değil, düpedüz yanlış sayımdı. "Thursday, nine in the morning" saatsiz kalıyordu, "Friday the thirteenth I'm…" bir hafta öne, "gece vardiyasından çıkmak için pazartesi ikide" gece ikiye yazılıyordu, "Cuma mammogram'ım var" hiç yazılmıyordu.

Bu bölüm tek başına, **okuyucunun aynı cevapları saklanıp iki sürüme de verilerek** ölçüldü. Böylece koşudan koşuya oynama karışmaz; çıkan her fark kuralındır. Açık üç grupta (300 kayıt):

| ölçü | `sonuc` canlı → kural | `gercek` | `kayit400` |
|---|---|---|---|
| gün doğru | 89,7 → 98,6 | 91,5 → 94,1 | 97,6 → 97,6 |
| saat doğru | 95,3 → 98,5 | 92,4 → 94,2 | 100 → 100 |
| takvim yakalama | 98,6 → 100 | 91,1 → 94,4 | 97,6 → 97,6 |
| sayfadan sonra takvimde doğru duran | 92,2 → 96,7 | 87,5 → 87,5 | 94,7 → 94,7 |
| tuzağa düşme | 4,5 → 4,5 | 13,9 → 13,9 | 4,5 → 4,5 |

Puanlayıcının yazdığı 25 hata satırı gitti, 3 satır geldi. Kişiler ve bağlar hiç değişmedi.

Bu **kapalı sınav kanıtı değildir**: kurallar bu kayıtlardaki hatalara bakılarak yazıldı, o yüzden kazancın büyüklüğü abartılıdır. Görülmemiş kayıtlarda ne kadar işe yaradığı ayrıca ölçülmedi; geri alınan sürümün içindeyken kapalı kayıtlarda gün 97,9'dan 98,4'e, saat 95,2'den 96,5'e çıkmıştı, ikisi de şans payının içinde. Burada gösterilen, bu düzeltmelerin başka bir şeyi bozmadığıdır.

## Söyleyemeyeceği

- Kayıtları ve etiketleri yapay zekâ yazdı; bir insan ya da ikinci bir işaretleyen denetlemedi.
- Sonuçlar bilerek düzeltmelerin ve hikâyelerin yanına kondu. %92,7, gerçek bir haftada masanın doğru bilme payı değildir.
- Her sürüm bir kez koşuldu; koşudan koşuya oynama aralıklarda sayılmıyor.
- Yazıdan ölçüldü, sesten değil.

Kapalı kayıtlar kullanıldı; bir daha kanıt için çalıştırılmaz. Sayılar: `sonuc.json`.
