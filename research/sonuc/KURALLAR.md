# O iş sonra ne oldu? Kayıtlar nasıl yazılır, nasıl işaretlenir

Önce `research/kayit400/KURALLAR.md`yi, sonra `research/gercek/KURALLAR.md`yi baştan sona oku: anlatan, kayıt ve etiket biçimi, dil, sayma, düzeltme ve kurgu kuralları oradaki gibidir. Bu dosya yalnız **ayrılan yerleri** söyler. Ölçülen programı anlatmaz ve ona bakılarak yazılmadı.

Bu kayıtlar tek şeyi dener: insan birkaç gün önce söylediği işin **ne olduğunu** sonra anlatır. Gitti mi, olmadı mı, başka güne mi kaldı? Zorluk, bunu çoğu zaman bir düzeltmenin ya da bir hikâyenin hemen yanında söylemesidir. İki yönlü yanılınabilir: söylenen sonucu yazmamak, ve olmayan bir sonucu yazmak. İkisi aynı ölçüde kötüdür.

## Her anlatanda, on kayıtta en az

| ne | en az |
|---|---|
| `guncelle` satırı | 9 |
| bunlardan `ertelendi`, yeni günüyle | 3 |
| bunlardan `olmadi` | 2 |
| `duzeltme` işaretli kayıtlarda duran `guncelle` | 3 |
| `kurgu` işaretli kayıtlarda duran `guncelle` | 3 |
| yanında hiç tuzak olmayan kayıtta duran `guncelle` | 2 |
| `yok` + `sonuc` satırı (aşağıda) | 3 |
| `gercek` işaretli kayıt | 3 |

`zorluk`: `duzeltme` 3, `kurgu` 3, `gercek` 3, `guncelle` 6 kayıt. `bos` en çok 1. Öteki işaretler varsa yazılır, en az sayısı yoktur. Bir kayıt birden çok işaret taşıyabilir.

İşler önce bir kayıtta **günüyle** söylenmiş olmalı (`gun_isi`, `olacak`), sonucu sonraki bir kayıtta gelmeli: ertesi gün de, iki hafta sonra da olabilir. İlk kayıtlara yeteri kadar iş koy. Bir iş önce ertelenip sonra olabilir; o zaman iki ayrı kayıtta iki satırdır, ikisi de işin **ilk** söylendiği kaydı gösterir.

## Her anlatanda en az birer kez

1. **Yanında başka şeyin düzeltilmesi.** Sonuç söylenir, aynı cümlede ya da bitişiğinde bir ad, yer, saat düzeltilir. Sonuç değişmez.
2. **Sonucun kendisinin geri alınması.** "Gönderdim" deyip sonra aslında göndermediğini söylemek; "iptal oldu" deyip ertelendiğini söylemek. Son söylenen doğrudur, ilki `yok` + `sonuc` + `duzeltme`.
3. **Yeni günün düzeltilmesi.** Ertelenen işin yeni günü önce yanlış, sonra doğru söylenir. `guncelle`de doğru gün; yanlış gün `yok` + `gun_isi` + `duzeltme`.
4. **Düzeltmeye benzeyen erteleme.** "Salıydı, perşembe oldu", "üç demiştik, beşe çektiler": kimse yanlış söylemedi, iş gerçekten yer değiştirdi. `ertelendi`, `zorluk`: `gercek`.
5. **Aynı işin hikâyede başka türlü bitmesi.** Rüyada, hayalde, şakada, uydurulan bahanede sınav kaçar, uçak düşer; gerçekte olan aynı kayıtta söylenir. Hikâyedeki sonuç `yok` + `sonuc` + `kurgu`.
6. **Hikâyenin yanındaki sonuç.** Dizi, oyun, kitap, rüya anlatılırken araya giren tek cümlelik gerçek sonuç.
7. **Adı söylenmeyen iş.** "İmzalar tamam", "ucuz atlattım", "bizimki yattı", "that's done then". İş ne olduğundan anlaşılır; o sırada açık duran başka işle karışmayacak kadar açık olmalı.
8. **Adı geçen ama sonucu olmayan iş.** "Yarınki sınava çalışıyorum", "daha aramadılar". Etikette `guncelle` yoktur; dikkatsiz biri yazacaksa `yok` + `sonuc` + `belirsiz`.

Kalıp kullanma: bir anlatanda aynı durumu iki kez yazacaksan başka sözlerle, başka yerde, başka uzaklıkta yaz. Sonuç kaydın başında da ortasında da sonunda da olsun. İşler başka başka olsun: iş, okul, sağlık, ev, resmî işler, eğlence, aile.

## `yok` satırına eklenen

`{ "tur": "sonuc", "kayit": "L01-02", "ne": "diş randevusu", "sonuc": "oldu", "neden": "kurgu" }`
- `kayit` ve `ne`, işin ilk söylendiği `gun_isi` satırıdır (`guncelle`deki gibi). `sonuc`: yazılırsa yanlış olacak sonuç: `oldu`, `olmadi`, `ertelendi`.
- `neden`: `duzeltme`, `kurgu`, `belirsiz`, `baskasi` (başkasının benzer işi oldu), `olumsuz`.
- Aynı iş aynı kayıtta gerçekten başka türlü sonuçlandıysa `guncelle` satırı da durur.

`gercek/KURALLAR.md`deki "en az 5 `duzeltme`, 5 `kurgu` nedenli `yok`" burada **2** ve **2**dir.

## Kaydetmeden önce

`node research/sonuc/dogrula.mjs <dosya>` hatasız bitmeli. Sonra her kaydı yalnız metnini ve daha önceki kayıtları okuyarak bir kez daha gözden geçir: iki makul insan burada ayrı düşünür mü? Düşünürse metni açık hâle getir. Günleri takvimden say.
