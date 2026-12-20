# Buradan başla

Her şey bu klasörde ve bu bilgisayarda çalışıyor. Hesap, anahtar, internet adresi gerekmiyor. Hiçbir şey yayınlanmadı, kimseye e-posta gitmedi.

**Ne bu?** Köye girersin. Kimse sana bir şey sormaz. Tarayıcındaki küçük bir sinir ağı saniyede on kez birazdan ne yapacağını tahmin eder, sonra ne yaptığına bakar. Yanıldıkça tek bir noktayı oynatır: o nokta sensin. Sonra o noktayla yankın senin gibi oynar, ajanın da iki yol arasında kalınca sana sormadan önce ona sorar.

## 1. Aç

Finder'da **`Forenod.command`** dosyasına çift tıkla. Eski hali açıksa kendiliğinden kapanır, yenisi açılır. Yeni hali kurulu bekliyor, birkaç saniye sürer. Tarayıcı kendiliğinden açılır: http://localhost:4747

Mac "açılamıyor" derse dosyaya sağ tıkla, Aç de. Terminalden istersen: `cd ~/Desktop/ECHO && npm start`. Kapatmak için o pencereyi kapat. Türkçe için sayfanın altındaki **Türkçe** düğmesi.

## 2. On dakikalık deneme

| | Yap | Çalışıyorsa |
|---|---|---|
| 1 | **Dünyaya gir**'e bas | Deniz kıyısında bir köy açılır. Köylüler kendi işinde |
| 2 | Çıkan kartta **İzlesin**'e bas | Köşede küçük bir işaret belirir. Sen evet demeden hiçbir şey kaydedilmez |
| 3 | Kendin gibi dolaş: yürü, koş (Shift), dur, bak, birine yaklaşıp konuş (T), bir şeyle uğraş (E) | İşaretin siyah yaprakları gideceğini sandığı yer, halka gittiğin yer. Birine ilk kez yazınca bir şey sorar: nasıl yazdığını da öğrensin mi (hızın ve duraklamaların, kelimelerin değil) |
| 4 | İşarete bas | Ağın kendisi, canlı loss, "Kime karşı" tablosu, noktanın nerede olduğu. Hepsi o anda senin hareketinle oynar |
| 5 | On dakika kadar gez | "Seni tanıyor" demek için en az on dakika ister ve şansla olamayacak kadar fark arar. Erken iddia etmez |
| 6 | **`O`** tuşuna bas | Yankın bedenini alır, senin gibi yürür. Herhangi bir hareket tuşu geri alır |
| 7 | Aynı panelde **yanımda yürüsün** | İkinci bir beden, senin noktanla yanında gezer |
| 8 | http://localhost:4747/me | Seni ne kadar tanıdığı, tek cümleyle. Oradan **Öğrendiğim yürüyüş**'e geç: kaydın, tepeden çizilmiş. Yalnız bu tarayıcıda durur; bakarsın, dosya olarak saklarsın ya da silersin |
| 9 | http://localhost:4747/which | On dakikadan sonra panelde düğmesi çıkar. İki yankı aynı yolu yürür, seni tanıyan biri bakar: hangisi sensin? Öbürü önce uydurma biridir. Bağlantıyı açan kendi yankısını onun yerine koyabilir; o zaman ikisi de gerçek kişidir ve yalnız o cevaplar sayılır |
| 10 | Yarın yeniden gir | Kaldığı yerden sürer. Dört saat ayrı kalınca yeni gün sayar: kim olduğunu tutar, dünkü halini bırakır |

Sana göre ayarlı olması zaman ister: ilk dakikalarda yankın "genel olarak insanlar" gibi yürür, oynadıkça sana benzer.

Bu klasörde köyün kendi canlı anahtarları duruyor (`apps/web/.env.local`). Burada oynarken bunlar kullanılır: köylülere söylediklerin modele, seçimlerin ve yürüyüşünü özetleyen birkaç sayı kendi veritabanına gider. Nasıl hareket ettiğinin kaydı gitmez. 5. bölümdeki masada hiçbiri kullanılmaz.

## 3. Ajanını bağla

Terminale iki satır:

```
npm i -g ~/Desktop/ECHO/release/forenod-0.1.0.tgz
forenod init --server http://localhost:4747
```

Tarayıcı açılır, bilgisayarını içeri alırsın. Her değişikliği önce gösterir, "evet" demeden yazmaz. MCP sunucusunu da ekleyeyim mi diye sorunca evet de. Daha önce bağladıysan yine `forenod init` de: yeni araçlar yeni izin istiyor. Geri almak için `forenod uninstall`.

