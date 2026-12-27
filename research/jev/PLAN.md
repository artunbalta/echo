# Jev bize ne katar?

27 Aralık 2026. Saklı sorular ve konuşmalar koşulmadan önce kaydedildi. İçlerine bakılmadı.

Jev (TypeSafe) yazı yazmayan bir karar modeli: ona bir durum ve küçük sorular veriliyor, her cevabın yanında ne kadar olası olduğunu söylüyor. Bugün aynı işleri canlıda Haiku yapıyor. Üç şeye karar vereceğiz.

## 1. Soruyu dinlemek

"Forenod’a sor"a yazılan sorunun sekiz şeyden hangisini istediği (ya da hiçbirini) ve gerçeği mi, o zamanki sanıyı mı sorduğu.

- **Veri.** 296 yeni soru: sekiz şeyin her birinden 29, hiçbirini sormayan 64. Yöntemleri bilmeyen ayrı bir yapay yardımcı yazdı, bütün insanlar uydurma. Ayar için C162’nin eski ayar soruları ve bizim eklediğimiz 20 soru kullanıldı (188).
- **Kollar.** `kural` (kelime kuralı), `haiku` (üründeki sözlerle, tek tek), `jev` (1.16.0), `acik` (Gemma 4 12B, harfin olasılığı okunuyor; SemIf’in yöntemi, bu bilgisayarda).

## 2. İkinci dinleyici

C163’te şirketin konuşmasından çıkan 32 günün 5’i yanlıştı. Okuyucunun duyduğu her şey tek cümle hâline getiriliyor ("Harfleri kesme işini Baran yapacak") ve ikinci birine soruluyor: bu cümle söylenenlere göre doğru mu? Duyulmamış sıralar da soruluyor: "boyamaya, kesme bitmeden başlanamayacağı söylendi" gibi.
İtiraz edilen satır çıkarılıyor, kaçan sıra ekleniyor. Bir şey eksik kalırsa sayfa gün söylemez, sorar.

- **Veri.** 80 yeni konuşma, birbirini görmeyen iki yazardan kırkar tane. Her biri okuyucuya üç kez okutuluyor. Ayar için C163’ün 24 alıştırma konuşması ve yedi eski okuması kullanıldı.
- **Kollar.** `bugün` (ikinci dinleyici yok), `jev`, `haiku`, `haiku düşünerek`. Hepsine aynı cümleler gidiyor. Açık model burada yok: bu bilgisayarda cümle başına 2,5 saniye sürdü, saklı sınav bir buçuk saati geçerdi.
- **Eşik.** Jev’de 0,5; ayarlanmadı. Haiku’ya sekiz ayrı biçimde soruldu (düşünerek ve düşünmeden, yüzdeyle ve evet-hayırla, kısa ve açıklamalı talimatla), ayar yarısında en iyi çıkanı sınava giriyor: açıklamalı, yüzdeyle, düşünerek, eşik 0,3. Düşünmeden olanın eşiği 0,2.
- Günde kaç saat çalıştığını söylemeyen herkese C163’teki gibi 4 saat konuyor.

## Önceden verilen kararlar

- **J1.** Jev soruyu dinlemede Haiku’nun yerine **aday** olur, ancak: konu ile sanı birlikte doğru oranında Haiku’dan farkının %95 aralığının altı −4 puanın üstündeyse ve ortanca süresi Haiku’nunkinin yarısını geçmezse. Fark +3 ve aralık sıfırın üstündeyse "daha iyi" denir.
- **J2.** "Emin olduğu yerde bakmadan inan" ancak: en az 0,8 emin olduğu sorular bütün soruların en az %70’iyse ve orada ikisi birden en az %97 doğruysa.
- **J3.** Jev ikinci dinleyici olarak **aday** olur, ancak: yanlış gün en az üçte bir azalırsa, farkın aralığı sıfırın altındaysa ve doğru gün en çok 3 puan azalırsa.
- **J4.** Bu kazanç Jev’e aittir denir, ancak: (doğru gün − yanlış gün) farkında `haiku düşünerek`i aralığı sıfırın üstünde geçerse. Geçmezse "ikinci bir bakış iyi geliyor" denir, Jev’e bağlanmaz.
- Aralıklar soruları ve konuşmaları yeniden çekerek bulunur (4.000 kez); üç okuma aynı konuşmanın içinde kalır.
- Her saklı küme **bir kez** koşulur, yalnız toplamlar yazılır.
- **Aday olmak ürüne girmek değildir.** Jev’e giden söz üçüncü bir şirkete gider. Canlıya girmesi için ayrıca Artun’un evet demesi ve gizlilik sayfasının değişmesi gerekir. Bu denemede yalnız uydurma insanlar gönderilir.

## Beklenen zayıflık

Ayar yarısında kaçan günlerin çoğu, yanlış duyulan değil hiç duyulmayan şeylerdendi. "Bu mesajda listede olmayan bir şey var mı?" diye sormak denendi, çok fazla boş alarm verdi ve bırakıldı. Kaçan bir işi ya da izinli günü bu yol bulamaz.

## Ayar yarısında çıkanlar (kanıt değil)

Soruyu dinlemede konu ve sanı birlikte doğru: haiku 93,1; jev 94,1; açık model 96,8. İkinci dinleyicide 105 teslim okumasında yanlış gün: bugün 19, jev 4, haiku düşünerek 8, haiku 15; doğru gün: 63, 76, 67, 25.

## Donan kod ve veri

| Dosya | sha256 (ilk 16) |
|---|---|
| `research/jev/jev.py` | `ed7cb0647efdb9ac` |
| `research/jev/kulak.py` | `2fab4da0e3a38ad9` |
| `research/jev/dinle.py` | `a75d8331d83ad02d` |
| `research/jev/haiku.mts` | `4047e2269b068063` |
| `research/jev/acik.py` | `2a3d43c9f3071986` |
| `research/jev/kural.mts` | `9dfd8cdd391d4c21` |
| `research/jev/duyulan.mts` | `63d35bda98041645` |
| `research/jev/gun-puan.py` | `eb3731cef5d280f3` |
| `research/jev/kulak-puan.py` | `ec034b56d274f5ad` |
| `research/teslim/duyma.mts` | `da6797b7718853dc` |
| `apps/web/src/app/(village)/dashboard/deals.ts` | `44739ccc88d90d4a` |
| `apps/web/src/app/(village)/dashboard/said.ts` | `065cace63cc7b8b4` |
| `apps/web/src/app/api/dashboard/work.ts` | `e1ba7a04ba727fcf` |
| `apps/web/src/app/api/dashboard/heed.ts` | `48e5258df4a7ec81` |
| `_local/research/jev/sorular.json` | `847a24cbf7094596` |
| `_local/research/jev/konusmalar.json` | `4874f3fe9787a1af` |
