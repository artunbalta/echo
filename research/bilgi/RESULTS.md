# Hangi sayfaya bakmalı? Kapalı denemenin sonucu

27 Aralık 2026. Plan ve kod önce kaydedildi (`cb522ee`), saklı 60 dünya sonra bir kez koşuldu. Bütün kişiler ve programlar uydurma. Ham sayılar `sonuc.json` içinde.

## Kısa cevap

**Asıl iddia tutmadı.** "Bu cevap seçimi değiştirir mi?" hesabı, kazancı doğrudan öğrenen düz bir çizgiden ayırt edilemiyor. İşe yarayan iki şey başka: kişinin kendi sınırlarını bilmek ve yeni programların listesine bakabilmek.

## Asıl sınav: uymayan dünya, en çok üç bakış, 600 kişi

Kayıp 0 ile 1 arası, küçük olan iyi. Bakılan her sayfanın bedeli içinde.

| Nasıl seçiyor | Kayıp | Kişi başına bakılan | İyileşen | Kötüleşen |
|---|---|---|---|---|
| Hiç bakma | 0,337 | 0 | | |
| Rastgele, BM25, sabit puan (4.5) | 0,337 | 0 | | |
| En belirsiz koşul | 0,343 | 2,0 | %10 | %3 |
| Doğrusal model | 0,302 | 1,9 | %21 | %3 |
| **Bilgi değeri** | **0,298** | 1,6 | %22 | %4 |
| Düzeltilmiş bilgi değeri | 0,301 | 1,5 | %18 | %3 |
| Her şeyi bilen (erişilemez) | 0,208 | | | |

İkinci satırdaki üçü için ayar kümesi "hiç bakma"yı seçti: açtıkları sayfalar bedellerini çıkarmadı.

## Hipotezler

| | Fark | %95 aralık | Hüküm |
|---|---|---|---|
| **H1** en güçlü rakipten 0,05 daha iyi | 0,004 | −0,008 ile 0,014 | **Desteklenmedi** |
| **H2** başkasının sınırlarıyla seçince kötüleşir | 0,024 | 0,012 ile 0,036 | Desteklendi |
| **H3** yeni programların listesi olmayınca kötüleşir | 0,017 | 0,008 ile 0,026 | Desteklendi |

Hiç bakmamaya karşı kazanç 0,039 (0,024 ile 0,053). Bu da 0,05'in altında.

## Bırakılanlar

- **"Bizim hesabımız basit modelden iyi seçiyor."** Söylenmeyecek.
- **Zamanı hesaba katmak.** Çıkarınca iki dünyada da fark yok (−0,002 ve 0,003, aralıklar sıfırı içeriyor).
- **İkinci adımı düşünmek.** Çıkarınca iki dünyada da fark yok (0,003 ve −0,003).
- **Düzeltilmiş sürüm.** Baştakinden iyi değil, uyan dünyada beş bakışta biraz kötü.

Üründe ne değişiyor: hiçbir şey eklenmiyor. Masadaki `value.ts` zaten tek adımlık, zaman hesabı olmayan sade hesap. Doğrusal model aynı işi görüyor ama sonucu bilinen yüzlerce karar istiyor; elimizde öyle bir veri yok.

## Uyan dünya (tek başına kanıt sayılmaz)

Üç bakışta bilgi değeri 0,277, doğrusal 0,282; fark 0,005 (−0,001 ile 0,011). Beş bakışta fark 0,014 (0,008 ile 0,020). Yani hesap, dünya tam varsaydığı gibi işlerse ve çok bakma hakkı varsa biraz öne geçiyor.

## En kötü durum

Uymayan dünyada bakmak, kişilerin %4'ünü hiç bakmamaktan daha kötü bir yola götürdü. Sebep, yanlış duyulmuş sınır ya da yanlış yazmış bir haber sayfası. Bu yüzden masada her sonuç, dayandığı cümleyi gösteriyor ve cümle düzeltilince hesap değişiyor.

## Gerçek insanlarla ne gerekir

- Bu iki yöntemi birbirinden ayırmak için yaklaşık **7.600 kişi** gerekirdi (0,004'lük fark, 0,117 sapma, %80 güç). Buna değmez; bu deneyi önermiyoruz.
- Sorulmaya değer olan H2: **kişinin söylediği sınırları bilmek, herkese aynı şeyi göstermekten daha iyi karar verdiriyor mu?** Buradaki fark ve aynı sapma varsayılırsa yaklaşık 200 kişi. Sapma gerçek insanda ölçülmedi, o yüzden önce rehberin dediği 30 kişilik pilot.
- Bunun için gönüllü bulmak gerekiyor. Kod tek başına yapamaz.

## Söyleyemediği

- Dünyayı da hesabı da biz yazdık. "Forenod insanlara yarıyor" buradan çıkmaz.
- Bütün sayılar uydurma kayıp birimiyle; saat, para ya da memnuniyet değil.
- DIVA-U, Adaptive-RAG ve anlamsal sıralama kurulmadı, onlarla karşılaştırma yok.
- Aralıklar tek tek; birden çok soruya göre düzeltilmedi. H2 ve H3 sıfırdan uzak, yine de iki ayrı soru.

## Yeniden çalıştırmak

    cd apps/web
    node --import tsx ../../research/bilgi/deneme.mts ayar     # öğrenme ve ayar dünyaları
    node --import tsx ../../research/bilgi/deneme.mts sinav    # sonuc.json varken çalışmaz; bir kez koşuldu

Dosya özetleri `sonuc.json` içindeki `frozen` altında.
