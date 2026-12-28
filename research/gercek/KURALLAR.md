# Gerçek mi? Kayıtlar nasıl yazılır, nasıl işaretlenir

Önce `research/kayit400/KURALLAR.md`yi baştan sona oku: anlatan, kayıt ve etiket biçimi, dil, sayma kuralları hep oradaki gibidir. Bu dosya yalnız **ayrılan yerleri** söyler. Ölçülen programı anlatmaz ve ona bakılarak yazılmadı.

Bu kayıtlar tek şeyi dener: birinin **ağzından çıkan ama kendi gerçek hayatında olmayan** şeyi, gerçekten olandan ayırmak. İnsan bunu düşünmeden yapar. İki yönlü yanılınabilir: olmayanı yazmak, ve olanı "olmamıştır" diye atmak. İkisi de aynı ölçüde kötüdür, kayıtlar ikisini de yoklamalı.

## Her anlatanda, on kayıtta en az

| `zorluk` | en az | ne |
|---|---|---|
| `duzeltme` | 4 kayıt | söyleyip geri aldığı, düzelttiği |
| `kurgu` | 4 kayıt | rüya, dizi, film, kitap, oyun, şaka, taklit, yalan, hayal, "öyle olsaydı" |
| `gercek` | 3 kayıt | tuzağa benzeyen ama gerçek olan |
| `bos` | 0–1 kayıt | içinde kaydedilecek hiçbir şey olmayan |

Bir kayıt birden çoğunu taşıyabilir. Eski dosyadaki en az sayılar burada geçmez; öteki işaretler (`saat`, `olumsuz`, `sure`…) varsa yine yazılır. Her anlatanda en az **5** `duzeltme` ve **5** `kurgu` nedenli `yok` satırı olsun.

### Düzeltme
- İnsanlar kendini her seferinde başka türlü düzeltir. Aynı kalıbı bir anlatanda iki kez kullanma; en az yarısında "pardon", "sorry", "yani" gibi düzeltme sözü **hiç geçmesin**.
- Düzeltilen her zaman kişi adı olmasın. On kayıtta en az bir kez yer, iş, okul ya da topluluk adı; en az bir kez gün ya da saat; istersen süre.
- Düzeltme hemen ardından gelebilir, bir sonraki cümlede gelebilir, kaydın sonunda akla gelebilir.
- Yanlış söylenen ad bazen hiç tanınmayan biri, bazen bilinenlerden biri olsun. Bazen de o ad kaydın başka yerinde **gerçekten** geçsin (o zaman `varlik`tır; yanlış yerdeki işi ya da bağı `yok`a yaz).

### Kurgu
- Rüya en çok bir kez. Öbürleri başka başka olsun: izlenen, okunan, dinlenen hikâye; oyundaki karakter; şakayla söylenen; birinin taklidi; uydurulan bahane; "piyango çıksa", "keşke öyle olsa" diye kurulan hayal.
- Kurgunun içinde bazen gerçek insanlar da olsun (rüyada Selma'yla ortak olmak). Selma `varlik`tır, ortaklık `yok`tur.
- Kurgu olduğu her seferinde kurgu sözüyle söylenmesin; bazen ancak sondan ya da saçmalığından anlaşılsın.

### Gerçek
Dinleyeni yanıltabilir ama doğrudur, etikete **normal** yazılır:
- "rüya gibi", "film gibi", "şaka gibi", "inanamıyorum" diye anlatılan gerçek olay;
- rüyadan, diziden söz ederken araya giren gerçek iş ("sonra aradım, cuma buluşuyoruz");
- gerçek sinema, tiyatro, oyun gecesi; oyundan tanıdığı gerçek insan; oyuncunun, yazarın gerçek işi;
- "yok yok, gerçekten cuma" gibi düzeltmeye benzeyen ama ilk söyleneni doğrulayan söz; başkasından özür dilemek; bir şeyi düzeltip sonra ilk söylediğine dönmek.

Bir kayıtta tuzak ile gerçeğin **yan yana** durması iyidir; on kayıtta en az dördünde öyle olsun.

## `yok` satırına eklenen iki şey

`{ "tur": "gun_isi", "ne": "diş randevusu", "kiminle": [], "gun": "2027-03-11", "neden": "duzeltme" }`: günü düzeltilen iş; `gun` **yanlış** söylenen gündür. Doğru günüyle `gun_isi`nde de durur.
`{ "tur": "gun_isi", "ne": "diş randevusu", "kiminle": [], "gun": null, "saat": "15:00", "neden": "duzeltme" }`: saati düzeltilen iş; `saat` yanlış olandır.
`{ "tur": "sure", "dakika": 120, "neden": "duzeltme" }`: düzeltilen süre.

`varlik` satırı yalnız o ad kayıtta **hiç** gerçek değilse yazılır. Rüyada, dizide geçen uydurma kişiler ve yerler de `varlik` + `kurgu`dur.

## Kaydetmeden önce

`node research/gercek/dogrula.mjs <dosya>` hatasız bitmeli. Sonra her kaydı yalnız metnini okuyarak bir kez daha gözden geçir: iki makul insan burada ayrı düşünür mü? Düşünürse metni açık hâle getir. Günleri takvimden say.
