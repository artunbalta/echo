# Dünyam'ın yeni motoru: geçmesi gerekenler

Yazıldığı an: 29 Aralık 2026, motor yazılmadan önce. Sayıların kaynağı ya kendi ölçümümüz ([SONUC.md](SONUC.md)) ya da `_local/research/dunya` içindeki altı literatür notu.

**Ne yapacak.** Bir insanın önündeki bir yılı hafta hafta, 10.000 kez yaşatacak. Anlattığı ucu açık şeyler kendi günlerinde bir yola gidecek. Anlatmadığı şeyler (yeni biri, iş, ev, sağlık, para, dışarıdaki değişimler) gerçek hayattaki sıklıklarıyla olacak. Ekranda ilk üç ay sahne sahne, on iki aya kadarı yalnız sayı olarak duracak.

**Ölçütler** (uydurma kişilerle, 10.000 dünya):

1. *Doğru çeviri.* Tarayıcıdaki motor, NLSY97'de sınanan Python motoruyla aynı kişi için aynı payları verir: her iş olayında 3 ve 12 ayda en çok 1,5 puan fark.
2. *Yeni insan.* 21-30 yaşındaki sıradan biri için iki ayda %25 (20-30 arası), bir yılda %75 (68-80 arası) dünyada hayatında kalan en az bir yeni kişi olur (Offer ve Fischer 2022'den).
3. *Sakin yıllar.* Kötü olaylar kümelenir: bağımsız çekilişe göre kötü olaysız yıl daha çok, iki ve daha çok kötü olaylı yıl da daha çok olur.
4. *Anlatılan.* Her ucu açık şeyin dünyalardaki payı, okuyucunun verdiği ihtimalden en çok 3 puan sapar.
5. *Gösterilen yirmi dünya.* Zor olmayan her olayın yirmideki payı ile on bindeki payı arasındaki ortalama fark 3 puanın altında (rastgele yirmi dünyada bunun iki katından çok olmalı).
6. *Hız.* 10.000 dünya masaüstünde bir saniyenin altında yaşanır.
7. *Çeşit.* Yirmi dünyanın hiçbiri ötekinin aynısı değil. Bir dünyada en az 6 ayrı sahne biçimi, yirmisinde toplam en az 14.
8. Kişinin kendi ölümü, adı bilinen birinin ölümü, intihar ve kendine zarar hiçbir metinde yok.

Bunlar motorun *kendi içinde* doğru olduğunu gösterir. Bir kişinin üç ayını ne kadar bildiği ancak gerçek kişiyle, zamanla görülür.

## Ne çıktı

29 Aralık 2026, motor bittikten sonra. Uydurma kişilerle, bu bilgisayarda. Sınamalar `apps/web/tests/yasanan.test.mts` içinde, her derlemede yeniden koşuyor.

| | Ölçüt | Sonuç | |
|---|---|---|---|
| 1 | Python motoruyla en çok 1,5 puan | en büyük fark 1,35 | tuttu, sınıra yakın |
| 2 | Yeni insan: iki ayda %20-30, bir yılda %68-80 | %26-29 ve %76-80 | tuttu |
| 3 | Kötü olaylar kümelenir | üç kişide kötü olaysız yıl %48,6 / 43,3 / 38,5, bağımsız olsaydı 45,6 / 39 / 33. İki ve daha çok: 16,6 / 22,1 / 27,2, bağımsız 15,3 / 20,8 / 26,5 | tuttu, ikincisinde az farkla |
| 4 | Anlatılanın payı okuyucununkinden en çok 3 puan sapar | en çok 0,5 | tuttu |
| 5 | Yirmi dünya on bini temsil eder, fark 3 puanın altında | 0,9-1,1; rastgele yirmide 3,5-4,2 | tuttu |
| 6 | 10.000 dünya bir saniyenin altında | 0,32-0,39 saniye | tuttu |
| 7 | İkisi aynı değil, dünya başına en az 6, toplam en az 14 sahne biçimi | en az 6, toplam 20-25 | tuttu |
| 8 | Yasak sözler hiçbir metinde yok | yok | tuttu |

**Hepsi ilk seferde tutmadı.** Ölçütler değişmedi, motor değişti:

- 1: ilk hali bir yılda 3,8 puan sapıyordu, çünkü bir haftada en çok bir olay oluyordu. Düzelince 2,2 kaldı, çünkü yeni bir ilişki birlikte yaşama süresini sıfırlıyordu.
- 5: ilk seçimde yirmi dünya on bini rastgele yirmiden yalnız 1,8-2,8 kat iyi temsil ediyordu.
- 7: anlatacak az şeyi olan ve günleri henüz yazılmamış kişide dünya başına 3-4 sahne biçimi vardı. Boş günler artık altı çeşit.
- Ölçütlerde olmayan, sahne sahne bakınca çıkan: 210 resimde biri duvarın içinde duruyordu ya da resimde kimse yoktu. İşini bırakan biri işte görünmeyi, eski patronundan zam almayı sürdürüyordu.

**Bilinmeyen.** Gerçek telefonda ne kadar sürdüğü ölçülmedi. Bilgisayar dört kat yavaşlatılınca hikâyeler 4, köy 8 saniyede geldi. Yeni insan, hastalık, masraf ve dışarıdaki değişimlerin oranı yayınlardan alındı, bazıları tahmin; NLSY sınavından geçen yalnız dokuz iş, okul, ev ve ilişki olayı. Gerçek bir insanın üç ayı ile daha hiç karşılaştırılmadı.
