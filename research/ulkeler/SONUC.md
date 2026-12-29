# Ülke ülke sıklıklar: ne var, ne yok

29 Aralık 2026. Dünyalarda "böyle şeyler insanların başına ne sıklıkta gelir" sayılarının çoğu Amerika'dandı. Artık on dört ülkenin kendi sayıları var; kişi nerede yaşıyorsa ve kaç yaşındaysa onunki kullanılıyor.

## Dosyalar

- [oranlar.csv](oranlar.csv): 1.386 satır. Her birinin kendi tanımı, yılı, bağlantısı, hesabı ve alt-üst sınırı var. `measured` orada sayılmış, `borrowed` başka ülkeden, `guess` varsayıma dayanıyor.
- [tablo.mjs](tablo.mjs): bunlardan `landrates.ts`'i yazar. Bir satır olduğu gibi kullanılamadıysa nedeni orada, bir cümleyle.
- [akis.py](akis.py): işten evde kalmaya geçenler (Eurostat).
- [tazele.mjs](tazele.mjs), [son.json](son.json): hızlı oynayan sayılara yeniden bakar. Yılda dört kez GitHub'da kendiliğinden çalışır (`.github/workflows/oranlar.yml`).

## Türkiye'de değişen (29 yaşında, çalışan, İstanbul; bir yılda yüz kişiden)

| | Türkiye | ABD |
|---|---|---|
| İşten çıkarıldı | 12 | 6 |
| İşyerini değiştirdi | 15 | 18 |
| Başka şehre taşındı | 4 | 3 |
| Hastanede yattı | 10 | 6 |
| Telefonu ya da cüzdanı çalındı | 0,4 | 1,3 |
| Lira bir ayda onda bir değer kaybetti | 28 | - |
| Yaşadığı ilin yakınında güçlü deprem | 2 | - |

Evli bir çiftin ayrılması Türkiye'de ayda binde 0,8, ABD'de binde 1,6.

**Yapay zekâ.** Eski sayı (ekran başında ayda %10) tahmindi ve yaklaşık yedi kat fazlaydı. Yenisi ayda %1 ile %2 arasında, ülkeye ve yaşa göre. Bu da tahmin: "bir yılda işinin bir parçasını değiştirdi mi" diye soran bir anket bulamadık. İşte kullananların payından kuruldu (Türkiye'de masa başında bir yılda %17'den %35'e çıktı), içindeki üç çarpan bizim yargımız.

## Bizim varsayımlarımız

- **İşi kendi bırakmak:** çoğu ülkede sayılmıyor. İşten evde kalmaya geçenlerin yarısı alındı; öteki yarı emeklilik, hastalık, mevsimlik iş sayıldı.
- **Grip:** hasta raporu ortalama 6 gün sürüyor, yarısı "bir hafta yatmak" sayıldı. Türkiye'nin kendi sayısı yok, Almanya'nınki Türkiye'deki rapor payıyla sınırlandı.
- **Okula başlamak, Türkiye:** sayının büyük kısmı açıköğretim, üçte biri alındı.
- **Şehir değiştirmek, İngiltere:** iki ilçe arası da sayılıyor, yarısı alındı.
- **Süre etkisi:** işte ne kadar kaldığının etkisi yalnız Amerikan hayatlarından biliniyor. Ülke "ne sıklıkta" der, o eğri "kimde önce" der.
- **Deprem:** 1900'den beri merkez üssüne göre sayıldı. 6 Şubat 2023'te yıkılan iller bu yüzden olduğundan düşük görünüyor.

## Türkiye'de ve Avrupa'da bulunamayan

Yeni arkadaş, uzaklaşma, ilişkiye başlamak, terfi, beklenmedik masraf: yalnız ABD'de sayılmış, ödünç duruyor. Aynı şehirde taşınmak (Türkiye): İtalya ve Polonya'dan. Tükenmek: hiçbir ülkede yeni başlayanların yıllık sayısı yok. Sel ve yangın toplanmadı.

## Sınırlar

- Türkiye'nin suç, göç ve okul bırakma sayıları resmî açıklamaların basındaki hâlinden okundu. TÜİK'in veri kapısı telefonla doğrulanmış hesap istiyor.
- Hastane ve kaza sayıları 2019'dan. Hindistan, Kanada ve Avustralya'da boşluk çok.
- **Bu değişikliğin dünyaları daha doğru yapıp yapmadığı gerçek insanlarda ölçülmedi.** Ölçülen yalnız motorun bu sayıları doğru sıklıkta ürettiği (`tests/yasanan.test.mts`).
- Tek kişilik işletme, sigortasız çalışan gibi ayrımlar yok.
