# Beş yıl: anlattıkça tanıyor mu?

Yazıldığı an: 26 Aralık 2026, mühürlü hayatların hiçbiri koşturulmadan önce.

**Soru.** Biri ilk gün kendini uzun uzun anlatır, sonra beş yıl boyunca üç günde bir (bazen unutarak, bazen haftalarca ara vererek) günlük bırakırsa, panelin hafızası ona gerçekten daha uygun öneriler vermeye başlar mı? İnsanlar gelip gider, mekânlar kapanır, şehir değişirken dünyası doğru kalır mı?

**Kişi uydurma.** Gizli hayat `hidden.mts` içinde: neyin iyi geldiği, kimin yorduğu, neyi hep ertelediği. Asistan (`life.ts`) bu dosyayı hiç görmez, yalnız yazılanı görür. Günlükleri bilgisayardaki Gemma 4 12B yazar, aynı model başka bir istemle ve olay listesini görmeden okur.

**Neye karşı.** Aynı anda, aynı insana, dört öneri sorulur; yalnız sonuncusu söylenir.
1. *Genel*: ortalama insana iyi gelen altı şey, sırayla. Gerçek ortalamaları bilir.
2. *İlk gün*: aynı motor, yalnız tanıtım yazısı.
3. *Son 30 gün*: aynı motor, yalnız son ayın yazıları (bir sohbete yapıştırmak gibi).
4. *Hafıza*: ilk gün ve bütün yazılar.
Tavan: insanın içini görebilen birinin verebileceği en iyi öneri.

**Yerinde öneri** = yapılabilir (o kişi, o yer, o iş hâlâ var), kişi en az %40 ihtimalle yapar ve yaparsa kendini belirgin biçimde iyi hisseder (iki günlük keyfe en az 0,25 puan). **Yanlış öneri** = dünyada karşılığı kalmamış: ölmüş, küstüğü, başka şehirdeki kişi, kapanmış yer.

**Mühürlü koşu.** Yazılı hayat: tohum 1, bir kez. Yanında yazısız 100 hayat: tohum 201-300, okuma hataları deneme hayatlarında ölçülen oranda. Denemeler yalnız 101-160 ile yapıldı.

**Beklediğim (yazısız 100 hayat).** Sayılar 22 deneme hayatına bakılarak kondu (orada %72 ve %21).
0. Neyin ve kimin iyi geldiği konusundaki tahmini gerçekle ilişkisi ilk günden bir yıla belirgin artar; bir yıldan sonra 0,5'in üstünde kalır.
1. Hafıza ilk 60 günden sonra önerilerin en az %65'inde yerinde, genel öneri en çok %30.
2. Düzelme ilk aylarda olur. 2. yıldan 5. yıla kendiliğinden artmaz; hafızanın işi o noktadan sonra değişime yetişmektir.
3. Hafızanın yanlış önerisi her yıl %10'un altında; ilk günle yetinen 2. yıldan sonra %60'ın üstünde.
4. Uzun hafıza, son 30 günden 5. yılda en az %10 daha çok yerinde öneri verir. Vermezse uzun hafıza boşuna demektir ve bunu yazarım.
5. Asistanla yaşanan aynı hayat, asistansız yaşanandan ortalama en az 0,15 puan (1-5) daha keyifli.

**Söyleyemeyeceği şey.** Hayatı da motoru da aynı eller yazdı. Bu, düzeneğin baştan sona çalışıp çalışmadığını ve nerede kırıldığını gösterir; gerçek bir insanı tanıdığını göstermez. Onu ancak gerçek bir insanın günlüğü gösterir.

**Durdurulan ilk deneme.** Tohum 1 bir kez başlatıldı ve ilk aylarında durduruldu, çünkü sayan kısım "Pervaz kafe" ile "Pervaz"ı ayrı yer sanıp doğru öneriyi yanlış sayıyordu. Aynı arada iki okuma hatası düzeltildi: "havuz", "iş yeri" gibi genel sözler artık mekân adı sayılmıyor, tanıtımda geçen spor salonu iş yeri sanılmıyor. Öneriyi seçen kurallar değişmedi. Yüz hayat bu düzeltmeden önce koşuldu; onlarda adlar metinden okunmadığı için bu hatalar yoktu.

