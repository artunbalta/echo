# Anlatılanı bulmak: kapalı denemenin sonucu

27 Aralık 2026. Plan ve kod önce kaydedildi (`fdeb090`), saklı 24 günlük sonra bir kez koşuldu. Bütün insanlar uydurma. Ham sayılar `sonuc.json` içinde.

## Kısa cevap

1. **Bugünkü arama işini yapmıyor.** Doğru yazıyı 100 sorunun 12’sinde başa koyuyor. Kendi iki zamanlı defterimiz 54’ünde koyuyor. Ürüne o giriyor.
2. **Zayıf halka arama değil, sorunun ne hakkında olduğunu anlamak.** Kelime kuralı bizim yazdığımız cümlelerde 99, başkasının yazdığı yeni cümlelerde 55 doğru. Soruyu okuyucu dinleyince defter 54’ten 83’e çıkıyor.
3. **Graphiti kötü değil, ama getirdiği taşıma bedelini ödemiyor.** Aynı iyi kulakla ilk sırada bizden 4 puan önde, eskiyi başa koymada 2,5 puan geride, "bunu hiç anlatmadın" diyemiyor.

## Saklı günlükler

960 cevabı olan, 120 cevabı hiç anlatılmamış soru. 803’ünde o günün cevabı başka bir günün cevabıyla çelişiyor. Sayılar yüzde.

| Kol | Doğru yazı ilk sırada | İlk beşte | Başta eski bilgi (çelişkili) | Hiç anlatılmadığını fark etti | Anlatılana "yok" dedi | Ortanca süre |
|---|---|---|---|---|---|---|
| Bugünkü | 11,7 | 26,3 | 18,3 | 0 | 1,4 | 2 ms |
| **Kendi defterimiz, kelime kuralı** | 54,2 | 72,4 | 7,8 | 53 | 16,5 | 3 ms |
| Graphiti | 22,6 | 62,9 | 6,1 | 0 | 0 | 61 ms |
| Graphiti, kişi söylenerek | 30,5 | 69,2 | 6,0 | 0 | 0,2 | 30 ms |
| Graphiti, kişi ve kuralın konusu | 59,8 | 81,8 | 8,1 | 0 | 0,2 | 58 ms |
| Defter, anlam modeli yardımıyla (`kural>anlam`) | 61,3 | 76,9 | 8,2 | 73 | 26,3 | 6 ms |
| Defter, Qwen 4B yardımıyla (`kural>qwen4b`) | 63,9 | 78,3 | 7,5 | 74 | 20,5 | 6 ms |
| Defter, Gemma 12B yardımıyla (`kural>gemma12b`) | 71,9 | 83,3 | 9,1 | 80 | 14,2 | 5 ms |
| **Defter, soruyu Haiku dinleyerek** | **83,2** | **92,2** | 5,6 | 90 | 11,7 | ölçülmedi |

Yardımlı kollarda ortanca süre küçük çünkü çoğu soruda kural yetiyor. Model konuşunca Qwen’de 126 ms, Gemma’da 270 ms.

**Soruyu kim ne kadar doğru anlıyor**

| | Konu | "Nasıldı" mı, "nasıl sanıyordum" mu |
|---|---|---|
| Kelime kuralı | 55,3 | 90,4 |
| Anlam modeli (e5-small) | 52,8 | 90,8 |
| Qwen 4B, harf olasılığı (SemIf’in yöntemi) | 68,6 | 75,6 |
| Gemma 12B, aynı yolla | 80,6 | 41,3 |
| Haiku | 98,1 | 99,6 |

## Önceden verilen kararlar ne dedi?

