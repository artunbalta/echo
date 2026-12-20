# Buradan başla

ECHO klasörü artık Forenod. Her şey bu klasörde ve bu bilgisayarda çalışıyor; hesap, anahtar, internet adresi gerekmiyor. Hiçbir şey yayınlanmadı, commitlenmedi, kimseye e-posta gitmedi.

ECHO'dan hiçbir şey silinmedi, ana yoldan çekildi:

| Ne | Şimdi nerede |
|---|---|
| ECHO'nun ana sayfası | http://localhost:4747/echo |
| Dört seçimli eski vapur | http://localhost:4747/echo/first |
| Köy, parseller, odalar, `/bench`, `/audit` | eski adreslerinde, örneğin http://localhost:4747/village (bu bilgisayarda süre sınırı yok) |
| Değişiklikten önceki halin tamamı | `_local/forenod-oncesi-2026-12-19/` |

## 1. Aç

Finder'da **`Forenod.command`** dosyasına çift tıkla. Tarayıcın kendiliğinden açılır: http://localhost:4747

Mac "açılamıyor" derse dosyaya sağ tıkla, Aç de. Terminalden istersen: `cd ~/Desktop/ECHO && npm start`. Kapatmak için o pencereyi kapat.

## Çalışıyor mu? Baştan sona kısa deneme

Her satırın sağında ne görmen gerektiği yazıyor. Forenod penceresini açık bırak; kapatırsan ajanın soramaz.

| | Yap | Çalışıyorsa |
|---|---|---|
| 1 | `Forenod.command` dosyasına çift tıkla | Tarayıcı açılır. Türkçe için sayfanın en altındaki **Türkçe** düğmesi |
| 2 | **Oyna**'ya bas. Okuyarak ve kendin gibi cevapla: okunmadan basılan cevaplar az sayılır | Sonunda seni anlatan birkaç cümle ve noktanın haritası |
| 3 | Aynı sayfada e-postanı yaz, çıkan **Bağlantıyı aç** düğmesine bas | "Ajanını bağla" sayfası |
| 4 | Oradaki iki komutu Terminal'de çalıştır. Kodu tarayıcıda onayla, sorulara evet de | Terminalde "Bitti.", `forenod doctor` yazınca "Her şey yolunda." |
| 5 | VS Code'da boş bir klasör aç, **yeni** bir Claude Code konuşması başlat, aşağıdaki satırı yapıştır | Ajan `forenod_profile`, `forenod_plan` ve `forenod_decide` araçlarını kullanır. İzin isterse ver |
| 6 | http://localhost:4747/app sayfasını aç | "Ajanın kendi başına üç karar verdi" gibi bir kutu. Seni tanıdıkça "senin yerine" demeye başlar |
| 7 | **Sen ne yapardın?** düğmesine bas, cevapla | Her cevaptan sonra önceden mühürlediği tahmin: bildim ya da beni şaşırttın |
| 8 | Aynı konuşmaya "Aynı kararları Forenod'a bir daha sor. Benim başka yoldan gideceğim yerleri dosyalarda değiştir." yaz | Bu kez tahmin etmez, senin 7. adımdaki cevaplarını söyler; sen başka yoldan gittiysen dosyayı ona göre değiştirir |

Yapıştıracağın satır:

```
/mcp__forenod__as_me Mahalledeki piknik için üç dosya hazırla: davet metni, alınacaklar listesi, görev dağılımı. 20 kişi, 2.000 lira, hava belirsiz. Kimseye bir şey gönderme.
```

Claude Code komutu tanımazsa http://localhost:4747/connect sayfasında işi yaz ve **Ajanın için kopyala** düğmesini kullan; aynı işi görür. Ajan hiç sormadan bitirirse ona "iki yol arasında kaldığın yerleri forenod_decide'a sor" de.

## Nasıl işliyor

1. **Oynarsın.** Forenod seni yalnız buradan tanır: nasıl karar verdiğini, nasıl konuştuğunu, ne kadar atıldığını, üstüne gelinince ne yaptığını, kime yardım ettiğini.
2. **Ajanını bağlarsın.** Bir kez, iki komut.
3. **İşi verirsin:** "Bunu benim yapacağım gibi yap." Ajan seni okur. İki yoldan birini seçmesi gereken yerde "bu kişi ne yapardı?" diye sorar. Seni orada tanıyorsa senin yapacağını yapar. Tanımıyorsa ama iş küçükse kendi seçer ve bunu söyler. Önemliyse ya da dönüşü yoksa durur, sana sorar.
4. **Akşam bir dakika.** "Ajanın bugün senin yerine dört karar verdi. Sen ne yapardın?" Cevapların onu düzeltir.
5. **Oynadıkça ve çalıştıkça** daha iyi bilir.

