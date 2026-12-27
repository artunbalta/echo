# Hangi sayfaya bakmalı? Kapalı deneme planı

27 Aralık 2026. Bu plan, sınav kümesi çalıştırılmadan önce yazıldı ve kaydedildi. Rehberin 12. bölümünün insan gerektirmeyen kısmı.

## Soru

Dışarıda yüzden fazla sayfa var, bakmaya üç hak var. Kişinin sınırlarını ve seçeneklerini bilen bir hesap ("bu cevap seçimi değiştirir mi?"), konuya ve tazeliğe göre sıralayan basit bir aramadan daha iyi kararlar verdirir mi?

## Ne ile sınanıyor

Bütün kişiler, programlar ve sayfalar uydurma ve bir tohumdan üretiliyor (`dunya.ts`). Kimsenin günlüğü yok, internet yok, model yok. Üç ayrı küme: öğrenme (40 dünya), ayar (20), sınav (60). Her dünyada 10 kişi ve 12 program. Bir dünyadaki kişiler aynı programları paylaşır, o yüzden bağımsız birim kişi değil dünyadır.

İki tür dünya var:

- **Uyan:** hesabın varsaydığı gibi işleyen dünya. Burada kazanmak kolaydır ve tek başına bir şey kanıtlamaz.
- **Uymayan:** sayfaların değişme hızı kaynaktan kaynağa gizlice farklı, kişinin sınırı %15 yanlış duyulmuş, %10 hiç söylenmemiş, aynı gün birçok koşul birden değişebiliyor. **Asıl sınav budur.**

## Yarışanlar

Karar verme kısmı hepsinde aynı; yalnız hangi sayfaya bakılacağını seçen kısım değişiyor.

1. Hiç bakma
2. Rastgele
3. BM25 ve tazelik (kelime eşleşmesi)
4. Rehberin 4.5'teki sabit puanı
5. En belirsiz koşula bak
6. Doğrudan kazancı öğrenen doğrusal model
7. **Bilgi değeri** (`value.ts` içindeki hesap; değmezse durur)
8. Her şeyi bilen (erişilemeyen üst sınır)

3, 4 ve 5 için kaç kez bakılacağı ayar kümesinde seçilir. DIVA-U, Adaptive-RAG ve anlamsal sıralama yeniden kurulmadı; onlarla karşılaştırma yapıldığı söylenmeyecek.

## Ölçü ve eşikler

Kayıp 0 ile 1 arası: seçilen yolun gerçek koşullar altındaki bedeli, artı bakılan her sayfa için 0,01. Kişi ortalaması, dünyaları yeniden örnekleyerek %95 aralık (2.000 tekrar).

- **H1:** Uymayan dünyada, en çok üç bakışla, bilgi değeri ayar kümesinde seçilen en güçlü rakipten en az 0,05 daha az kaybeder. Aralığın altı 0,05'i geçerse desteklendi; yalnız sıfırı geçerse "iyileşme var, hedef doğrulanmadı"; sıfırı geçmezse desteklenmedi.
- **H2:** Kişilerin sınırları kendi aralarında karıştırılırsa kazanç azalır. Azalmazsa kişiye göre seçme iddiası bırakılır.
- **H3:** Yeni program gösteren dizine bakabilen sürüm, bakamayandan daha az kaybeder.

Basit bir kural aynı işi görürse üründe o kullanılır. Sonuç ne çıkarsa yazılır. Sınav kümesi bir kez çalıştırılır.

## Söyleyemeyeceği

Dünyayı da hesabı da biz yazdık. Buradan "Forenod gerçek insanlara yarıyor" çıkmaz. Çıkabilecek olan: hesabın hangi koşulda işe yaradığı, nerede basit kuralın yettiği ve gerçek deneyde kaç kişi gerekeceği.

## Ayar sırasında değişenler (sınavdan önce yazıldı)

Yalnız öğrenme ve ayar dünyalarına bakılarak üç şey değişti:

1. Duyulan sınıra artık körü körüne inanılmıyor. Ne duyulunca gerçekte ne olduğu öğrenme dünyalarından sayılıyor; bu, bütün yarışanlar için aynı.
2. Doğrusal model yalnız başlangıçtan değil, bir ve iki sayfa açıldıktan sonraki hâllerden de öğreniyor. Bu, rakibi güçlendirdi.
3. Listeye bir yarışan eklendi: **düzeltilmiş bilgi değeri**, yani doğrusal modele hesabın kendi sonucunu da vermek. H1'in cevabı buna göre değil, baştaki "bilgi değeri"ne göre verilecek.

Ayar kümesinde görülen (en çok üç bakış, ortalama kayıp, küçük olan iyi):

| | hiç bakma | doğrusal | bilgi değeri | düzeltilmiş | üst sınır |
|---|---|---|---|---|---|
| Uyan | 0,326 | 0,271 | 0,265 | 0,266 | 0,207 |
| Uymayan | 0,351 | 0,305 | 0,316 | 0,311 | 0,213 |

Yani uymayan dünyada düz çizgi zaten önde. H1'in tutmasını beklemiyoruz; yine de sınav baştaki soruyla ve eşikle yapılacak.