| | Eşik | Çıkan | Hüküm |
|---|---|---|---|
| **K1** Graphiti ilerler mi? | İlk beşte +5 ya da eski bilgiyi dörtte bir azaltma; sızıntı 0; 200 ms altı | +9,4 [6,4 – 12,5]; sızıntı 0; 58 ms | **Şartlar tuttu** |
| **K2** Defter ürüne girer mi? | İlk sırada +10, aralık sıfırın üstünde | +42,5 [38,9 – 46,4] | **Girdi** |
| **K3** Başka kulak girer mi? | İlk sırada +5, aralık sıfırın üstünde | Haiku +29,1 [25,4 – 32,7]; Gemma +17,7 [15,1 – 20,3]; Qwen +9,7; anlam +7,1 | **Dördü de geçti** |

### K1 tuttu, Graphiti neden üründe değil?

Karar "ilerler" diyordu, biz de bir adım ilerledik. Graphiti’nin farkı, konuyu yarı yarıya yanlış duyan kuraldan geliyordu: kural yanılınca Graphiti yazının anlamına düşüyor, defter düşemiyor. İkisine aynı iyi kulağı (Haiku) verip yeniden baktık.
**Bu bakış saklı koşudan sonra yapıldı, kanıt sayılmaz** (`sonra.mts`):

| Aynı kulakla | Defter | Graphiti | Fark |
|---|---|---|---|
| İlk sırada | 83,2 | 87,0 | Graphiti +3,7 [1,6 – 6,3] |
| İlk beşte | 92,2 | 94,3 | Graphiti +2,0 [0,0 – 3,9] |
| Başta eski bilgi | 5,6 | 8,1 | Defter 2,5 [1,3 – 3,7] daha az |
| "Hiç anlatmadın" | 90 | 0 | |

K1’in eşiği bu hâlde tutmuyor. Bir de taşıma bedeli var: Graphiti ayrı bir Python sunucusu ve 1,7 GB bellek istiyor, anlatılanların tarayıcıdan çıkması gerekiyor. Defter tarayıcıda, 3 ms’de çalışıyor. Defterimizde kalıyoruz.
Graphiti’nin anlamdan gelen gücü gerçek: defterin kaçırdığı sorular daha çok, okuyucunun yazıdan hiçbir şey tutmadığı sayfalar.

### K3’te plandan ayrıldığımız yer

Plan "birden çoğu geçerse bilgisayarda çalışan önce gelir" diyordu. Kendi bilgisayarında açılan masada öyle: orada Gemma dinliyor. Canlı sitede bilgisayarda çalışabilecek tek aday anlam modeliydi (+7), o da herkese ayrıca indirilecekti.
Canlıda Haiku’yu seçtik (+29). Anlatılanları zaten o okuyor, oraya yalnız soru cümlesi gidiyor, yazılar gitmiyor. Bu bir tercih, planın sonucu değil.

## Ne iddia edemeyiz

- Dünya uydurma, cümleleri bir yapay yardımcı yazdı. Türkçeyi ana dili olan kimse okumadı. Gerçek insanların sorusunda sayı başka çıkar.
- Denemede yazının konusu ("iş", "ev") hazır veriliyordu. Üründe onu, okuyucunun serbest sözle yazdığı bağdan kural çıkarıyor (`told.ts`). Bu köprünün hatası ölçülmedi, yalnız testleri var.
- Haiku soruları 300’er 300’er, tek seferde gördü. Üründe soruları tek tek ve başka bir talimatla dinleyecek. O hâli canlı anahtarla ölçülmedi.
- Üründeki talimat bu bilgisayardaki Gemma ile alıştırma yarısında denendi: 225 soruda konu 90, sanı ayrımı 94, ortanca 0,3 saniye. Talimat o yarıya bakılarak düzeltildi, kanıt değil.
- Graphiti’yi dil modeli ve yeniden sıralama kapalı koştuk. Onlarla daha iyi olabilir; o zaman anlatılanlar bir modele daha gider. Kapatılmazsa kendiliğinden OpenAI istiyor.
- Jev denenmedi: bulutta çalışıyor, anlatılanların üçüncü bir şirkete gitmesi gerekir. Açık benzeri SemIf’in yöntemi küçük modelle denendi ve okuyucunun gerisinde kaldı.
- Saklı yarı kullanıldı. Kurala bundan sonra dokunulursa yeni günlük gerekir.
