# Bir ödeyenden ne kalıyor?

27 Aralık 2026. Rehberin 6. aşaması: hesap 9. bölümü birebir üretmeli, ölçülen ile varsayılan ayrı durmalı.

**Rehberin hesabı.** 9.4, 9.5 ve 9.8'deki bütün tablolar aynı çıkıyor (birim maliyetler, altı paket satırı, zor durum, 10–1.000 ödeyen, 43. ödeyende %80). `tests/maliyet.test.mts` her çalıştığında yeniden bakıyor.

## Hangi sayı nereden

| Ölçüldü | Yayımlanmış | Varsayıldı |
|---|---|---|
| Bir anlatış $0,0047 (sıradan gün), en yoğunu $0,0144. Canlı okuyucunun kendi faturası, uydurma kişiler, dört anlatış. | Okuyucunun fiyatı: milyon parça okuma $0,10, yazma $0,50. | Vergi %20, fiyatın içinde. |
| | Stripe: kart %1,5 ile %5,15 arası, satıcılık %3,5, abonelik %0,7, işlem başı 20 peni. | Ay başına sabit gider $45. Gerçeği sorulmadı. |
| | | Bir ödeyene karşı 5 kişi ücretsiz deneyip gider ve on anlatışın hepsini kullanır. |
| | | Olağan kullanım ayda 30 anlatış. Henüz ölçülmedi. |

## Bir kişi, bir ay (en pahalı yabancı kartla)

Oran, vergiden sonra kalan paranın içindeki pay.

| Plan ve kullanım | Okuma | Bize kalan | Oran |
|---|---|---|---|
| Pro, 30 anlatış | $0,14 | $10,69 | %85 |
| Pro, 500 sıradan anlatış | $2,37 | $8,46 | %68 |
| Pro, 500 en yoğun anlatış | $7,22 | $3,61 | %29 |
| Ultra, 30 anlatış | $0,14 | $35,84 | %88 |
| Ultra, 5.000 sıradan anlatış | $23,68 | $12,30 | %30 |
| Ultra, 5.000 en yoğun anlatış | $72,17 | −$36,19 | −%89 |

## Hepsi birlikte (Pro, ayda 30 anlatış, 5 deneyen, $45 sabit)

| Ödeyen | Ayda kalan | Oran |
|---|---|---|
| 10 | $59,49 | %48 |
| 40 | $372,94 | %75 |
| 100 | $999,85 | %80 |
| 1.000 | $10403,54 | %83 |

Bu varsayımlarla ilk **5 ödeyen** sabit gideri çıkarıyor.

## Ne anlama geliyor

- Asıl gider okuma değil, **ödeme ve vergi**. Pro'da 15 doların 2,50'si vergi, 1,67'si kart ve Stripe. Okuma, olağan kullanımda 14 sent.
- Rehberin %80 hedefi olağan kullanımda tutuyor, hakkın hepsi kullanılınca tutmuyor. Pro'yu sonuna kadar kullanan biri %68 bırakır.
- Ultra'yı sonuna kadar en yoğun anlatışla dolduran biri zarar ettirir. Bunun için ay boyunca her gün yaklaşık dokuz saat konuşması gerekir. Olursa artık görülür: ne harcandığı hesap hesap yazılıyor.

## Artık ölçülen (C158)

Okuyucu her cevabında kaç parça okuyup yazdığını söylüyor. Bu, o an paraya çevrilip ay ay sayılıyor: kişi için ve herkes için. Yalnız bir sayı; ne anlatıldığı yazılmıyor. Sınırsız hesabın Ayarlar sayfasında görünür. Yayına çıktıktan sonra yukarıdaki "varsayıldı" sütunundan olağan kullanım silinip gerçek sayı yazılabilir.

## Henüz ölçülmedi

Gerçek kişilerin ayda kaç anlatış kullandığı, kaçının ödediği, kaçının bıraktığı, iade ve destek süresi, gerçek sabit gider.

    cd apps/web && node --import tsx --test tests/maliyet.test.mts