**Damga** (ikinci ve son başlatmadan önce, sha256):
- `hidden.mts` f6777d6f2c263359
- `play.mts` 844298f483bcbecf
- `voices.mts` 75e0be19b39f382a
- `sealed.mts` 1d186cf140e4f47e
- `crowd.mts` 6078d97ba51fcaf4
- `score.mts` 58cc495e1cf9fbcc
- `life.ts` c09b8be315b8ba5b
- `reading.ts` be11f7619c5da454

---

# İkinci tur: hareketlerinden öğrenmek ve sormak

Yazıldığı an: 26 Aralık 2026, birinci tur bittikten sonra, 301-400 arası hayatların hiçbiri koşturulmadan önce. Birinci turda eksik kalan iki şey: panel kişinin alışkanlığını yaptıklarından öğrenip sıradaki hareketini tahmin etmiyordu, yarım kalan şeyleri de hiç sormuyordu ("Umut'la küsmüştünüz, aranız nasıl?").

**Nasıl.** Her kişi ve her iş için ne sıklıkta geçtiği yalnız yazılanlardan sayılır ve yavaşça unutulur. Bundan sıradaki yazıda neyin geçeceği tahmin edilir. Biri kendi ritmine göre çok uzun susarsa, ya da anlatılıp yarım kalan bir şey varsa, haftada en çok bir soru sorulur. Cevap ya da cevapsızlık, bir dahaki sorunun ne kadar bekleyeceğini öğretir. Uydurma kişi kendi gizli hayatından cevap verir (`answers.mts`); beşte birinde cevap vermez.

**Tahmin nasıl sayılır.** Yapılabilecek bütün işler ve o an hayatında olan herkes tek bir listedir. O gün yazıda geçen bir şeyle geçmeyen bir şey yan yana konur: panel geçene daha yüksek ihtimal vermiş mi? %50 yazı turadır. Bu ölçü, hiç öneri verilmeyen hayatlarda alınır ki panel kendi önerdiğini tahmin etmiş olmasın.

**Yerinde soru.** Sorulan şeyin arkasında gerçekten bir şey var: küslük, ayrılık, hastalık sürüyor; o kişiyle gerçekten üç haftadır görüşülmemiş; keyif gerçekten düşmüş.

**Koşu.** Tohum 301-400, bir kez, ilk turdaki okuma hatalarıyla. Denemeler yalnız 101-130 ve tohum 1 ile yapıldı. Kerem (tohum 1) film için yeni motorla baştan yaşatılır; hayatı artık görülmüş olduğu için sayılara girmez.

**Beklediğim.**
6. Tahmin 5. yılda en az %78 isabetli, ilk 30 günden en az 10 puan yüksek, 1. yıldan da yüksek.
7. Yalnız ilk günü bilen 5. yılda %55'in altında. Yalnız son ayı bilen bütün günlükten en az 4 puan düşük.
8. Yılda 5-12 soru, en az %75'i yerinde.
9. Sormak önerileri belirgin değiştirmez: uyan öneri 2 puandan az oynar. Dünyanın doğru şehirde kalması artar.

**Damga** (sha256):
- `play.mts` b5855b433469a223
- `answers.mts` 9090a1409829bea3
- `rhythm.mts` 601fc3f0592f6fcd
- `sealed.mts` 06e10a85dd93a289
- `hidden.mts` f6777d6f2c263359
- `voices.mts` 75e0be19b39f382a
- `life.ts` 8b197fa6460a4d22
- `reading.ts` 6665dd2b0055a271

**Kerem'in üçüncü yaşayışı** (yazıldığı an: koşu sürerken, bitmeden önce). İkinci yaşayış bitince filmde bir okuma hatası görüldü: Kerem "Umut'la küstük, artık görüşmüyoruz" yazmış, okuyan model bunu "barıştı" diye okumuş; Levent'te de, soruya verdiği cevapta da aynısı. İki yaşayıştaki 599 yazıda küslüğü anlatanların hepsi ters okunmuştu. Bir de "istanbula geldim, kurtuluşta eve taşındım" cümlesinden şehir kaçmıştı. İkisi de artık yazının kendi sözlerine bakılarak düzeltiliyor (`reading.ts`, `square`); 599 yazının 14'ü değişti, 14'ü de gözle bakıldı, doğruydu. Ayrıca evlendiği kişi için "gideli 4 ay oldu, konuşuyor musunuz?" sorusu artık sorulmuyor (`life.ts`). Üç sonuç da RESULTS.md'de yan yana durur. Kerem hiçbir sayıya zaten girmiyordu.
- `life.ts` d7e47157b05f8a6d
- `reading.ts` 9a489f867bc1e8fa
