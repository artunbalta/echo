# İkinci sınav: aynı soru, görülmemiş yeni konuşmalar

27 Aralık 2026. Saklı yarının ikincisi koşulmadan önce kaydedildi. Yeni konuşmalara (`sakli2.json`) bakılmadı. Özeti: `13ebc28b10a4dfb4`.

## Neden ikinci bir sınav var?

Birincisinde okuyucu K1’den geçmedi. İşlerin 77/82’sini (%94) duydu, sürelerin 71/82’si (%87) doğruydu, 12 boş konuşmanın 10’unda bir şey uydurmadı. Ama hesaplanabilen 32 teslimin 7’sinde yanlış gün çıktı: %22, sınır %20 idi.
O yarı artık kullanıldı. Kural tek başına 82 işin hiçbirini duymadı.

## Neler değişti?

Yalnız ayar yarısına ve kendi denememize bakılarak:

- Sözün kendisi belliyse okuyucunun dediği önemsiz: "gelemem" diyen kendinden söz eder; "ikisine birden günde altı saat" iki teslim içindir; sıra bildiren bir söz yoksa sıra kurulmaz; "on iki saatte biter" bitmiş demek değildir.
- "Ben yaparım" demek, müşterinin istediği eki kabul etmek sayılmaz.
- Beklenen şey, söylendiği günden beri yoldadır.
- "Tabelaları astık" işin bir parçası değil, tamamıdır.
- Her söz üç kez okunup çoğunluğun dediğini alan bir yol da yazıldı (`agree.ts`). Ayar yarısında açık bir kazancı görülmedi.
- Teslim sayfasında "Nasıl duydum?" bölümü var; her iş, kişi ve süre günün yanında yazıyor.

## Kollar ve önceden verilen kararlar

- **bir**: her söz bir kez okunur. **üç**: üç kez okunur, çoğunluk alınır.
- **K3.** Üç okuma ancak yanlış gün sayısı tek okumadan en az 3 az olursa seçilir. Olmazsa tek okuma kalır ve `agree.ts` silinir.
- **K1** aynen: seçilen kol işlerin en az %80’ini duyar; sürelerin en az %75’i doğru; yanlış gün %20’yi geçmez; 12 boş konuşmanın en az 10’unda hiçbir şey uydurmaz. Olmazsa "daha iyi duyayım mı" satırı ürüne girmez.
- Bir kez koşulur, yalnız toplamlar yazılır. Bundan sonra üçüncü bir saklı yarı yazdırılmaz.

## Donan kod

| Dosya | sha256 (ilk 16) |
|---|---|
| `said.ts` | `065cace63cc7b8b4` |
| `deals.ts` | `e10b207076da49aa` |
| `work.ts` | `384145871118fc85` |
| `agree.ts` | `6a53363c18712d9a` |
| `duyma.mts` | `ee9780b86c1b1c00` |
