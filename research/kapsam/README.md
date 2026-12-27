# Kapsam: hangi resmî sayfaya bakıyoruz, neyi kaçırırdık (C160)

- `al.mts`: izinli sayfaları canlıdaki kapıdan geçerek bir kez alır ve `kaynak/` içine koyar. Bu klasörde ağa çıkan tek dosya budur.
- `tekrar.mts`: göç kuralı duyurularının 2014–2026 defterini baştan oynatır, izlemeyi üzerinde çalıştırır. Ağ istemez, bir saniye sürer.
- `kurgu.ts`: testlerin kullandığı uydurma kişiler ve sayfaların değişmiş hâlleri.

```sh
cd apps/web && node --import tsx ../../research/kapsam/tekrar.mts
```

## 27 Aralık 2026 sonucu

Ölçülen: listedeki 181 kâğıdın 181'inin günü, 178'inin numarası okunuyor (kalan üçünde okunacak numara yok ya da başka biçimde). Yayıncının defteri 2014'ten sonraki 65 kâğıdın 8'ini hiç
anmıyor, yani deftere karşı ölçmek de eksiksiz değil.

| Ne sıklıkta | Defterdeki duyuru | Kaçan | Ortanca gecikme | %95 | En geç |
|---|---|---|---|---|---|
| Altı saatte bir | 60 | 0 | 2,8 saat | 5,9 saat | 76,8 saat |
| Günde bir | 60 | 0 | 8,7 saat | 18,8 saat | 23,0 saat |
| Masa günde bir açılırsa | 60 | 0 | 8,5 saat | 33,4 saat | 34,3 saat |
| Masa günde beş açılırsa | 60 | 0 | 4,4 saat | 21,5 saat | 25,6 saat |

Varsayılan, ölçülmeyen: bakışların yüzde 3'ü boşa çıkıyor, yılda iki kez üç gün kapalıyız, masanın açıldığı saatler. Liste birikerek büyüdüğü için burada kaçan olmaz, yalnız geç görülür.
Vize sayfalarının herkese açık bir defteri yok; onlarda iki bakış arasında gelip geçen bir değişikliği kaç kez kaçırdığımız ölçülemez.
Canlıdaki gerçek yakalama ve gecikme **henüz ölçülmedi**.

## Kaynak ve lisans

`kaynak/` içindeki metinler GOV.UK sayfalarından alınmış, okunan bölümlere kısaltılmıştır.
Contains public sector information licensed under the [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/).
