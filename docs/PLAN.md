# Forenod: yapım planı

19 Aralık 2026, 09:10. Kaynak: `docs/SPEC.md` (masaüstündeki şartnamenin aynısı). Bu plan önce yazıldı, yapım buna göre ilerledi. Sırada ne olduğu ve ne bittiği `docs/BUILD-LOG.md` içinde.

## Ne teslim edilecek

Tek komutla açılan, kendi bilgisayarında uçtan uca çalışan Forenod: site, oyun, kayıt, komut satırı aracı, Claude Code / Codex / Cursor bağlantıları, uzaktan MCP sunucusu, ödeme, haftalık rapor, açık kayıt kökü. Alan adı, npm, Stripe, e-posta gibi senin hesabını isteyen her şey kod olarak hazır, anahtar girilince açılır; anahtarsız halde yerel karşılığıyla çalışır.

## Nerede duruyor

ECHO'nun kendi klasörü. İlk yapım 19 Aralık sabahı ayrı bir klasörde oldu; aynı akşam ECHO'nun içine alındı, çünkü istenen baştan beri buydu. ECHO'nun eski sayfaları silinmedi, yan adreslere çekildi (bkz. [README](../README.md), "The village of ECHO").

| Klasör | İş |
|---|---|
| `packages/record` | Olay zinciri, mühür, günlük kök, doğrulayıcı (tarayıcıda da çalışır) |
| `packages/taxonomy` | Komutun ne olduğunu anlayan sınıflandırıcı, asla listesi, karartma |
| `packages/model` | Tahmin, teklif, geri alma, rapor, kişi farkı |
| `packages/game` | Sahne seçici, parametre kestirimi, sonuç |
| `packages/db` | Şema, göçler, satır düzeyinde yetki; yerelde kurulumsuz PGlite, canlıda Postgres |
| `packages/cli` | `forenod` komutu ve ajan kancaları, tek dosya ikili |
| `apps/api`, `apps/mcp` | REST ve MCP + OAuth; hem sitenin içinde hem ayrı sunucu olarak çalışır |
| `apps/web` | Site, oyun, pano |
| `plugins` | Claude Code eklentisi ve pazarı |
| `scenes` | ECHO'nun dört sahnesi ve 12 aile × 4 sahne |

## Sıra

1. **Kanca denemesi.** Gerçek Claude Code ve Codex ikilileri, sahte bir modelle, ayrı bir ev klasöründe. Reddedince hangi olay geliyor, etkileşimli oturum nasıl anlaşılıyor, kullanıcıya satır gösterilebiliyor mu. Bütün tasarım buna yaslanıyor.
2. **Çekirdek.** Kayıt, sınıflandırıcı, model, oyun. Her biri kendi testleriyle.
3. **Sunucu.** Veritabanı, REST, oturum, cihaz kodu, MCP ve OAuth, ödeme, günlük kök, zamanlanmış işler.
4. **Komut satırı ve bağlantılar.** Kurulum, geri alma, Claude Code, Codex, Cursor, eklenti.
5. **Site.** Açılış, film, oyun, pano, rapor, kayıt, ayarlar, ödeme, takım, doğrulama.
6. **Sınama.** Birim testleri, 200+ kötü niyetli komut, gerçek ikililerle uçtan uca, OAuth, telefon ve masaüstü görüntüleri, gecikme ölçümü.
7. **Sabah notu.** Türkçe, kısa: aç, oyna, bağla, dene.

## Görünüm

Bugünkü açılış sayfasının aynısı: beyaz zemin, tek siyah mürekkep, Helvetica, ince siyah çizgiler, yuvarlak köşe yok, gölge yok, renk yok, düz siyah figürler, kısa ve sessiz hareketler. Her ekran masaüstünde ve telefonda fotoğraflanıp bakılarak bitirilir.

## Şartnameye eklediklerim

| Fikir | Neden |
|---|---|
| **Prova** (`forenod rehearse`) | Kurallar gereği ilk otomatik onay en erken bir hafta sonra gelir. Prova, ayrı bir alıştırma klasöründe çıtayı düşürür; bütün döngüyü ilk gün on dakikada kendi ajanınla görürsün. Kayda ve doğruluğa karışmaz, asla listesi aynen geçerlidir. |
| **Canlı masa** | Ajan sorunca mühürlü zarf panoya düşer, sen cevaplayınca açılır. |
| **Geriye bakış** (`forenod lookback`) | Bilgisayardaki eski Claude Code oturumlarını yerelde okur: neye kaç kez evet dedin. Hiçbir şey dışarı çıkmaz, özerklik açmaz. |
| **Plan sorusu** (`forenod_plan`) | Ajan çok adımlı bir işi tek seferde sorar; Forenod hangi adımda durup sana sorması gerektiğini söyler. |
| **Geçmeyi dene** | Açılışta gerçek sınıflandırıcı: bir komut yaz, Forenod'un buna bir gün evet deyip diyemeyeceğini gör. |
| **Herkes doğrulasın** (`/verify`) | Dışa aktarılan kaydı tarayıcıda denetleyen, sunucuya bir şey yollamayan sayfa. |
| **Arkadaş düellosu** | Seni arkadaşın mı daha iyi biliyor, Forenod mu. |
| **Yeni film** | "It nods before you do." Aynı siyah beyaz elden. |

## Değişmeyen sınırlar

Forenod yalnız sabit tek bir "allow" çıktısı verir. Komutu değiştirmez, izin kuralı yazmaz, sunucudan gelen hiçbir şeyi çalıştırmaz, anlamadığı komuta asla evet demez, etkileşimli olduğu kesin olmayan oturumda asla onay vermez. Yetki yalnız sitede, taze oturumla, tek eylem türü için verilir.

## Senin yerine yapmayacaklarım

Alan adı almak, npm'e ya da GitHub'a yayınlamak, Stripe hesabı açmak, e-posta göndermek, gerçek `~/.claude/settings.json` dosyana dokunmak. Hepsinin hazır komutu sabah notunda.
