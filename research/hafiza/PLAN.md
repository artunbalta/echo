# Anlatılanı bulmak: SQL ve kelime mi, Graphiti mi, ve soruyu kim anlasın?

27 Aralık 2026. Bu dosya ve kod, saklı günlükler koşulmadan önce kaydedildi. Saklı yazımlara (`sakli.json`) bakılmadı.

## Soru

"Forenod’a sor" bugün yazılarda harf arıyor ve zaman bilmiyor. Rehberin 10.2 bölümü, Graphiti’yi kendi kayıt defterimizle aynı veride karşılaştırmamızı istiyor. İki şeye karar vereceğiz:

1. Anlatılanı ne bulsun: bugünkü arama, kendi iki zamanlı defterimiz (`recall.ts`), yoksa Graphiti?
2. Sorunun ne hakkında olduğunu kim seçsin: kelime kuralı, anlam modeli, küçük açık model, yoksa okuyucu?

## Veri

Uydurma. 24 saklı günlük, her birinde on kişi ve yarım yıl. İnsanlar iş, şehir, okul, takım, sevgili, spor değiştiriyor; geziye gidiyor, eşya ödünç alıyor. Bazı şeylerin yanlış bilindiği sonradan öğreniliyor.
Yedi yazıdan birinde okuyucu hiçbir şey tutmamış oluyor. Olmayan işler, söylentiler ve sıradan günler araya karışıyor.
Cümleleri ve soruları, yöntemleri bilmeyen ayrı bir yapay yardımcı yazdı: ayar için bir takım, saklı için başka bir takım. İsimler ve yerler de ayrı. Türkçeyi ana dili olan biri okumadı.

Her soru bir ana ve bir bilgi gününe bakıyor: şimdi nasıl, martta nasıldı, martta ben nasıl sanıyordum, kim orada, ve hiç anlatılmamış olan.

## Kollar

| Kol | Ne yapıyor |
|---|---|
| bugun | Bugün canlıda olan: sorudaki kelimelerin kaçı yazıda geçiyor |
| yerel | `recall.ts`: iki zamanlı defter, kişi, konu, kelime kökü. Tarayıcıda çalışıyor |
| graf | graphiti-core 1.0.1, relate-db 1.0.1, multilingual-e5-small. Aynı satırlar, aynı iki zaman |
| grafKisi | Aynısı, kişi de söylenerek |
| grafKonu | Aynısı, kişi ve konu da söylenerek. Graphiti’ye verebildiğimiz en iyi hâl |

Graphiti’de dil modeli ve yeniden sıralama kapalı: bizim okuyucunun çıkardığı satırlar hazır veriliyor. Ağ kapalı.
Konuyu seçen dört kulak, hep aynı aramanın önünde: kelime kuralı; `anlam` (e5, ayar sorularına en yakın); `qwen4b` (Qwen3.5-4B, harfin olasılığı okunuyor, SemIf’in yöntemi); `gemma12b` (bu bilgisayardaki okuyucu, aynı yolla);
`haiku` (canlıdaki okuyucunun modeli, soruların hepsi bir arada verilerek). `kural>x`: kural açık bir kelime bulduysa kural, bulamadıysa x.

## Önceden verilen kararlar

- **K1.** Graphiti ancak şunların hepsi olursa ilerler: en iyi kolu `yerel`i ilk beşte en az 5 puan geçer **ya da** zaman çelişkili sorularda başa eski bilgi koymayı en az dörtte bir azaltır; başkasının kaydını hiç göstermez; ortanca 200 ms altında kalır. Olmazsa kendi defterimizde kalırız.
- **K2.** `yerel` ürüne ancak ilk sırada bugünküyü en az 10 puan geçerse ve aralığın altı sıfırın üstündeyse girer.
- **K3.** Kelime kuralının yerine ya da yanına başka bir kulak ancak ilk sırayı en az 5 puan artırır ve aralığın altı sıfırın üstünde olursa girer. Birden çoğu geçerse bilgisayarda çalışan önce gelir.
- Aralıklar günlükleri yeniden çekerek (4.000 kez), tek tek soruları değil.
- Saklı günlükler **bir kez** koşulur. Kural ondan sonra değişirse yeni sayı kanıt sayılmaz.

## Beklenen zayıflık

Kural ayar yarısında soruların %99’unun konusunu doğru buluyor çünkü ona bakılarak yazıldı. Saklı yarıda düşmesini bekliyoruz; ne kadar düştüğü asıl merak edilen.
