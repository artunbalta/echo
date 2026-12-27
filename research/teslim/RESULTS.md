# Teslim hesabı: sonuçlar

27 Aralık 2026. Bütün şirketler, insanlar ve cümleler uydurma. Planlar ve kod sınavlardan önce kaydedildi (`a9620a3`, `871a267`).

## Kısa cevap

1. **Hesap doğru.** Aynı kuralları okuyup ayrı yazılan ikinci program, rastgele 10.000 planda aynı günleri buldu.
2. **İnsanların nasıl konuştuğunu kelime kuralı duymuyor.** İki saklı yarıda 162 işin hiçbirini duyamadı. Okuyucu 154’ünü duydu.
3. **Okuyucu ilk sınavdan kaldı, ikincisinden geçti.** İlkinde yanlış gün payı %22 idi, sınır %20. Düzeltip yeni konuşmalarla sınadık: %16.

## Hesap

Rehberdeki iki tablo birebir çıkıyor (6, 7, 6 ve 7 gün; $1.060, 1.360, 1.280 ve 1.420).
İkinci programı (`karsi.py`, SimPy) yalnız `KURALLAR.md` dosyasını gören ayrı bir yapay yardımcı yazdı. Karşılaştırma bizim programda iki gerçek hata buldu: geriye iş kalmayan teslim "günü yok" görünüyordu ve kendi ekibiyle buluşan birinin saati eksiye düşüyordu. İkisi düzeldi, sonra 4.000 ve yeni sayılarla 6.000 plan aynı çıktı.

## Duyma

| | İlk saklı yarı: okuyucu | İkinci saklı yarı: **tek okuma (seçilen)** | İkinci: üç okuma | Kural, iki yarı |
|---|---|---|---|---|
| Duyulan iş | 77/82 | **77/80** | 75/80 | 0/162 |
| Doğru süre | 71/82 | **73/80** | 71/80 | 0/162 |
| Doğru kişi | 75/82 | **74/80** | 72/80 | 0/162 |
| Teslimin adı ve günü | 35/43 | **41/43** | 40/43 | 1/86 |
| Söylenmediği hâlde eklenen iş | 4 | **11** | 12 | 2 |
| Boş konuşmada bir şey uydurmadı | 10/12 | **12/12** | 12/12 | 21/24 |
| Aynı gün | 20/32 | **22/32** | 23/32 | 0/64 |
| "Eksik" deyip sordu | 5 | **5** | 6 | 64/64 |
| Yanlış gün | 7 | **5** | 3 | 0 |

"Aynı gün" satırları, günde kaç saat ayırdığını söylemeyen herkese 4 saat konarak sayıldı. Konuşmaların çoğunda bu söylenmemişti; gerçekte sayfa bunu sorar ve gün vermez.

- **K1** (okuyucu ürüne girsin mi): ilk sınavda hayır, ikincisinde evet.
- **K2**: izin yoksa yalnız açık söylenen teslim duyuluyor ve sayfa bunu söylüyor.
- **K3** (üç kez okutmak): yanlış günü 5’ten 3’e indirdi, istediğimiz fark en az 3 idi. Alınmadı, kodu silindi.

Bir sözü okumak yaklaşık 0,0001 dolar.

## Sınavdan sonra değişen

İkinci sınavdan sonra tek bir kural eklendi. Okuyucu "tabelalarını astık" sözünü bazen "teslim edildi", bazen "asma işi bitti" diye duyuyordu, ikincisinde teslim açık kalıyordu. Artık ikisi de teslimi kapatıyor. Bunu kendi denememizde gördük. Yukarıdaki sayılar bu kuraldan önceki kodun sayılarıdır, saklı yarılar yeniden koşulmadı.

**Puanlamada düzelttiğimiz bir yanlış.** Dışarıdan beklenen günler doğru cevap tarafında hep 1 gün sayılıyordu. İki tarafta da okunduğu günden sayılacak şekilde düzelttik (`level`) ve eski okumaları yeniden saydık, kimseye yeniden okutmadık. İkinci sınav aynı çıktı: 32 günün 22’si aynı, 5’i yanlış. Birinci sınavda yanlış gün 7’den 6’ya indi (o sayım kuralların bugünkü hâliyledir).

**Daha zor konuşmalarda tutmadı (C164).** Jev denemesi için yazılan 80 yeni ve daha zor konuşmada aynı okuyucu 252 günün 62’sinde (%25) yanıldı, sınır %20 idi. İkinci bir dinleyici bunu 18–23’e indiriyor. Ayrıntısı `research/jev/RESULTS.md` içinde.

## Bunlar ne demek değil

- **Gerçek bir şirketin gerçek teslimi yok.** Hesabın dediği günde gerçekten bitip bitmediği bilinmiyor. Bu yüzden sayfada yüzde ya da olasılık yok.
- Konuşmaları da, neyin kastedildiğini de yapay bir yardımcı yazdı. İki saklı yarıyı aynı yardımcı yazdı. Türkçeyi ana dili olan biri bakmadı.
- 32 teslim az. 5 yanlışın gerçek payı kabaca %7 ile %32 arasında olabilir.
- Her 6 teslimden birinde gün yanlış çıkabilir. Bu yüzden her teslimin yanında "Nasıl duydum?" var ve yanlışı tek basışla düzeltmeye başlanıyor.
- Fazladan iş duyduğu da oluyor: ikinci yarıda 11 kez. Çoğu zaman bu, gereksiz bir soru demek.

## Yeniden koşmak

    cd apps/web
    node --conditions=react-server --import tsx ../../research/teslim/duyma.mts ../../research/teslim/alistirma.json kural
    node --conditions=react-server --import tsx ../../research/teslim/duyma.mts ../../research/teslim/alistirma.json bulut okuma.json   # ANTHROPIC_API_KEY ister, bir iki sent

Saklı iki yarı bu depoda yok: içlerini okumadık, okumadığımızı yayımlamıyoruz. Özetleri iki planda yazıyor.
