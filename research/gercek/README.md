# Gerçek mi?

Birinin ağzından çıkan ama kendi hayatında olmayan şey (rüya, dizi, şaka, söyleyip düzelttiği ad) masaya yazılıyor mu? 400 kayıtlık sınavın (`research/kayit400`) bulduğu açığın devamı.

- `KURALLAR.md` kayıtların nasıl yazıldığı ve işaretlendiği (önce `kayit400/KURALLAR.md`)
- `PLAN.md` sınavdan önce bağlanan eşikler
- `RESULTS.md` ne çıktı
- `alistirma.json` alıştırma, 100 kayıt. Kapalı 210 kayıt depoda değil; özeti planda.
- `sonuc.json` kapalı yarının toplamları
- `dogrula.mjs` kayıtların biçimini denetler, `fark.mjs` iki sürümü anlatan anlatan karşılaştırır

Okutan ve puanlayan program `kayit400`ünkidir. Alıştırmayı yeniden koşmak, `apps/web` içinden:

```sh
node --import tsx ../../research/kayit400/olc.mts ../../research/gercek/alistirma.json /tmp/o.json okuyucu
node --import tsx ../../research/kayit400/puan.mts ../../research/gercek/alistirma.json /tmp/o.json --ayrinti
```
