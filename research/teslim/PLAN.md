# Şirketin konuşmasından teslim çıkarmak: kural mı, okuyucu mu?

27 Aralık 2026. Bu dosya ve kod, saklı yarı koşulmadan önce kaydedildi. Saklı yarıya (`sakli.json`) bakılmadı.

## Soru

Rehberin 10. aşaması, teslim gününü ve seçenekleri şirkete anlatılanlardan saymamızı istiyor. Hesabın kendisi ayrı sınandı (`KURALLAR.md`, `karsi.py`). Burada sorulan, hesaptan önceki adım: insanların kendi sözüyle anlattığı iş, süre, gün ve kişi doğru duyuluyor mu?

## Veri

Uydurma 72 şirket konuşması; her biri birkaç gün ve birkaç kişi. Yöntemi bilmeyen ayrı bir yapay yardımcı yazdı ve neyin kastedildiğini işaretledi. 24’ü ayar için (`alistirma.json`), 48’i saklı. Saklı yarıda 222 söz, 43 teslim, 82 iş var; 12 konuşmada teslimle ilgili hiçbir şey yok.
Saklı dosya bu depoda değil, çünkü içini okumadan yayımlamak istemiyoruz. Özeti: `116928d0345b5d33`.
Türkçeyi ana dili olan biri okumadı. İşaretler tek kişinin (yazanın) yorumu.

## Kollar

| Kol | Ne yapıyor |
|---|---|
| kural | Sayfadaki kelime kuralları. Şirket okumaya izin vermediyse yalnız bu var |
| okuyucu | Canlıdaki okuyucunun modeli (Haiku 5.5), her söz söylendiği anda bir kez okunuyor. Az önce söylenen dört sözü ve açık teslimleri de görüyor. Yalnız kelimeyi gösteriyor; günü ve dakikayı kural sayıyor |

## Ayar yarısında görülen

Kural 41 işin hiçbirini duymuyor: insanlar kuralların beklediği gibi konuşmuyor. Okuyucu ilk hâliyle 23’ünü, bağlam ve sekiz genel düzeltmeden sonra üç ayrı okumada 39, 40 ve 41’ini duydu. Aynı metin iki kez okununca sonuç biraz değişiyor.
Ayar yarısı düzeltmeler için kullanıldı, bu sayılar kanıt değil.

## Neye bakılacak

- İşlerin kaçı duyuldu; süresi ve kişisi doğru mu; fazladan ne uyduruldu.
- Asıl ölçü, gün: günde kaç saat ayırdığı söylenmemiş herkese 4 saat konunca, duyulandan çıkan gün, kastedilenden çıkan günle aynı mı? Üç sonuç var: aynı gün, "eksik" deyip sormak, yanlış gün. Yanlış gün en kötüsü.
- Teslimle ilgisi olmayan 12 konuşmada bir şey uyduruldu mu?

## Önceden verilen kararlar

- **K1.** Okuyucu ürüne ancak şunların hepsi olursa girer: işlerin en az %80’ini duyar; sürelerin en az %75’i doğru; yanlış gün %20’yi geçmez; boş konuşmaların en az 10’unda hiçbir şey uydurmaz. Olmazsa "daha iyi duyayım mı" satırı kaldırılır.
- **K2.** Kural tek başına işlerin yarısından azını duyarsa sayfa bunu söyler: izin yoksa yalnız açık söylenen duyulur.
- Saklı yarı **bir kez** okunur, yalnız toplamlar yazılır. Kural ondan sonra değişirse yeni sayı kanıt sayılmaz.

## Donan kod

| Dosya | sha256 (ilk 16) |
|---|---|
| `said.ts` | `065cace63cc7b8b4` |
| `deals.ts` | `40b803bbe8a439b9` |
| `work.ts` | `ca4c150483da2d1c` |
| `duyma.mts` | `02a3cbbbfb0cfbf7` |
