# Mühürlü sınav: kurallar

29 Aralık 2026, ilk zarf kapanmadan önce yazıldı. Kural sürümü 1. Kod: `apps/web/src/app/(village)/dashboard/sealed.ts`, testler: `apps/web/tests/muhur.test.mts` (test adlarındaki numaralar aşağıdaki başlıklardır).

Soru: masanın bir kişi için söylediği ihtimaller, o kişiyi hiç tanımayan birinin söyleyeceğinden daha mı doğru?

## 1. Ne mühürlenir

- **Anlattığı, ucu açık olanlar.** Başka bir uca bağlı olmayan, en erken iki gün, en geç yüz gün sonra belli olacak olanlar. Her uç bir kez: sonradan ihtimal değişse de ilk söylenen sayılır.
- **Anlatmadığı şeyler.** Üç ayda bir, o üç ayda olma payı %3 ve üstü olan en çok on dört tür (yeni biri, yeni iş, masraf, hastalık…). Biri bitmeden yenisi kapanmaz. O ay zaten olmuş bir tür alınmaz.

## 2. Neye karşı ölçülür

- Ucu açık olanda: sayılmışsa o sayım (`bases.ts`); kendi kararıysa niyetlerin genel tutma payı; hiçbiri yoksa yarı yarıya.
- Anlatmadığında: yalnız ülkesi bilinen altı "boş" kişinin ağırlıklı ortalaması.

## 3. Ne kilitlenir

Kural sürümü, soru, evet ve hayırın ne demek olduğu, kapanma ve belli olma günü, bizim ihtimalimiz, taban ve otuz iki baytlık rastgele bir sayı. Hepsinin SHA-256 özeti o an alınır. "Mühürleri denetle" düğmesi özeti yeniden hesaplar.

Bunun kanıtlamadığı: dışarıdan bir zaman damgası yok. Özet kişinin kendi masasında durur; bizim sonradan değiştirmediğimizi gösterir, dışarıdan birine kapanma gününü kanıtlamaz.

## 4. Kişi ne görür

Zarfların yarısının konusu, açılana kadar yazmaz (özetin son hanesi seçer, biz değil). Görünenlere kişi kendi tahminini ekleyebilir; bu yanına yazılır, bizimkine karışmaz.

Bilinen bir eksik: anlatılan uçların ihtimali Dünyam'da da görünüyor. Bir kişi oradaki sayıyı görüp ona göre davranabilir. Anlatılmayanlarda bu yok; ikisi ayrı ayrı da sayılmalı.

## 5. Ne olduğunu kim söyler

Yalnız kişi. Anlattığı bir şeyden belliyse sorulmaz. Belli değilse günü geçince tek düğmeyle sorulur, bir hafta sonra bir kez daha. Üç aylık kart topluca sorulur: basılanlar oldu, "Bu kadar" denince kalanlar olmadı sayılır. Zor olanlar ayrı bir düğmenin ardındadır, kart geçilebilir. Takvim bir şeyin planlandığını gösterir, olduğunu göstermez; zarf açmaz.

## 6. Sayılmayanlar

- Bilinmiyor: otuz gün cevapsız kalan. Sessizlik "olmadı" sayılmaz.
- Söylemek istemedi.
- Geçersiz: kişi o şeyi kaldırdıysa ya da artık konu değilse.
- Dayandığı sayfa silinirse yazısı da silinir, yeri sayıda kalır.

Bu dördünün sayısı ekranda sonuçla birlikte yazar.

## 7. Puan

Brier: söylenen ihtimal ile olanın farkının karesi, ortalaması. Bizimki, taban, varsa kişinin kendi tahmini. Ayrıca %0-10, 10-30, 30-50, 50-70, 70-100 dilimlerinde söylenen ile olan pay.

## 8. Ne zaman ne denir

- 50 cevaptan önce: yalnız liste.
- 50'den sonra: dilimler.
- "Seni tanımayandan daha iyi biliyorum": ya 200 cevap, ya da bahis kesesi 20 katına çıkmışsa. Kese, her gün önceki günlere göre belirlenen payla bizimkine oynanan bir liradır; hiçbir şey bilmeyen biri bunu yirmi masadan birinden az kez başarır, ne zaman bakılırsa bakılsın.
- Taban bizden iyiyse o da aynı yerde, aynı açıklıkla yazar.

## 9. Bir kişi ve otuz kişi

Tek kişide üç ayda yaklaşık yirmi cevap çıkar: bir şey kanıtlamaz, kaba hatayı gösterir. İlk gerçek hüküm için otuz kişi, üç ay, kişi başı en az on cevap. O zaman bakılacak tek sayı baştan bellidir: kişi içinde ortalaması alınmış (taban − bizim) Brier farkı, kişiler üzerinden %95 aralığıyla. Aralık sıfırın üstünde değilse "bilmiyor" denir. Otuz kişinin verisi ancak ayrı bir izinle ve yalnız sayı olarak toplanır; bugün hiçbir masadan toplanmıyor.

## 10. Değişiklik

Kural değişirse sürüm artar, eski zarflar eski kuralla sayılır.
