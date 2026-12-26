# Yol ayrımı: ne çıktı

Plan ve beklentiler `PLAN.md` içinde, sınavdan önce yazıldı. Sınav yarısındaki insanların hiçbiri kendi tahminini yapan modele gösterilmedi.

## Beş yıl sonrasını bilmek

Ölçü, her mezuna aynı ortalamayı söylemeye karşı kazanç. Parantez, %95 aralık.

| Ne | Kişi | İlk sayım | Düzeltmeden sonra | %80 aralık tuttu |
|---|---|---|---|---|
| Biriyle yaşıyor mu | 1.444 | %23,6 (18,8-28,1) | %23,9 (19,0-28,3) | |
| Gelir | 1.353 | %16,4 (13,8-19,1) | %16,1 (13,3-18,8) | %82 |
| Keyif | 1.044 | %13,2 (10,4-15,6) | %13,2 (10,4-15,7) | %84 |
| Çalışıyor mu | 1.449 | %0,5 | %1,1 (-0,2-2,6) | |
| Doktorayı bitirdi mi (8 yıl) | 49 | %-7 | %1,2 (-17-13) | |
| Kendi işi sürüyor mu | 154 | %-2,5 | %-2,6 (-6,7-1,2) | |

Son üçünde kazanç yok: kimin bitireceğini, kimin işinin tutacağını bilemiyor, yalnız kaç kişinin bitirdiğini biliyor. Ekranda "bilemiyor" yazıyor.

**Neden iki sayım var.** Sayfa çizildikten sonra doktora öğrencisinin kazancı gözüme yüksek geldi. Gerçek öğrenciler çalışan yaşıtlarının yaklaşık yarısı kadar kazanıyor (24-27 yaşta 0,53; 70 kişi-yıl). Hesap ise 0,7 ile 0,9 arası diyordu, çünkü öğrencinin bursunu da alanın iş maaşıyla büyütüyordu. Doktora yıllarına kendi kazanç dağılımı verildi ve sınav aynı insanlarla bir daha koşuldu. İkinci sayım bu yüzden bir kez görülmüş insanlarla yapılmıştır. Düzeltme bir mühendis için doktoranın on yıldaki yerini işe göre %95'ten %88'e indirdi.

## Beklentiler

1. Gelirde en az %10: **tuttu** (%16).
2. %80 aralıkları %75-85 tutar: **tuttu** (%82, %84).
3. Keyif neredeyse bilinemez, kazanç %8'den az: **tutmadı**, iyi yönde (%13).
4. Bitirme ve kendi işinde kişiye bakmak en çok %10 katar: **tuttu** (hiç katmıyor).
5. Yapay zekâya doğrudan sormak dört ölçünün en az üçünde daha kötü: **tuttu**, aşağıda.

## Aynı insanları yapay zekâya sormak

556 sınav insanı, bu bilgisayardaki Gemma 12B'ye aynı bilgilerle soruldu; hepsine cevap verdi. Karşılaştırma ilk sayımla yapıldı. Artı, Forenod'un hatası o kadar küçük demek.

| Ne | Kişi | Forenod'un hatası ne kadar küçük (%95) |
|---|---|---|
| Keyif | 408 | %17 (13-21) |
| Çalışıyor mu | 547 | %9 (5-12) |
| Gelir | 511 | %6 (0,4-11) |
| Kendi işi sürüyor mu | 154 | %15 (-0,3-29) |
| Doktorayı bitirdi mi | 49 | %9 (-31-26) |
| Biriyle yaşıyor mu | 546 | %1 (-3-5), başa baş |

Altısında da yapay zekânın hatası daha büyük, ama yalnız ilk üçünde fark şansla açıklanamayacak kadar açık. Asıl fark ne kadar emin olduğunda: "%80 eminim" dediği gelir aralığı %50, keyif aralığı %62 tuttu; aynı insanlarda Forenod'unki %81 ve %82. Kendi işini kuranların %70'i sürdürür, doktoraya girenlerin %90'ı bitirir dedi; olan %47 ve %69.

Bu 12 milyar parametrelik küçük bir model. Daha büyüğü denenmedi.

## Kabul almak

GradCafe'de sonucunu yazmış başvuranlardan öğrenildi, oran CGS'nin resmi 2024 kabul oranına oturtuldu. Doktora için en az iki başvurusu olan, hiç görülmemiş 3.202 kişi: "en az bir kabul" için söylenen %75, olan %73. Brier 0,185'e karşı 0,199, yani %6,9 iyi. Her cevabı ayrı yazı tura saymak %82 derdi. Yüksek lisansta 2.079 kişi: söylenen %90, olan %89.

GradCafe'ye yazanlar kendileri seçiyor, sonucu iyi olan daha çok yazıyor. Bu yüzden düzey oradan değil CGS'den alındı; oradan yalnız notun etkisi ve bir kişinin cevaplarının birbirine ne kadar benzediği alındı.

## Dünyadan okunanlar

- 866.864 haber (GDELT, 19-26 Aralık 2026, 672 dosya, hiçbiri kaybolmadı). 1.148'i bu yollarla ilgili, 13'ü elle seçildi.
- 4.447 araştırma özeti (OpenAlex), 1.035'inde rakam var, 17'si elle seçildi. Her kartın sayısı özetteki cümleyle harfi harfine karşılaştırılıyor (`bundle.py`), uymayan kart sayfaya girmiyor.
- Mezun işsizliği dokuz ülke için (Dünya Bankası). Yalnız işe yeni başlayanın kazancını oynatıyor: beş puan yüksek işsizlik ilk yılda %9 (Oreopoulos ve diğerleri).
- 58.671 mezunun maaşı ve işinden memnuniyeti, alan alan (NSCG 2023).
- Haberler gösteriliyor ama hiçbir olasılığı değiştirmiyor.

Amerikan zaman kullanımı araştırması (ATUS) kullanılmadı: kurum otomatik indirmeye izin vermiyor. Arkadaşa ayrılan saat bunun yerine kişinin kendi günlüğünden ve yayımlanmış araştırmalardan geliyor.

## Söyleyemeyeceği

- Akış ABD'nin 1980-84 kuşağından. Türkiye'de ya da İngiltere'de sınanmadı. Avrupa doktorasının süresi ayarlandı (İngiltere'nin kendi bitirme oranına), doktora maaşı ayarlanmadı; kişi kendi teklifini kaydırarak girebiliyor.
- Yolu insanlar kendileri seçti. Yollar arasındaki farkın hepsi yoldan gelmez.
- Kabul oranları ABD'nin. Yüksek lisans ücreti hesaba katılmadı.
- Kendi işini yapanların memnuniyeti, işi hâlâ süren kişilerden soruldu.
- Doktoraya girmiş 82 kişi var. Doktorayla ilgili her sayı buna göre okunmalı.
- Yarışmada ödül şansı yalnız takım ve ödül sayısından.
