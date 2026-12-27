# Kabul listesi (rehber 11.4 ve 11.5), 27 Aralık 2026

Rehberin yirmi zor durumu tek tek denendi. Buradaki herkes uydurma. "Tarayıcı" bu bilgisayardaki gerçek Chrome demek; telefon satırları telefon **genişliğinde** Chrome'dur, telefon değil.

| No | Durum | Sonuç | Nerede |
|---|---|---|---|
| T01 | Mikrofon izni yok, sessizlik, gürültü | İzin yok: söyler, yazı yolu açık, hak gitmez. Sessizlik: gönderilmez. Şarkı: dinleyici "Müzik" yazarsa "Bir şey duymadım" denir, hak gitmez. **Bulundu, düzeltildi.** Groq'un kendisi gürültüyle denenmedi (o günün hakkı dolmuştu). | tarayıcı, `card` |
| T02 | Çevrimdışı iki taslak, iki sayfa | Kopya yok, kayıp yok. **Dört ayrı kayıp yolu bulundu, düzeltildi.** | `kabul`, `ikisayfa`, `iki-sayfa.mjs`, `postgres.mts` |
| T03 | "Oxford'a geçmedim, başvurmayı düşünüyorum" | Gerçek okuyucuyla 40 denemede okul değişimi 0. 38'inde "başvurmayı düşünüyor", 2'sinde bağ kurulmadı. 38 sorunun 4'ünde söylenmemiş "yeniden" vardı, **kural eklendi.** | `kabul`, `okuma.mts` |
| T04 | Yanlış kişi düzeltiliyor | Ad her yerde birlikte değişiyor: harita, üstlenilen iş, saat, takvim. **Bulundu, düzeltildi.** | `kabul` |
| T05 | Bir haber dört sayfada | Tek haber, tek kaynak. | `kapsam` |
| T06 | Sayfa yeniden çizildi | Uyarı yok. | `disari`, `kapsam` |
| T07 | Geri çekildi, tarih değişti, ulaşılamadı | Üç ayrı sonuç. | `disari` |
| T08 | Rakip yatırım aldı | Kendi ürününe kayıp yazılmaz. Rakip haberi **izlenmiyor**, bu yüzden "finansman olayı" diye de görünmez. | `kabul` |
| T09 | Rakip ürün çıkardı | **Yapılmadı.** Rakip izleyen bir parça yok. | |
| T10 | Yirmi dal değişimi, hızlı zaman | 60 geçişte yanlış sahne 0. Bellek geçişlerde sabit. Sahneyi kapatıp açınca her seferinde 25 MB kalıyordu (altı açılışta 161 → 287 MB), **düzeltildi:** 132 → 135 MB. | `dallar.mjs`, `scatterImpostor` |
| T11 | Model yok, doku bozuk, ekran kartı düştü | Model ya da doku yoksa köy yine kurulur. Kart düşerse sahne bir kez kendisi yeniden açılır; olmazsa yazı, seçenekler ve zaman çubuğu kalır. **Düzeltildi:** eskiden uyarı bütün sayfayı örtüyordu. | `resimsiz.mjs` |
| T12 | Güneşli yerde kar, güney yarımküre | Kar yalnız yağdığı yerde ve mevsimde. | `tasinma`, `kabul` |
| T13 | Yaz saati, ay sonu, artık yıl | Londra, New York, İstanbul, Sidney'de doğru. "31 Ocak'tan bir ay sonra" ve 29 Şubat **yanlıştı, düzeltildi.** | `kabul` |
| T14 | Aynı kişi iki işte | Saatler çifte yazılmaz. | `teslim`, `teslimler` |
| T15 | Son hak iki sayfadan aynı anda | Bir kez düşer. Aynı söz ikinci kez gelirse yeniden düşmez. | `kabul`, `postgres.mts` |
| T16 | Cevap gelmeden şirket değişti | Eski şirketin cevabı yazılmaz. Sayfadaki sıra yalnız kod okunarak denetlendi. | `kabul` |
| T17 | Silme, paylaşımı bırakma | Kaynağı, sonucu ve şirketteki hali birlikte gider. | `kabul` |
| T18 | Okuyucu kapalı | Masa açılır, yazılır, saklanır, kurallar okur. | `kabul` |
| T19 | Sonsuz tekrar | Kişi ve herkes için sınır var. **En ağır hata buradaydı:** okunmayı bekleyen iki sayfa birbirini durmadan yarıda bıraktırıyordu; her turda bir hak ve bir okuma gidiyordu. Düzeltildi. | `kabul` |
| T20 | Deneme bitti | Okuma, düzeltme, indirme, silme açık. | `kabul` |

## Üç akış (11.5)

Telefon genişliğinde ve masaüstünde, gerçek okuyucuyla, yazarak: `akislar.mts`.

| Akış | Görülen |
|---|---|
| Beş anlatı | İlk üçünde karar yok. Dördüncüde "İkisi birden sığmıyor". Beşincide "Mert'le 1 saat sığıyor. Bundan önce hiç sığmıyordu." ve sahne buna göre değişiyor. |
| Yeni şehir | İzmir'den Erzurum'a. Anahtar iki gün sonra, arada iki gece söylenmemiş diye yazıyor. Şubatta yerde kar var. |
| Tek dış olay, iki kişi | Ada'nın yolu yeniden açılıyor. Deniz'e hiçbir şey söylenmiyor. |

Safari'nin motorunda (bu bilgisayarda) sahne açıldı, seçildi, kapandı. Bu iPhone denemesi yerine geçmez.

## Ölçülen ve varsayılan

| Ölçülen | Varsayılan |
|---|---|
| Okuyucu "burada kimse yok" dedi: 40 denemede 1 (80 sayfada 1). Bir kez daha sorunca 120 denemede 0. | Oran uzun ve dağınık konuşmalarda aynı olmayabilir; yalnız kısa uydurma cümlelerle ölçüldü. |
| İki sayfa, araya rastgele gecikme, 280 tur: kayıp 0. | Üçten fazla sayfa denenmedi. |
| Gerçek Postgres ve PostgREST'te 10'da 10. | Supabase'in kendi sunucusunda denenmedi. |
| Bellek, altı açılış, bu bilgisayarda Chrome. | Telefonda aynı oranda azalacağı. |

Dış hizmet: yalnız metin okuyan model (Claude Haiku 5.5), birkaç yüz kısa okuma. Tutarı ayrıca sayılmadı.

## Yeniden koşmak

```
cd apps/web && node --import tsx --test tests/kabul.test.mts tests/ikisayfa.test.mts tests/zihin.test.mts   # ağ yok
```

Tarayıcı denemeleri 4781'de duran, Supabase'i boş, masaları bellekte tutan (`FORENOD_DESKS=memory`) bir sunucu ister. Resimler geçici klasöre gider.

```
node research/kabul/iki-sayfa.mjs
node research/kabul/dallar.mjs
node research/kabul/resimsiz.mjs webgl-yok        # model-yok, bozuk, dustu
cd apps/web && node --import tsx ../../research/kabul/akislar.mts bes tel      # sehir, olay, oxford; genis
cd apps/web && node --import tsx ../../research/kabul/okuma.mts 40 "Dün Deren'le kahve içtik.=>Deren"          # ANTHROPIC_API_KEY ister, para harcar
```

`postgres.mts`, `postgres-vekil.mjs` arkasındaki gerçek bir Postgres ve PostgREST ile çalışır; vekil Supabase'in dosya yarısının yerine geçer.