**Sen orada bir noktasın.** Herkes aynı yerden başlar, her seçim noktanı biraz iter, her biri kendi yönüne. Yönlerin sayısı sabit değil, sonu da yok: yeni bir sebep yeni bir yön açar. Bir şeyin sende ne kadar ağır bastığı duruma göre değişir; vakit varken başka, zaman darken başka. Tamamı, gerçek insanlarla yapılan sınaması ve sınırlarıyla: [docs/MODEL.md](docs/MODEL.md).

## 2. Önce oyna

Ana sayfada siyah **Play** düğmesine bas. Son Vapur açılır: senin dört sahnen yerinde duruyor (17:20 limonlar, 17:38 son düdük, 17:41 sağanak, 18:16 karşı kıyı), aralarına sana göre seçilen yenileri giriyor. On iki ile on altı seçim sürer. Bazı sahnelerde aynı soru tek bir şeyi değişmiş olarak yine gelir ("peki patronun bakıyor olsa?"); konuşmalı sahnelerde kendi sözünü de yazabilirsin, ajan senin gibi yazmayı oradan öğrenir. Sonunda noktanın haritası çıkar: sürgüyü geri çekersen hangi cevabın seni nereye ittiğini görürsün. Oradan arkadaşına meydan okuyabilirsin: aynı telefonda ya da bağlantıyla. "Save my record" yazan yere e-postanı yaz. Bu bilgisayardan e-posta gitmez; giriş bağlantısı aynı yerde belirir, ona bas. Gönderilecek bütün mektuplar http://localhost:4747/outbox sayfasında durur. Hakkında bildiği her şey, hangi seçiminden çıkardığıyla birlikte http://localhost:4747/me sayfasında; "Beş seçim daha" düğmesi de orada.

Site İngilizce açılır. Her sayfanın en altındaki **Türkçe** düğmesi dili değiştirir.

## 3. Ajanını bağla

Terminale iki satır:

```
npm i -g ~/Desktop/ECHO/release/forenod-0.1.0.tgz
forenod init --server http://localhost:4747
```

Tarayıcı açılır, bilgisayarını içeri alırsın. Sonra her değişikliği önce gösterir, "evet" demeden yazmaz. MCP sunucusunu da ekleyeyim mi ve tarayıcıda giriş yapılsın mı diye sorar; ikisine de evet de. VS Code'daki Claude Code da aynı ayarları kullanır; açık konuşmalar değil, yeni açtıkların görür.

Geri almak için: `forenod uninstall`. Eklediği her satır çıkar, ayar dosyanın geri kalanına dokunmaz.

## 4. Önemli: ajanın sana soruyor mu?

Claude Code artık **otomatik modda** açılıyor ve neredeyse hiç sormuyor. Bu bilgisayardaki 40 oturumunda ajanın 81 binden fazla iş yapmış, senden yalnız 25 kez izin istemiş, sen hiç hayır dememişsin. Soru yoksa Forenod'un öğreneceği bir şey de olmuyor. Üç yol var:

- **Manuel mod.** VS Code'da Claude Code'un altındaki mod düğmesinden "Manual" seç (terminalde Shift+Tab). Ajan sorar, sen cevaplarsın, Forenod öğrenir.
- **Otomatik modda kal, bazı şeyleri sordur.** http://localhost:4747/app/ask-first sayfasında seç: "ana dala gönderirken sor", "dosya silerken sor" gibi. Forenod orada yalnız soru ekler, hiçbir soruyu kaldırmaz. Hiç sormadığı modda da çalışıyor.
- **Arada bir geriye bak.** Ajanın bağlandıktan sonra sormadan birkaç iş yapınca panoda "Sormadığı sorular" çıkar. Yaptığı en fazla yedi iş, sanki sormuş gibi önüne gelir: "Bazı dosyaları sileyim mi?" Sen "evet derdim", "hayır derdim" ya da "sorulmasını isterdim" dersin; Forenod cevabını önceden mühürlemiştir. Sonunda tek düğmeyle, bundan sonra sormasını istediklerini seçmiş olursun.

