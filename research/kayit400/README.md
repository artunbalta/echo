# 400 kısa kayıt

Masa, birkaç cümlelik bir anlatıdan ne anlıyor? 40 uydurma anlatan, 400 kayıt, yanında doğru cevapları. Rehberin 8. bölümü.

- `KURALLAR.md` kayıtların nasıl yazıldığı ve işaretlendiği
- `PLAN.md` sınavdan önce bağlanan eşikler
- `RESULTS.md` ne çıktı
- `alistirma.json` alıştırma yarısı, 120 kayıt. Kapalı 280 kayıt depoda değil; özeti planda.
- `sonuc.json` kapalı yarının toplamları (kayıtların içeriği yok)

## Yeniden koşmak (alıştırma yarısı)

`apps/web` içinden. Okuyucu için `ANTHROPIC_API_KEY` gerekir; kurallar için gerekmez.

```sh
node --import tsx ../../research/kayit400/olc.mts ../../research/kayit400/alistirma.json /tmp/o.json okuyucu
node --import tsx ../../research/kayit400/puan.mts ../../research/kayit400/alistirma.json /tmp/o.json --ayrinti
```

Bütün alıştırma 5 dakika ve 0,45 dolar tutar. `okuyucu` yerine `kural` yazılırsa modelsiz çalışır.

Ses, yalnız Mac'te ve bu bilgisayarın içinde (numpy ve whisper.cpp gerekir):

```sh
python3 research/kayit400/oku.py research/kayit400/alistirma.json /tmp/ses
python3 research/kayit400/dinle.py research/kayit400/alistirma.json /tmp/ses/temiz /tmp/o.json /tmp/duyulan.json tr
cd apps/web && node --import tsx ../../research/kayit400/sespuan.mts ../../research/kayit400/alistirma.json /tmp/duyulan.json
```

Kapalı yarı kanıt olarak bir kez kullanıldı; yeni bir iddia için yeni kayıt gerekir.
