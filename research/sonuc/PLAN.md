# O iş sonra ne oldu? Kapalı sınav planı

28 Aralık 2026. Bu plan, kapalı kayıtlar çalıştırılmadan önce yazıldı ve programla birlikte kaydedildi.

## Soru

Rüyayı ve düzeltilen sözü ayıklayan sürüm (C172) canlıya çıktı, ama kapalı sınavında bir şey geriledi: birkaç gün önce söylenen işin ne olduğunu 61'de 58 yerine 51 kez doğru yazdı. Sayı azdı, neden bilinmiyordu. İki soru var: bu gerileme gerçek mi, ve yeni sürüm bir işin ne olduğunu canlıdakinden iyi duyuyor mu?

## Alıştırmada ne görüldü

Bunun için ayrıca 80 kayıt yazıldı (90 sonuç). Üç şey çıktı.

1. **Gerileme burada görülmedi.** Canlıdaki sürüm iki koşuda 96,6 ve 93,2; ondan önceki sürüm 95,5. Tek koşu birkaç sonuç oynuyor. Kapalı sınavdaki yedi eksiğin bir bölümü bundan olabilir.
2. **Kaçanın çoğu bu adımda kaçmıyor.** İş takvime hiç girmemişse sonucu da duyulmuyor. "Cuma mammogram'ım var" cümlesine okuyucu "Mamografi randevusu" diyordu, başlıktaki söz metinde yok diye süzgeç atıyordu.
3. **Bazı günleri biz yanlış sayıyorduk.** "Gece vardiyasından çıkmak için pazartesi ikide" gece ikiye, "Friday the thirteenth I'm…" bir hafta öne yazılıyordu.

## Ne değişti

- Sonuç, sayfanın söylendiği hâline sorulur; yaşanmamış denen söz çıkarılmış hâline değil. Yalanın hemen ardından gelen gerçek son böyle kaybolmaz.
- Okuyucu önce her cümlenin hangi kayıttan söz ettiğini yazar, sonra sonucu.
- Zaten o günde duran iş "ertelendi" sayılmaz. Ertelenen iş bir de yeni iş diye yazılmaz, saati söylenmediyse eskisi kalır. Aynı sayfada ertelenen iş o sayfada bitmiş sayılmaz.
- Türkçe cümlede İngilizce adı geçen iş, günü o cümleden alınmışsa atılmaz.
- Gün ve saat kuralları: gece vardiyası, "nine in the morning", "öbür hafta salı", "the Saturday after next", "yirmi dokuzuna, gene perşembe", "Sunday's the gala".

## Kayıtlar

Hepsi uydurma; yazanlar programı ve yönergelerini görmedi. Kurallar `KURALLAR.md`de.

- **Alıştırma:** Q01–Q08, 80 kayıt. Okundu, program buna göre düzeltildi. Buradaki sayı kanıt değildir. Eski iki alıştırma (`gercek`, 100 kayıt; `kayit400`, 120 kayıt) bozulma var mı diye yeniden koşuldu.
- **Kapalı:** L01–L20, 200 kayıt: 10 Türkçe, 6 İngilizce, 4 karışık anlatan. 246 sonuç (145 oldu, 61 ertelendi, 40 olmadı), 80 olmayan sonuç tuzağı. İçeriği okunmadı. Her sürümle bir kez çalıştırılır, yalnız toplamları yazılır.

Kapalı dosyanın sha256'sı `c6d97de19754db55…`, alıştırmanınki `d31270a71396d4e8…`.

## Yarışanlar

1. Canlıdaki sürüm (`7d24d26`)
2. Bu planla kaydedilen sürüm

Aynı okuyucu model, aynı kayıtlar, aynı puanlayıcı. Program, puanlayıcı ve plan sonuç yazılana kadar değişmez. Okuyucu cevap vermezse masanın o hâli puanlanır.

## Eşikler

Asıl ölçü birincisidir: kullanıcı satırı değil takvimini görür.