Ajanının şimdiye kadar sana sormadan neler yaptığını görmek istersen:

```
forenod lookback
```

Claude Code'un bu bilgisayarda tuttuğu geçmişi okur ve sayar; seninki on beş, yirmi saniye sürüyor. Sonunda "tek bir resim olarak göstereyim mi?" diye sorar, evet de: yaptığı her iş siyah bir nokta, sana sorduğu anlar beyaz. Resmi kaydedip paylaşabilirsin. Geçmişin hiçbir yere gönderilmez; resim de kendi tarayıcında, yalnız sayılardan çizilir.

## 5. Bütün döngüyü birkaç dakikada gör

```
forenod rehearse
```

Küçük bir prova klasörü açar ve sana ne yapacağını söyler. Orada dört evet yetiyor: ajan testleri çalıştırmak ister, Forenod tahminini mühürler, sen evet dersin, zarf açılır, dördüncüden sonra "bunu sormadan yapayım mı?" diye sorar. Sitede izin verirsin, beşinci seferde senin yerine baş sallar. Prova gerçek kaydına karışmaz.

Yanında http://localhost:4747/app açık olsun; her soru orada canlı düşer. Terminalde aynısı: `forenod watch`.

## 6. Bir projede senin gibi çalışsın

Ajanı bağlarken MCP sunucusuna ve girişe evet dediysen başka kuruluma gerek yok (girişi atladıysan Claude Code'da `/mcp` yaz, forenod'u seç). Kendi projenin klasöründe yeni bir Claude Code konuşması aç, `/mcp__forenod__as_me` yaz ve yanına işi söyle. VS Code'un listesinde aynı komut `forenod:as_me (MCP)` diye görünür. Ya da http://localhost:4747/connect sayfasında işi yaz, cümleyi kopyala, ajanına yapıştır.

Bundan sonra olanlar:

- Ajan önce seni anlatan satırları okur, sonra planı gösterir.
- İki yol arasında kaldığında Forenod'a sorar. Forenod eminse ajan senin yolundan gider. Az farkla eminse yine gider ve kesin olmadığını not düşer.
- Seni orada tanımıyorsa ve birkaç dakikada değişecek bir şeyse, ajan seni durdurmaz: kendi seçer, kendi seçtiğini söyler. Daha önemliyse sana sorar.
- Yalnız hâlâ değiştirilebilen şeylerde seçer: taslak, plan, liste, dosya, kod. Hemen birine giden, para harcayan ya da geri alınamayan her şeyi sana bırakır.
- Senin yerine en fazla yedi seçim yapar; sen onlara bakmadan sekizinciyi yapmaz.
- Akşam http://localhost:4747/app sayfasında "Ajanın senin yerine …" ya da "Ajanın kendi başına …" diye bir kutu çıkar. Önce sen ne yapardın, onu söylersin; ajanın seçtiğini ondan sonra görürsün. Aynı tür karar tekrar geldikçe emin olma payı artar: uydurma kişilerle denemede ilk seferde %50, beşincide %73, onuncuda %82.

İlk zamanlar çoğunu kendi seçer, çünkü seni daha tanımıyor; akşam verdiğin cevaplar geldikçe "senin yerine" seçtikleri artar. Uydurma kişilerle denemede, ilk oyundan sonra iki yollu kararların ancak altıda birinde bir şey söyleyebildi; otuz seçim daha oynayınca üçte birine yakınında. Bu cevaplar hiçbir zaman izin yerine geçmez: "testleri sormadan çalıştır" gibi izinler yalnız senin kendi evetlerinden doğar.

## 7. MCP'nin gerisini dene

Yeni bir Claude Code oturumu aç ve şunları sırayla yapıştır.

Bir siteye girmek:

> example.com'u aç ve ne işe yaradığını tek satırda söyle. Normalde bana soracağın her şeyden önce Forenod'a danış.

Bir iş zinciri:

> Bunu Forenod'la planla, sonra yap: news.ycombinator.com'daki başlıkları oku, ilk üçünü titles.md dosyasına yaz ve commit'le. Push etme.

Daha uzun bir zincir, bir deneme projesinde:

> Forenod'la planla: paketleri güncelle, testleri çalıştır, commit'le, main'e gönder, yayına al. Bana önce planı ve nerede duracağını göster.

Ajan her adım için mühürlü bir tahmin alır, nerede durup sana soracağını öğrenir, sonra cevabını geri bildirir. Forenod burada yalnız fikir söyler; hiçbir zaman izin vermez.

