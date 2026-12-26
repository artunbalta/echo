# Yol ayrımı: plan

Yazıldığı an: 26 Aralık 2026. Kimin hangi yola girdiği sayıldı; hiçbir yolun nasıl bittiğine bakılmadı.

**Soru.** Biri günlüğüne "doktora mı yapsam, işe mi girsem, kendi işimi mi kursam, emin değilim" yazıyor. Forenod her yolu yaşatıp ne olacağını söyleyebilir mi, ne kadar emin olabilir?

**Neye bakıyor.** Yapay zekânın aklına gelene değil, o yolu yürümüş gerçek insanlara. NLSY97: ABD'de 1980-84 doğumlu 8.984 kişi, 1997'den 2023'e kadar tekrar tekrar sorulmuş. Okul ay ay, iş yıl yıl, gelir, evlilik, çocuk, "geçen ay ne sıklıkta mutluydun". İçlerinde 2.424 üniversite mezunu, doktoraya başlayan 212, yüksek lisansa başlayan 1.298, kendi işini yapan 813 mezun var.

**Nasıl.** Yıl yıl ilerleyen bir hayat modeli (`lives.py`): okulu bitirme ya da bırakma, işsiz kalma, kendi işinin sürmesi, evlenme, ayrılma, çocuk, gelir, keyif. Her yol için 2.000 kez yaşatılır. Irk ve cinsiyet modele hiç verilmez: biri "sen kadınsın, az kazanırsın" diye yönlendirilmemeli.

**Sınav.** İnsanlar ikiye bölünür. Deneme yarısında (PUBID çift) her şey denenebilir. Sınav yarısındaki (tek) her insan için tahmin, o insanı hiç görmemiş modelle yapılır ve bir kez sayılır. Karar yılında bilinen şeylerle 5 yıl sonrası (gelir, keyif, çalışıyor mu, birlikte mi, doktora bitti mi, kendi işi sürüyor mu) tahmin edilir. Yanına konanlar:
- *ortalama*: her mezuna aynı tahmin,
- *yol*: o yola giren herkesin ortalaması, kişiye bakmadan,
- *model*: bu bilgisayardaki yapay zekâya (Gemma 12B) aynı bilgilerle doğrudan sorulan tahmin.

Ölçü: olasılıklarda Brier, gelir ve keyifte CRPS (ikisinde de küçük olan iyi), bir de "yüzde 80 eminim" dediği aralığın gerçekten kaç kez tuttuğu.

**Beklediğim.**
1. Gelirde *ortalama*dan en az %10 iyi.
2. %80 aralıkları gelirde ve keyifte %75-85 tutar.
3. Keyif neredeyse bilinemez: *ortalama*ya karşı kazanç %8'den az. Çıkarsa bu, kişiye açıkça söylenecek.
4. Doktorayı bitirme ve kendi işinin sürmesinde kişiye bakmak *yol* ortalamasından en çok %10 iyi. Yani asıl bilgi yolun kendisinde.
5. *Model* (yapay zekâya doğrudan sormak) dört ölçünün en az üçünde Forenod'dan kötü.

**Söyleyemeyeceği.** Bu insanlar yolu kendileri seçti; doktora yapanla yapmayanın farkı yalnız doktoradan gelmez. Yaş, not, aile, gelir ve keyif eşitlenir, gerisi eşitlenemez. ABD'nin 1980 kuşağı, Türkiye'nin ya da İngiltere'nin bugünü değildir; para bu yüzden ülkenin kendi rakamlarına çevrilir, akış (bitirme, bırakma, sürme) buradan alınır.

**Denemeden sonra, sınavdan önce kesinleşenler** (06:28 GMT). Doktora sayılmak için ilk iki yılda en az 4 ay kayıt; bitirme "8 yıl içinde doktora ya da meslek doktorası derecesi"; kendi işi "5 yıl sonra yılda en az 26 hafta". Deneme yarısında gelir %17, keyif %14, birlikte yaşama %17 kazandı, aralıklar %80 ve %84 tuttu; bitirme ve kendi işinde kişiye bakmak bir şey katmadı.
- `panel.py` b441b317bba8f039
- `lives.py` 1aa770f979ab7f6e
- `exam.py` 8e1cb83abdbf6003
- `lives.py` 89ac9bcb58d721e8 (sınav hiçbir sonuç basmadan bir dizi sınırında durdu; yalnız o düzeltildi)
- `asked.py` f5421bc2d2e56e0c (yapay zekâya sorulmadan önce; sınav insanlarından doktora ve kendi işinin hepsi, yüksek lisanstan 150, işten 200 kişi)
