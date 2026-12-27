# Jev bize ne katar: sonuç

27 Aralık 2026. Plan ve kod önce kaydedildi (`a8c9985`), saklı 296 soru ve 80 konuşma sonra bir kez koşuldu. Bütün insanlar uydurma. Saklı kümelerin içine bakmadık.

## Kısa cevap

1. **Soruyu Jev, Haiku’dan iyi dinliyor.** 100 sorunun 97’sini tam anladı, Haiku 90’ını. Dört kat hızlı.
2. **İkinci bir dinleyici çok işe yarıyor.** Yanlış gün 62’den 23’e indi. Ama bunu düşünerek denetleyen Haiku da yapıyor (18). Yani kazanç Jev’e özgü değil, ikinci bakışa ait.
3. **Kötü haber C163’e:** bu yeni konuşmalar daha zor yazıldı ve bugünkü okuyucu söylediği günlerin %38’inde yanıldı. İkinci dinleyici olmadan bu sayfaya güvenilmez.

## 1. Soruyu dinlemek (296 soru)

| | Konu | Gerçek mi, sanı mı | İkisi birden | Hiçbirini sormadığını fark etti | Ortanca süre |
|---|---|---|---|---|---|
| Kelime kuralı | 72,0 | 81,1 | 58,8 | 26,6 | – |
| Haiku, üründeki hâli | 92,6 | 96,6 | 89,5 | 78,1 | 665 ms |
| Açık model (Gemma 12B, bu bilgisayarda) | 97,6 | 96,3 | 93,9 | 96,9 | 576 ms |
| **Jev 1.16** | **99,3** | **98,0** | **97,3** | **98,4** | **168 ms** |

- **J1 tuttu, "daha iyi".** Haiku’dan farkı +7,8 puan [4,1 – 11,5], süresi dörtte bir.
- **J2 tuttu.** En az 0,8 emin olduğu sorular bütün soruların %91’i, orada %99,3 doğru.

**Sonradan baktık, kanıt sayılmaz** (`sonra.mts`): Jev’e verdiğimiz tarifler üründekilerden daha açıktı. Aynılarını Haiku’ya verince konu 92,6’dan 98,0’e çıktı, sanı 96,6’dan 92,2’ye düştü, ikisi birden 90,2 oldu. Konudaki farkın çoğu tariften, geri kalanı Jev’den geliyor.

## 2. İkinci dinleyici (80 konuşma, üçer okuma, günü hesaplanabilen 252 teslim okuması)

| | Doğru gün | Sordu | Yanlış gün | Söylediği günlerin yanlışı | Ortanca süre | Bir konuşmanın bedeli |
|---|---|---|---|---|---|---|
| Bugün canlıda olan | 101 | 89 | 62 | %38 | – | – |
| **Jev** | 114 | 115 | **23** | %17 | 0,17 sn | en çok $0,00007 |
| **Haiku, düşünerek** | 112 | 122 | **18** | %14 | 5,5 sn | $0,0007 |
| Haiku, düşünmeden | 36 | 189 | 27 | %43 | 0,8 sn | $0,00015 |

- **J3 tuttu.** Yanlış gün %63 azaldı: −15,5 puan [−22,2 – −9,7]. Doğru gün azalmadı: +5,2 [−1,2 – 11,7].
- **J4 tutmadı.** Doğru eksi yanlışta Jev ile düşünen Haiku arasında fark yok: −1,2 [−12,8 – 7,6]. Alıştırmada Jev öndeydi, saklı kümede bu kayboldu.

## C163 için ne demek?

Orada 32 günün 5’i yanlış çıkmış, sınır (%20) tutmuştu. Bu yeni konuşmalarda aynı okuyucu 252 günün 62’sinde (%25) yanıldı: **sınır burada tutmuyor.** Konuşmalar bilerek zor yazıldı (yarısı biten işler, iki teslime bölünen kişiler, tersten söylenen sıralar), gerçek konuşmanın hangisine benzediğini bilmiyoruz. Kötü ihtimali esas almak gerekir.

## Ne iddia edemeyiz

- Her şeyi yapay yardımcılar yazdı, cevap anahtarını da. Türkçeyi ana dili olan biri bakmadı.
- "Doğru gün", günde kaç saat çalıştığını söylemeyen herkese 4 saat konarak hesaplandı. Sayfa gerçekte bunu sorar.
- İkinci dinleyici hiç duyulmamış bir işi bulamaz, yalnız duyulan satıra itiraz eder ve kaçan sırayı ekler. Kalan yanlışların nedenine bakılmadı, çünkü saklı kümeyi açmadık.
- Denemede ikinci dinleyici bütün konuşmayı gördü. Üründe herkesin yalnız duyabileceği sözler var, orada biraz daha kötü olabilir.
- Açık model ikinci dinleyicide denenmedi: bu bilgisayarda cümle başına 2,5 saniye sürüyor.
- Jev’e bir önceki sürümle (1.14) yalnız alıştırmada bakıldı, biraz gerideydi.

## Jev’e ne gidiyor, ne biliyoruz?

Şirketin kendi sayfalarına göre (27 Aralık 2026): ağırlıkla ABD’de barınıyor, gönderilenle model eğitmiyor, ne kadar sakladığına dair belirli bir süre bulamadık, hiç saklamama yalnız özel anlaşmayla. Bu denemede yalnız uydurma sözler gitti. Bütün deneme Jev’de en çok 8 sent, Haiku’da yaklaşık 80 sent tuttu.

## Sırada ne var?

İkinci dinleyici ürüne girmeli. Düşünen Haiku ile yeni bir şirkete hiçbir şey gitmeden yapılabilir. Jev ile yapmak daha hızlı ve ucuz, soruyu dinlemede de kazandırır, ama anlatılanların üçüncü bir şirkete gitmesi demek: karar Artun’un.

## Ürüne girdi (C165)

Artun ikinci dinleyiciyi Haiku ile istedi. Üründe denemedekinden iki farkı var: her sözden sonra soruluyor (denemede bir kez, en sonda) ve herkes yalnız kendi duyabildiği sözlerle soruyor. `urun.mts` alıştırma konuşmalarını ürünün kendi koduyla baştan sona oynatır (24 konuşma, üçer okuma, 45 teslim):

| | Doğru gün | Sordu | Yanlış gün |
|---|---|---|---|
| İkinci dinleyici olmadan | 24 | 13 | 8 |
| Her sözden sonra, son cevap geçerli | 28 | 14 | 3 |
| Her sözden sonra, bir kez doğru bulunan ancak üst üste iki itirazla çıkar | **30** | **13** | **2** |

Üçüncü satırdaki kural bu konuşmalara bakılarak seçildi, yani bu tablo kanıt değil. Saklı konuşmalar bir kez okundu, yeniden okunmadı.
