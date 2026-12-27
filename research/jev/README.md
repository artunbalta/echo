# Jev denemesi (C164)

Plan ve önceden verilen kararlar: `PLAN.md`. Sonuç: `RESULTS.md`. Bütün insanlar, şirketler ve sözler uydurma; başka bir şey hiç gönderilmedi.

- `jev.py`: Jev’e soran tek yer. Anahtarı ortamdan okur, harcananı sayar, tavanı var. `kulak.py`: soru neyi istiyor? `dinle.py`: ikinci dinleyici.
- `haiku.mts`: aynı işler canlıdaki okuyucuyla. `acik.py`: aynı işler bu bilgisayardaki açık modelle. `kural.mts`: kelime kuralı.
- `urun.mts`: ürünün kendi ikinci dinleyicisi, yalnız alıştırma konuşmalarında (C165).
- `duyulan.mts`: duyulanı tek tek cümleye çevirir, itiraz edileni çıkarır, günü yeniden hesaplar. `gun-puan.py`, `kulak-puan.py`: sayılar ve aralıklar.

```sh
cd apps/web
export TYPESAFE_API_KEY=…            # yalnız bu pencerede
A=../../research/teslim/alistirma.json
node --conditions=react-server --import tsx ../../research/teslim/duyma.mts $A bulut /tmp/okuma.json
node --conditions=react-server --import tsx ../../research/jev/duyulan.mts kur $A /tmp/in.json /tmp/okuma.json
python3 ../../research/jev/dinle.py /tmp/in.json /tmp/jev.json
YAZ=/tmp/satir.json node --conditions=react-server --import tsx ../../research/jev/duyulan.mts puan $A - /tmp/jev.json /tmp/okuma.json
python3 ../../research/jev/gun-puan.py mend jev=/tmp/satir.json
```

Okumalar `kur` ve `puan`a aynı sırayla verilmeli: cevaplar sıraya bakarak eşleşir.

Saklı sorular ve konuşmalar bu depoda yok: içlerini okumadık, okumadığımızı yayımlamıyoruz. Jev’in cevaplarıyla hiçbir model eğitilmedi; şirketin koşulları da buna izin vermiyor.
