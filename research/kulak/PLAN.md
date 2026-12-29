# Yanlış duyulan adlar ve günler arası bağlar: kapalı sınav planı

29 Aralık 2026. Bu plan, kapalı on iki hayat çalıştırılmadan önce yazıldı.

## Soru

Biri hayatını üç ayrı günde sesle anlatınca harita, söylediği kişileri, okulları, işleri tek tek ve doğru adlarıyla tutuyor mu? Bir gün söyleneni öteki gün söylenene bağlıyor mu? Emin olmadığını soruyor mu?

Bunu gerçek kullanımda gördük: bir arkadaş iki adla iki kişi oldu, bir bölüm okuluna bağlanmadı, bir okul adı yanlış yazılı kaldı.

## Hayatlar

On sekiz uydurma anlatan, her biri üç günde anlatıyor. Kurallar `KURALLAR.md`de. Yazanlar ölçülen programı görmedi.

- **Alıştırma:** K01–K06, 18 anlatım, 154 ad, 121 bağ. Program buna bakılarak yazıldı ve düzeltildi, buradaki sayı kanıt değildir. sha256 `0891dea932f485ce…`
- **Kapalı:** S01–S12, 36 anlatım, 287 ad (102 kişi), 250 bağ, bunların 48'i ancak iki günden çıkıyor, 13 ayrı tutulması gereken çift. İçeriği okunmadı. Bir kez çalıştırılır, yalnız toplamları yazılır. sha256 `a584219ecf5e733e…`

## Ses

Metinleri bilgisayarın Türkçe sesi okur (Yelda), kendi bilgisayarındaki dinleyici yazar (whisper large-v3-turbo). Dinleyiciye, sayfanın yaptığı gibi, o ana kadar haritada duran adlar söylenir. Bu ses yabancı adları Türkçe okur ve dinleyici bazen bütün bir cümleyi atlar. Atlanan cümledeki ad hiçbir yolla bulunamaz, o yüzden yüz üzerinden yüz beklenmez.

Alıştırma sırasında bulundu: dinleyici "zamansız" ayarıyla çalışınca uzun anlatımda her yarım dakikanın sonunu atlıyordu (266 sözcüğün 225'i yazıldı). Ayar hem burada hem masada kaldırıldı; iki yol da yeni ayarla dinler.

## Yarışanlar

1. `eski`: her anlatım tek başına okunur (C177, canlıdaki).
2. `yeni`: ardından bütün harita bütün anlatılanla karşılaştırılır (C178).

İkisi de hem sesten hem yazıdan. Yazıdan olan, yeni yolun doğru olanı bozup bozmadığını gösterir.

## Eşikler

| # | ölçü | eşik | alıştırmada eski → yeni | tutmazsa |
|---|---|---|---|---|
| 1 | sesten: doğru adla duran | en az 80, eskiden en az 10 puan fazla | 72,7 → 90,3 | canlıya çıkmaz |
| 2 | sesten: kurulan bağ | en az 75, eskiden en az 20 puan fazla | 50,4 → 96,7 | canlıya çıkmaz |
| 3 | sesten: iki günden çıkan bağ | en az 60 | 0,0 → 100 | açık iş olarak yazılır |
| 4 | yazıdan: doğru adla duran | en az 95 ve eskiden az değil | 92,9 → 99,4 | adları kendi düzeltmez, sorar |
| 5 | yazıdan: iki günden çıkan bağ | en az 75 | 0,0 → 93,8 | açık iş |
| 6 | ayrı olup birleşen, ses ve yazı birlikte | 26'da en çok 1 | 14'te 1 → 14'te 0 | kişileri sormadan birleştirmez, hepsini sorar |
| 7 | sesten: fazladan duran kişi | eskiden fazla değil | 19,1 → 11,5 | açık iş |
| 8 | bir hayat için soru | ortalama en çok 3 | 1,2 | yalnız en önemlisi sorulur |
| 9 | bir bakışın bedeli | ortalama en çok 5 sent | 3 | günde bir kez bakar |

Program ve puanlayıcı bu planla aynı anda dondurulur; sonuç yazılana kadar değişmez. (Program, ölçen ve puanlayan altı dosyanın birlikte sha256 özeti: `af3337315885273c…`)

## Söylemeyeceğimiz

On iki uydurma hayat gerçek insan değildir. Bilgisayar sesi gerçek ses değildir. Bu sınav, hata kalmadığını göstermez; hangi hataların azaldığını gösterir.
