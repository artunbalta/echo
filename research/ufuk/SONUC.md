# Ne kadar ileri, ne kadar şey: sonuç

29 Aralık 2026. Plan [PLAN.md](PLAN.md)'de. Sınav yarısı (tek PUBID, 4.226 kişi, 12.672 an) bir kez sayıldı.

## Beş ölçüt

| | Ölçüt | Sınavda | |
|---|---|---|---|
| a | Her olayda söylenen ile olan arası en çok 3 puan (3 ve 12 ay) | en büyük fark 1,1 puan (işyeri değiştirmek, 12 ay: %16,0 / %17,1) | tuttu |
| b | "En az bir olay" payında fark en çok 3 puan | 3 ay %27,9 / %27,0, 6 ay %45,0 / %42,8, 12 ay %65,3 / %62,6 | tuttu, son ikisi sınıra yakın ve hep fazla söylüyor |
| c | O aya ait bilgi 6. ayda ilk ayın yarısının altında | 0,138 → 0,053 | tuttu |
| d | 20 dünyanın becerisi 1.000 dünyanınkinden her olayda düşük | 9 olayın 9'unda, üç ayda 9'un 6'sında hiç bilmemekten kötü | tuttu |
| e | 1.000 ile 10.000 dünya arasında Brier farkı 0,0005'in altında | 0,00002 (3 ay), 0,00006 (12 ay) | tuttu |

## Dört sorunun cevabı

**1. Bilgi kaç ay dayanır.** Tam o ayda ne olacağını bilmek hızla eskiyor. İlk ayı 100 sayarsak: 2. ay 74, 3. ay 61, 6. ay 38, 9. ay 29, 12. ay 23, 36. ay 10. Yarısı dört beş ay sonra gitmiş oluyor. Durumun kendisi daha yavaş eskiyor (beceri, 1 / 3 / 6 / 12 ay):

| | 1 | 3 | 6 | 12 | 60 |
|---|---|---|---|---|---|
| çalışıyor mu | 0,77 | 0,56 | 0,42 | 0,33 | 0,17 |
| biriyle yaşıyor mu | 0,95 | 0,86 | 0,75 | 0,58 | 0,19 |
| okuyor mu | 0,90 | 0,74 | 0,56 | 0,38 | 0,03 |
| aynı işyerinde mi | 0,81 | 0,61 | 0,47 | 0,35 | 0,17 |

Kişinin iki yıllık geçmişini bilmek, yalnız bugünkü durumunu bilmenin üstüne az şey katıyor (çalışmakta 0,03-0,06, ötekilerde 0-0,04).

**2. Ne kadar şey olur.** Dokuz büyük olaydan en az biri: 1 ayda %11, 2 ayda %20, 3 ayda %27, 6 ayda %43, 12 ayda %63. Bir yılda %37'sine hiçbiri olmuyor, %37'sine iki ya da daha çoğu oluyor. "Bir yıl içinde taşınmayı bekliyor musun" sorusuna hayır diyenlerin %17'si taşınmış, evet diyenlerin %33'ü. Yani söylenen, ihtimali iki katına çıkarıyor ama hikâyeyi yazmıyor: evet diyenlerin üçte ikisi taşınmamış, taşınanların yarısından çoğu hayır demiş.

**3. Biri ötekini getirir mi.** Beklediğimden az. İşten çıkmak ayrılmayı (1,00 kat) ve taşınmayı (1,05 kat) artırmıyor: **beklentim yanlıştı**. En belirginleri: taşınmanın ardından işyeri değişikliği 1,5 kat ve yeniden taşınma 1,9 kat, yeni işe girdikten sonra işten çıkmak 1,6 kat, çocuktan sonra birlikte yaşamaya başlamak 1,7 kat.

**4. On bin dünya doğru mu.** Dünyaların kaçında olduğu, gerçek insanların kaçında olduğuyla tutuyor (a, b). Tek tek ihtimallerde 20 dünya bilinenin hepsini gürültüye çeviriyor, 100 dünya 12 ayda %92'sini, 3 ayda %84'ünü tutuyor (seyrek olaylarda çoğunu yine yitiriyor: üç ayda taşınmak 0,012'den 0,002'ye), 1.000 dünya neredeyse hepsini. 10.000 dünyanın buna kattığı yalnız ince ayar ve seyrek olaylar: bin dünyada bir olan bir şey 1.000 dünyanın üçte birinde hiç görünmez. Yaşanan hayatın kendisi (dokuz olaydan hangileri oldu) 3 ayda 20 dünyanın birinde %88, 12 ayda %69 ihtimalle var, 1.000 dünyanın birinde %99 ve %98.

## Denemeden önce yazılan beklentilerin durumu

1. "3. aydan sonra yarının altı": **tutmadı**, dört beş ay. "Durum 12 ayda yarıdan çok": yalnız biriyle yaşamakta tuttu.
2. Tuttu (%63 ve %27).
3. **Tutmadı.**
4. Tuttu.

## Ürün için anlamı

- Sahne sahne anlatmak üç ayla sınırlı. Üç aydan sonrası yalnız "kaç dünyada" diye söylenir, on iki aydan sonrası hiç.
- 10.000 dünya yaşatılır, ekranda durmak için onlardan seçilir.
- Üç ayda dünyaların dörtte birinden fazlasında dokuz büyük olaydan biri olmalı. Bunların ne kadarını kişinin önceden bildiğini bu veri söylemiyor.
- Aylık ihtimaller `hiz.json`'dan.
- Motorun kendisi ve geçtiği sekiz ölçüt: [URUN.md](URUN.md).

## Sınırlar

- ABD, 1980-84 doğumlu, 20-31 yaş, 2000-2015 yılları. Başka ülkede oranlar başka: ürün ülkenin kendi oranını bildiğinde onu kullanır, bilmediğinde bunun ödünç olduğunu bilir.
- "Taşınmak" başka şehir, ilçe ya da eyalete gitmek. Aynı şehirde ev değiştirmek sayılmadı.
- Hastalık, yeni arkadaş, dışarıdaki değişimler burada yok, onların oranı yayınlardan geliyor ve bu sınavdan geçmedi.
- Bu sınav dünyaların *oranlarının* doğru olduğunu gösterir, birinin üç ay sonrasını bilebildiğimizi değil. Bilinen az: üç ay içindeki olaylarda beceri 0,01 ile 0,18 arasında.
