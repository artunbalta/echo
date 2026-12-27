# Kapsam: hangi resmî sayfaya bakıyoruz, neyi kaçırırdık (C160, C161)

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

## Diğer ülkeler (C161)

27 Aralık 2026'da her sayfaya canlıdaki kapıdan bir kez bakıldı: 43 istek, 2,8 MB, aranan her satır bulundu. Resmî Gazete'nin 127 günü ayrıca okundu; hepsi anlaşıldı, 11 başlık sıradan bir hayata dokunuyordu.
Bu sayfalarda değişikliklerin kaçının yakalandığı **ölçülmedi**; 127 günün başlıklarını elle seçtik, insanlara sormadık.

| Nerede | Neye bakılıyor | Neye dayanarak |
|---|---|---|
| Amerika, USCIS | H-1B kaydı ve ücreti, OPT | Kendi sayfası: "public information", kopyalanabilir |
| Amerika, IRS | Vergi beyanının son günü | 17 U.S.C. § 105: devletin eserinde telif yok |
| Amerika, HealthCare.gov | Sağlık sigortası kaydı | Kendi sayfası: içeriği herkes kullanabilir |
| Avrupa Komisyonu | Schengen ücreti | CC BY 4.0, değişiklik belirtilerek |
| Hollanda, IND | Çalışma izninin istediği maaş | Kendi sayfası: kaynak gösterilerek |
| Hollanda, government.nl | Asgari ücret | CC0 |
| Almanya, BMAS | Asgari ücret | § 5 UrhG, kaynak gösterilerek |
| Türkiye, ÇSGB ve Resmî Gazete | Asgari ücret; her günün sayısı | 5846 sayılı Kanun, madde 31 |
| İngiltere, GOV.UK | Vizeler, asgari ücret, vergi beyanı | Open Government Licence v3.0 |

Kanuna dayananlar bizim okumamız, avukat görüşü değil. Resmî Gazete'nin sayfa altında adı geçen kullanım duyurusunu bulamadık.

**Bakılmayanlar:** TCMB (ticari kullanım yazılı izin istiyor), make-it-in-germany.com (makineleri geri çeviriyor), ÖSYM (kullanım koşulu bulunamadı). Avustralya, Kanada, İrlanda, travel.state.gov, dol.gov ve TÜİK makineyle okunamadı.
Avrupa göç portalı okunabiliyor ama Almanya rakamı 2024'ten, Fransa rakamı 2017'den kaldığı için kullanılmıyor.

## Kaynak ve lisans

`kaynak/` içindeki metinler yukarıdaki yayıncıların sayfalarından alınmış, okunan bölümlere kısaltılmıştır.

- GOV.UK: Contains public sector information licensed under the [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/).
- European Commission: © European Union, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Kısaltıldı.
- Kaynaklar: USCIS, IRS, HealthCare.gov, IND, government.nl, Bundesministerium für Arbeit und Soziales, T.C. Resmî Gazete, T.C. Çalışma ve Sosyal Güvenlik Bakanlığı.