Sonra VS Code'da boş bir klasör aç, **yeni** bir Claude Code konuşması başlat, şunu yapıştır:

```
/mcp__forenod__as_me Mahalledeki piknik için üç dosya hazırla: davet metni, alınacaklar listesi, görev dağılımı. 20 kişi, 2.000 lira, hava belirsiz. Kimseye bir şey gönderme.
```

- Ajan önce seni okur, sonra planı gösterir. İki yol arasında kalınca Forenod'a sorar: "bu kişi hangisini seçerdi?"
- Seni orada tanıyorsa senin yolundan gider. Tanımıyorsa ve iş küçükse kendi seçer, bunu söyler. Önemliyse ya da dönüşü yoksa durur, sana sorar.
- Akşam http://localhost:4747/app sayfasında **Sen ne yapardın?** düğmesine bas. Önce sen cevaplarsın, sonra önceden mühürlediği tahmin açılır. Seni en çok bu cevaplardan öğrenir.

Claude Code komutu tanımazsa http://localhost:4747/connect sayfasında işi yaz, **Ajanın için kopyala** de.

**Ajanınla nasıl çalıştığın.** `forenod rhythm on` dersen yalnız zamanları yazar: ne kadar sonra cevap verdiğin, nerede durdurduğun, neyi geri aldığın, neyi elle düzelttiğin. Kod yok, kelime yok, bu bilgisayardan çıkmaz. Birkaç gün sonra `forenod rhythm` ne gördüğünü söyler.

**Sen çalışırken yankın köyde.** http://localhost:4747/app/settings sayfasında "köy" bölümünden aç, köyü bir sekmede açık bırak ve ajanına "yankımı köye gönder" de. Sonra "ne yapmış?" diye sor: kısa bir liste getirir. "Eve dönsün" dersen döner.

## 4. Ajanın sana soruyor mu?

Claude Code artık otomatik modda açılıyor ve neredeyse hiç sormuyor. Soru yoksa öğrenecek bir şey de olmuyor. Üç yol var:

- **Manuel mod.** Claude Code'un altındaki mod düğmesinden "Manual" (terminalde Shift+Tab).
- **Otomatik modda kal, bazı şeyleri sordur.** http://localhost:4747/app/ask-first: "ana dala gönderirken sor" gibi. Forenod orada yalnız soru ekler, hiçbir soruyu kaldırmaz.
- **Arada bir geriye bak.** Ajanın sormadan birkaç iş yapınca panoda "Sormadığı sorular" çıkar.

Ajanının şimdiye kadar sormadan neler yaptığını görmek için: `forenod lookback`. Geçmişini bu bilgisayarda sayar, hiçbir yere göndermez. Bütün döngüyü dört evetle görmek için: `forenod rehearse`.

## 5. İlk on kişi

Bu, artık en önemli adım. Şimdiye kadar ölçülen her şey **uydurma yürüyüşçülerle** ölçüldü; gerçek tek bir kişi yok. Bunun için bir masa var: http://localhost:4747/ten

1. Bir arkadaşının adını yaz, **Otursun**'a bas, bilgisayarı ona çevir. Yirmi dakika canının istediği gibi dolaşır. Sol üstte süre görünür, dolunca oraya basar.
2. On iki saat sonra, en iyisi ertesi gün, aynı kişi yine oturur. Bu kez başka bir köy açılır. On kişi de iki gün de aynı şeyi kullansın: ya hep fare ya hep dokunmatik.
3. On kişinin iki günü de dolunca tek düğme çıkar: **Hangisi kimin, söyle**. Şansla onda bir tutar. **On kişiden beşi doğruysa geçti.** Sonra **Kontrol: günleri karıştır**'a da bas: herkese başkasının günü verilir, doğru sayısı bir civarına düşmeli. Geçmezse nokta henüz kişiyi bilmiyor demektir; o zaman gece çalışmasının da anlamı yok, önce orası düzelir.

Senin kendi oyununa dokunmaz: masa ayrı bir adreste durur, her oturan köye ilk kez gelmiş biri gibi girer. Hiçbir şey internete gitmez: bilgisayarında köyün canlı anahtarları dursa bile masada yok sayılır, köylüler kendi sözleriyle cevap verir. On kişi bitene kadar bu klasörde koda dokunma, çünkü program değişince kendini yeniden kurar ve onları ayıran şey sürüm farkı olabilir. O arada çalışman gerekirse masayı klasörün bir kopyasından aç. Sürüm yine de değişirse sonuç sayfası söyler; o zaman onu da baştan oynar.

