# Ne kadar ileri, ne kadar şey: plan

Yazıldığı an: 29 Aralık 2026, bu dosyadan hiçbir sonuca bakılmadan.

**Neden.** "Dünyam" bir insanın önündeki on bir ayı yalnız anlattıklarından yaşatıyor. Kurucu iki şey sordu: ne kadar ileriye bakmak doğru, ve anlatılmayan şeyler neden hiç olmuyor. Yayınlarda ay ay cevabı yok: bilinenler altı yıl, on yıl gibi uzun aralıklar.

**Kimde.** NLSY97: ABD'de 1980-84 doğumlu 8.984 gerçek kişi. İşi hafta hafta (hangi işyeri), kiminle yaşadığı ay ay, üniversitesi ay ay, taşınmaları ve çocukları ayıyla biliniyor. PUBID çift olanlarla kurulur ve denenir. Tek olanlar bir kez sayılır, plan bittikten sonra. Tek olanların on yıl sonraki hayatları daha önce `twenty` ve `crossroads` sınavlarında sayılmıştı; aylarına bakılmadı.

**Anlar.** Kişi başına yirmi ile otuz yaş arasında rastgele üç ay. Önündeki 60 ayı ve arkasındaki 24 ayı eksiksiz olanlar.

**Olaylar.** Yeni işe başlamak, işten çıkmak, işyeri değiştirmek, biriyle yaşamaya başlamak, ayrılmak, başka şehre taşınmak, çocuk, okula başlamak, okulun bitmesi ya da bırakılması.

## Dört soru

1. **Bilgi kaç ay dayanır?** h = 1, 2, 3, 6, 9, 12, 18, 24, 36, 48, 60 ay sonraki durum (çalışıyor mu, aynı işyerinde mi, biriyle yaşıyor mu, okuyor mu) ve tam o ayda olan olay. Üç bilen: *taban* (yaş ve cinsiyet), *bugün* (artı bugünkü durumu), *kişi* (artı geçmişi: ne kadar süredir, kaç kez değişti). Ölçü Brier becerisi: tabana göre hata ne kadar az.
2. **Kaç şey olur?** Bir, iki, üç, altı, on iki ay içinde yukarıdaki olaylardan en az birini yaşayanların payı, ve hiç söylemedikleri halde taşınanlar ("iki yıl içinde taşınmayı bekliyor musun" sorusuna hayır deyip taşınanlar).
3. **Biri ötekini getirir mi?** İşten çıkmaktan, ayrılmaktan, taşınmaktan sonraki altı ayda öteki olayların ihtimali kaç katına çıkıyor.
4. **On bin dünya doğru mu?** Aylık ihtimallerle her an için dünyalar kurulur. Dünyaların kaçında olduğu ile gerçekte kaç kişide olduğu karşılaştırılır (3, 6, 12 ay). 20, 100, 1.000 ve 10.000 dünya ayrı ayrı.

## Beklediğim (sınavdan önce, denemeye de bakmadan)

1. "Tam o ayda olan olay" için kişinin bilgisi 3. aydan sonra ilk aydakinin yarısının altına iner. "Durum" için daha yavaş: 12 ayda hâlâ yarıdan çok.
2. On iki ayda en az bir olay yaşayanlar %60'ın üstünde; üç ayda %25'in üstünde.
3. İşten çıkmak ayrılmayı ve taşınmayı en az 1,3 katına çıkarır.
4. Söylenen ile olan arası her olayda en çok 3 puan. 20 dünya ile 10.000 dünya arasında Brier farkı 1/20'ye yakın, 1.000 ile 10.000 arasında görünmez.

Sınav yarısı sayılmadan önce denemede öğrenilenler buraya eklenir, sonra dosya değişmez.

## Denemede öğrenilenler (sınavdan önce yazıldı, 29 Aralık 2026)

Deneme yarısında 4.192 kişi, 12.569 an. Bundan sonra dosya değişmez.

- **Beklediklerimden ikisi denemede tutmadı.** (1) Durum bilgisi 12. ayda ilk ayın yarısından çok kalır demiştim: yalnız biriyle yaşamakta öyle (0,95'ten 0,59'a), çalışmak, okumak ve aynı işyerinde kalmak yarının altına iniyor. (3) İşten çıkmak ayrılmayı da taşınmayı da artırmıyor (0,89 ve 1,01 kat). Olayların birbirini getirmesi genel olarak zayıf. En belirgini taşınmanın ardından: işyeri değişikliği 1,5 kat, yeniden taşınma 1,9 kat.
- Tam o ayda olan olayın bilgisi 1. ayda 0,128, 3. ayda 0,094, 6. ayda 0,057, 12. ayda 0,037. Yarıya inişi 3. ayda değil 6. ayda.
- "Taşınmayı bekliyor musun" sorusu 1998'den sonra bir yıl için sorulmuş. Yukarıda iki yıl yazmıştım, sayım bir yıla çevrildi. Taşınmak burada başka şehir, ilçe ya da eyalet demek.
- Dünya motoru: her ay dokuz olayın her biri için bir ihtimal (lojistik eğri: yaş, cinsiyet, iş, birliktelik, evlilik, okul, bunların ne kadardır sürdüğü, çocuk, okulun açılış ve kapanış ayları, son altı ayda olanlar). Ayarlar değişmeyecek.
- 1.000 dünya bütün anlarda, 10.000 dünya rastgele 800 anda sayılacak.

**Sınavda bakılacaklar:** (a) her olayda söylenen ile olan arası 3, 6 ve 12 ayda en çok 3 puan; (b) en az bir olay yaşayanların payında aradaki fark en çok 3 puan; (c) bilginin aylara göre inişi denemedekiyle aynı biçimde: 6. ayda ilk ayın yarısının altında; (d) 20 dünyanın becerisi 1.000 dünyanınkinden her olayda düşük; (e) 1.000 ile 10.000 dünya arasında Brier farkı 0,0005'in altında.