| # | ölçü | eşik | alıştırmada (canlı → yeni, ikişer koşu) | tutmazsa |
|---|---|---|---|---|
| 1 | sayfadan sonra takvimde doğru duran iş | en az %88 **ve** canlıdan yüksek, farkın %95 aralığı sıfırın üstünde | 91,1 ve 90,0 → 95,6 ve 97,8 | "daha iyi duyuyor" denmez |
| 2 | sonucu yakalama | en az %90 | 94,4 ve 91,1 → 97,8 ve 97,8 | kaçan tür için açık iş |
| 3 | yazılan sonucun doğruluğu | en az %92 | 98,8 ve 95,3 → 96,7 ve 97,8 | canlıya çıkmadan sorulur |
| 4 | ertelenen işin yeni günü ve saati doğru | en az %90 | 83,3 ve 87,5 → 91,7 ve 100 | o söyleyişler için açık iş |
| 5 | olmayan sonucu yazma | en çok %5 | 0 → 0 | canlıya çıkmadan sorulur |
| 6 | tuzağa düşme (kurgu ve düzeltme) | canlıdan en çok 2 puan yüksek | 8,8 ve 7,0 → 7,0 ve 1,8 | yeni sürüm canlıya önerilmez |
| 7 | kişi, bağ, takvim F1 ve kişi, takvim yakalama | hiçbirinde, aralığı bütünüyle sıfırın altında bir düşüş yok | aşağıda | düşen ölçü için sorulur |
| 8 | her dilde sonucu yakalama | en az %85 | en düşük 88,9 → 95,5 | o dil "deneniyor" diye anılır |
| 9 | kayıt başına bedel | en çok 0,6 sent | 0,48 → 0,50 | adımlar birleştirilir |

Gerileme sorusu için eşik yok: canlıdaki sürümün bu 246 sonuçtaki sayısı yazılır, 61'de 51'in yanına konur. İki sınavın kayıtları başka olduğu için bu bir karşılaştırma değil, ikinci bir bakıştır.

## Bozulan var mı, eski alıştırmalarda

Aynı kayıtlarda canlı → yeni, birer koşu.

| ölçü | `gercek` (100 kayıt) | `kayit400` (120 kayıt) |
|---|---|---|
| kişi F1 | 90,2 → 90,2 | 95,2 → 96,4 |
| bağ ve türü F1 | 65,8 → 69,9 | 77,8 → 81,3 |
| takvim F1 | 85,6 → 89,0 | 88,0 → 87,4 |
| takvim yakalama | 92,2 → 98,9 | 100 → 98,8 |
| tuzağa düşme (kurgu ve düzeltme) | 14,8 → 13,1 | 10,7 → 10,7 |
| sonradan ne oldu F1 | 100 → 96,8 (16 sonuçta bir eksik) | 91,6 → 92,7 |

Eksik olan bir sonuç bellidir: takvimde "Darnell'ın yeni dairesini ziyaret" yazıyor, sayfada yalnız "Atlanta was lovely" deniyor. Yeni sürüm bunu üç okumanın üçünde bağlayamadı. Açık iş.

## Nasıl sayılıyor

- `kayit400/puan.mts` puanlar, `gercek/fark.mjs` iki sürümü anlatan anlatan eşler; %95 aralık anlatanları yeniden örnekleyerek (2.000 tekrar).
- "Takvimde doğru duran": o sayfa okunduktan sonra iş doğru hâlde mi? Ertelendiyse yeni gününde ve açık, olduysa oldu, olmadıysa olmadı.
- Bir iş takvime iki ayrı adla girdiyse ve ikisi de aynı sonuçla kapandıysa ikincisi "fazla sonuç" sayılır. Kullanıcıya zararı azdır ama sayı düzeltilmez.

## Söyleyemeyeceği

- Kayıtları ve etiketleri yapay zekâ yazdı; bir insan ya da ikinci bir işaretleyen denetlemedi.
- Sonuçlar bilerek düzeltmelerin ve hikâyelerin yanına kondu. Buradaki yüzde gerçek bir haftadaki hata payı değildir.
- Her sürüm bir kez koşulur. Aynı sürüm alıştırmada iki koşuda dört puan kadar oynadı; aralık anlatanlar arasındaki farkı sayar, bu oynamayı ayrıca saymaz.
- Yazıdan ölçülür, sesten değil. Uydurma kayıtta başarı gerçek insanda başarı değildir; onu gönüllüler söyler.