Ne sayılacağı, kimin dışarıda kalacağı ve neyin başarısızlık olacağı kimse oynamadan yazıldı: [docs/paper/ANALYSIS-PLAN.md](docs/paper/ANALYSIS-PLAN.md). **Önce say, sonra eğit:** bu on kişiden biri ağı eğitirse sonuç bir şey göstermez. Sonuç sayfasındaki **Sayıları kaydet** dosyasını `docs/paper/human.json` olarak koyarsan makaledeki sekiz boşluk onunla dolar.

## 6. Yankılar gece çalışır

Siz oynamazken yankılar ekransız köylerde dolaşıp takılmadan gitmeyi öğrenir. Senin noktana ve ne istediğine dokunmaz, yalnız oraya nasıl gittiğini düzeltir. Sabah bir sınavdan geçer: hiç görmediği köylerde takılma yarıya inmeli ve yankı hâlâ aynı kişi sanılmalı. Geçemezse eski hali kalır, nedeni yazılır. 20 Aralık gecesi ilk kez çalıştı ve **geçemedi**: yankılar zaten saatte yalnız 7 saniye takılıyordu, en iyisi bunu 5’e indirdi, yarısı gerekiyordu. Sabah daha uzun bir sınava da girdi (360 yankı, 72 saat). Bu kez takılmayı yarıya indiren oldu, ama kendi sahibi sanılması yüzde 58’den 44’e düştü: rahat yürümenin bedelini benzerlikle ödüyor. O yüzden hiçbir şey değişmedi. Gerçek kişilerle 5. bölüm geçilmeden yeni bir gece çalıştırmanın anlamı yok. Nasıl çalıştırılacağı README'de, "Teach the network" başlığında.

## 7. Nereye bakmalı

| Ne | Nerede |
|---|---|
| Matematik, düz Türkçe | [docs/MATEMATIK.md](docs/MATEMATIK.md), tamamı ve ispatlar [docs/MATH.md](docs/MATH.md) |
| Makale: literatür, analiz planı, taslak | [docs/paper/](docs/paper/) |
| İş planı, ayda 50 bin dolara giden yol | `~/Desktop/forenod deneme/is-plani-2026-12-20/` |
| Neye neden karar verildi, ne eksik | [docs/DECISIONS.md](docs/DECISIONS.md) C116'dan sonrası, [docs/known-gaps.md](docs/known-gaps.md) sonu |
| Paylaşmak için 24 saniyelik film, Türkçe ve İngilizce, yatay ve dikey | `film/` klasöründe `walk-…` ile başlayan dört dosya. `npm run film:walk` yeniden yapar |
| Üç haftalık uydurma bir iş geçmişiyle dolu pano | `npm run demo`, http://localhost:4749 |
| Son Vapur oyunu | http://localhost:4747/play |
| ECHO'nun eski ana sayfası | http://localhost:4747/echo |
| 19 Aralık'tan önceki halin tamamı | `_local/forenod-oncesi-2026-12-19/` |

## 8. Yayına çıkmak için senin yapman gerekenler

Hiçbiri yapılmadı; senin hesabını, paranı ya da imzanı istiyor. Sırası: [docs/RUNBOOK.md](docs/RUNBOOK.md).

1. `forenod.com` alan adı, npm'de ve GitHub'da `forenod` adı (19 Aralık'ta ikisi de boştu).
2. Şirket, ICO ücreti, vize şartların ve volina ile fikri hak anlaşması.
3. Stripe hesabı. Managed Payments onayı zaman alabilir, erken başlat.
4. Avukat: koşullar, gizlilik, [docs/DPIA.md](docs/DPIA.md) ve US 10,940,393 B2 patenti (başka şirketin, oyundaki davranıştan kişi modeli üzerine). Para almadan önce sor.
5. Resend (e-posta), barındırma, bir Postgres ve odalar için bir sunucu.

**Dikkat:** echovirtualworld.com bu depodan yayınlanıyor. Bu hali `main`'e gönderirsen canlı site Forenod olur.

## 9. Hiç denenmemiş olanlar

- Gerçek bir insan. Yukarıdaki sayıların hepsi uydurma yürüyüşçülerden.
- Oyunun iş kararları hakkında bir şey söylediği. Mühürlü deneniyor, kimseye gösterilmiyor, hiçbir karara karışmıyor.
- Forenod'a Claude Code'un içinden, gerçek bir modelle bağlanmak. İlk deneyen sen olacaksın.
- Telefonda ve gerçek Safari'de uzun oyun. Safari'nin motorunda kısa bir gezinti sorunsuz geçti.
- Cursor, gerçek Stripe, Resend, GitHub girişi, Vercel ve gerçek Supabase.

Ne yapıldı, nerede belgeden bilerek ayrıldım: [docs/BUILD-LOG.md](docs/BUILD-LOG.md).
