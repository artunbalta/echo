# O iş sonra ne oldu?

İnsan pazartesi "perşembe sınavım var" der, cuma günü ne olduğunu anlatır. Masa bunu duyuyor mu, olmamış bir şeyi oldu diye yazıyor mu, ertelenen işi doğru güne taşıyor mu? `research/gercek` sınavında gerileyen ölçünün devamı.

- `KURALLAR.md` kayıtların nasıl yazıldığı ve işaretlendiği (önce `kayit400/KURALLAR.md`, sonra `gercek/KURALLAR.md`)
- `PLAN.md` sınavdan önce bağlanan eşikler
- `RESULTS.md` ne çıktı
- `alistirma.json` alıştırma, 80 kayıt. Kapalı 200 kayıt depoda değil; özeti planda.
- `sonuc.json` kapalı yarının toplamları
- `dogrula.mjs` kayıtların biçimini denetler

Okutan ve puanlayan program `kayit400`ünkidir, iki sürümü `gercek/fark.mjs` karşılaştırır. Alıştırmayı yeniden koşmak, `apps/web` içinden:

```sh
node --import tsx ../../research/kayit400/olc.mts ../../research/sonuc/alistirma.json /tmp/o.json okuyucu
node --import tsx ../../research/kayit400/puan.mts ../../research/sonuc/alistirma.json /tmp/o.json --ayrinti
```