## 8. Dolu bir pano görmek istersen

```
npm run demo
```

http://localhost:4749 adresinde üç haftalık uydurma bir iş geçmişi açılır; içinde oynamış bir kişi, haritası ve ajanının onun yerine verdiği kararlar da var. Her sayfanın üstünde örnek olduğu yazar, senin verine dokunmaz.

## 9. Başka ne var

| Ne | Nerede |
|---|---|
| Film, dört video dosyası (yatay ve dikey, İngilizce ve Türkçe) | `film/` |
| Kaydını bağımsız denetlemek | `forenod export`, sonra http://localhost:4747/verify |
| 30 günlük mühürlü deneme | Ayarlar'da "Mühürlü pilot", bitince `npm run pilot` |
| Nasıl çalıştığını CLAUDE.md'ye yazdırmak | `forenod profile --write` |
| Her şeyi durdurmak | `forenod pause`, ya da panodaki "Durdur" |

## 10. Yayına çıkmak için senin yapman gerekenler

Hepsi hazır, hiçbiri yapılmadı; çünkü senin hesabını, paranı ya da imzanı istiyor. Sırası ve komutları: [docs/RUNBOOK.md](docs/RUNBOOK.md). Lansman metinleri, anketler ve ilk 30 günün planı: [docs/LAUNCH.md](docs/LAUNCH.md).

1. `forenod.com` alan adı, npm'de ve GitHub'da `forenod` adı (19 Aralık'ta ikisi de boştu).
2. Şirket, ICO ücreti, vize şartların ve volina ile fikri hak anlaşması.
3. Stripe hesabı. Managed Payments onayı zaman alabilir, erken başlat.
4. Avukat: koşullar, gizlilik sayfası ve [docs/DPIA.md](docs/DPIA.md) taslak.
5. Resend (e-posta), barındırma ve bir Postgres. ECHO'nun Vercel'i ve Supabase'i bunun için yeter; Forenod orada kendi köşesinde durur, köyün tablolarına dokunmaz.

**Dikkat:** echovirtualworld.com bu depodan yayınlanıyor. Bu hali `main`'e gönderirsen canlı site Forenod olur. Önce RUNBOOK'taki anahtarları gir.

## 11. Henüz denenmemiş olanlar

- Oyunun seni ne kadar iyi tanıdığı gerçek oyuncuyla hiç sayılmadı. Uydurma kişilerle ve var olan bir anketin 2.058 gerçek insanıyla denedim. Orada çok yönlü hali beş yönlü halinden belirgin biçimde iyiydi, ama en iyisi bile insanlar arasındaki farkın beşte birini bildi. Yani sık sık emin olmayacak. Her tahmini önceden mühürlediği için senin üzerinde ne kadar tuttuğu sayılacak; sonucu sayfanda göreceksin.
- Testlerde gerçek Claude Code ve gerçek Codex çalıştı, ama arkalarındaki model gerçek değildi; senin hesabından harcama olmasın diye hazır cevap veren bir taklit koydum. Gerçek bir modele uydurma kişiler için birkaç küçük iş yaptırdım ve yaptı, ama Forenod'a Claude Code'un kendi bağlantısından değil, küçük bir komutla ulaştı. Claude Code'un içinden gerçek modelle ilk deneyen sen olacaksın.
- Cursor bu bilgisayarda kurulu değil, hiç çalıştırılmadı. Orada yalnız izler.
- Stripe, Resend, GitHub girişi ve PostHog gerçek hesapla hiç konuşmadı.
- Komutları okuyan parçaya üç kez bilerek saldırttım, bulunan her açık kapandı. Ama her seferinde yeni bir şey çıktı, bir sonraki saldırı da büyük olasılıkla bir şey bulur. Testleri ya da derlemeyi devretmek, ajanın o testlerin içine yazdığı her şeyi de devretmek demek; izin verirken bunu bil.
- Vercel'de ve gerçek Supabase'de hiç çalışmadı; bu bilgisayardaki gerçek bir Postgres'te çalıştı.
- Tünel (`npm run tunnel`) hiç açılmadı. claude.ai'ye bağlamak istersen gerekir; siteyi internete açar, o yüzden kararı sende.

Ne yapıldı, nerede belgeden bilerek ayrıldım: [docs/BUILD-LOG.md](docs/BUILD-LOG.md).
