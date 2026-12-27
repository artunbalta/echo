# Vakti yetmeyen bir karar: ne kadarı doğru duyuluyor

27 Aralık 2026. Biri günlüğünde "Mert yarın yürüyelim dedi, üç saatim var, demo için üç saat hazırlık lazım" yazıyor. Masa buradan dört sayıyı duymalı: ne kadar vakti var, iş ne kadar, ne kadarını başkası üstlendi, yol ne kadar. Bir de hangi gün olduğunu. Gerisi toplama ve çıkarma.

Bütün günlükler uydurma. 68 tanesi alıştırma. 48 tanesini kuralları hiç görmemiş ayrı biri yazdı ve saklandı; 30'unda böyle bir karar var, 18'inde yok (geçmişte kalmış bir gün, başkasının işi, yalnız bir toplantı saati gibi).

| Saklanan 48 günlük | Yalnız kurallar | Okuyucu ve kurallar |
|---|---|---|
| Karar görülen (30) | 18 | 28 |
| Bütün sayıları doğru (30) | 9 | **26** |
| Karar yokken karar uyduran (18) | 0 | **0** |
| Kimin ne kadar üstlendiği doğru | 10 / 18 | 27 / 28 |

Sayılacak olan sağdaki sütun, çünkü masa ikisini birlikte kullanıyor. Okuyucu Claude Haiku 5.5. İnternet ya da kredi yoksa yalnız kurallar kalır: daha az karar görür, yine uydurmaz.

## Nasıl okunmalı

- Aynı 48 günlük iki kez sayıldı: bir kez yalnız kurallarla, bir kez okuyucuyla. İlk sayımda çıkan hatalar okunmadı, yalnız toplamlar görüldü. Yine de ikinci sayım "hiç bakılmamış" bir küme değil.
- Günlükleri yazan kişi sayımdan önce kümede neler olduğunu genel hatlarıyla söyledi: yarı yarıya paylaşma, iki yardımcı, "bakarız" denince söz sayılmaması.
- Sayımdan önce iki dosyanın özeti donduruldu: `choice.ts` a793b2958d57, `hours.ts` 2856c399e29a. Sonradan `choice.ts` içine yalnız ekranda okunan cümleler eklendi, duyan kısım değişmedi.
- Alıştırmada bir yanlış alarm oldu: bir dersin arasını boş vakit sandı.

## Bir soru ne zaman sorulmalı

"Yol ne kadar sürer?" sorusu yalnız cevabı sonucu değiştirecekse soruluyor (`value.ts`). Hesap, rehberin 12.4'teki elle yapılmış örneğini birebir veriyor: 0,144 ve 0,124. Masanın kendi sayıları ise **varsayım**: yolun 0, 20, 40, 60 ya da 90 dakika olma payları, bir saatin değeri ve soru sormanın bedeli. Bunları gerçek insanlar düzeltecek.

## Ölçülmeyen

- Gerçek bir insanın günlüğünde kaç karar çıktığı ve kaçının doğru olduğu. Bunları biz yazdık; gerçek anlatış daha dağınıktır.
- Bunu görmenin birine faydası olup olmadığı. Rehberin 12. bölümü bunun için 30, sonra 120 gönüllü istiyor. Bu, insan bulmadan yapılamaz.

## Yeniden çalıştırmak

    cd apps/web
    node --import tsx ../../research/karar/karar.mts practice rules
    node --conditions=react-server --import tsx ../../research/karar/karar.mts practice cloud   # ANTHROPIC_API_KEY ister, birkaç sent

`held` kümesi saklıdır; ayar yaparken açılmaz. Sonuçları `held-1.txt` ve `held-2.txt` içinde.
