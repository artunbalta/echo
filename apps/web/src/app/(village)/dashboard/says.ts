/**
 * What nobody told of, said in one sentence on the day and one on what came after (C180). For most of these a reader who knows them writes
 * better ones (`Kit`), and these stand where it has not yet. The hard ones are always these: no model writes them, nobody is named in
 * them, and none of them ends on the day itself. What two of them say of others is counted: of those let go in the United States between 2023
 * and 2025, seven in ten were at work again in January 2026 (BLS, displaced workers); of 7,076 people in the Netherlands, half of those a
 * depression began in were well within three months and three in four within twelve (Spijker and others 2002, 10.1192/bjp.181.3.208).
 */
export const SAY: Record<string, [string, string][]> = {
  eski: [['Yıllardır görüşmediğin biri yazdı, aynı akşam buluşup saatlerce konuştunuz.', 'Artık ayda bir görüşüyorsunuz, ikiniz de aradaki yılları saymıyorsunuz.'], ['Sokakta eski bir arkadaşına rastladın, ayaküstü başlayan sohbet kahveye döndü.', 'Numaralarınızı tazelediniz, iki hafta sonra bu kez sen aradın.']],
  uzak: [['Çok görüştüğün biriyle bir buluşmayı daha ertelediniz, bu üçüncüydü.', 'Aranızda bir şey yok, yalnız haftalar geçti ve ikiniz de yazmadınız.']],
  kirgin: [['Bir arkadaşınla küçük bir şeyden tartıştınız, masadan erken kalktın.', 'Bir süre konuşmadınız, sonra kısa bir mesajla buzlar biraz çözüldü.']],
  sevgili: [['Bir süredir görüştüğün biriyle adını koydunuz, eve gülümseyerek yürüdün.', 'Akşamlarının ikisi artık onun, arkadaşların seni daha az görüyor.']],
  ayrilik: [['İlişkiniz bitti, su kenarında uzun süre tek başına durdun.', 'İlk haftalar ağırdı. İki ay sonra bir akşam onu hiç düşünmediğini fark ettin.']],
  degisti: [['Yeni bir işe başladın, ilk gün herkesin adını birbirine karıştırdın.', 'Üçüncü haftada öğle yemeğine kiminle çıkacağını artık düşünmüyordun.']],
  birakti: [['İşi bıraktın. Kutunu alıp çıktığında öğle olmamıştı.', 'İlk hafta tatil gibiydi, ikinci hafta yeni ilanlara bakmaya başladın.']],
  cikarildi: [['İşten çıkarıldın. Eşyanı bir kutuya koyup öğleden önce eve döndün.', 'Bir ay sonra günlerin yine bir düzeni vardı, iki görüşmeye gittin. İşini kaybedenlerin çoğu yeniden iş buluyor.']],
  buldu: [['Aradılar, işi aldın. Telefonu kapatınca odada iki tur attın.', 'Sabahların erken başlıyor, akşam eve yorgun ama rahat dönüyorsun.']],
  terfi: [['Müdürün seni çağırdı, bundan sonra bir basamak yukarıdasın.', 'Toplantıların arttı, kendi işine ancak öğleden sonra oturuyorsun.']],
  mudur: [['Yöneticin başka bir bölüme geçti, öğleden sonra yenisi gelip herkesle tek tek tanıştı.', 'Yeni yöneticin toplantıları sabaha aldı, ne istediğini üçüncü haftada anladın.']],
  kapandi: [['Kendi işini kapattın, tabelayı kendin indirdin.', 'Borçları bir listeye yazdın. Birkaç hafta sonra eski bir müşterin sana iş sordu.']],
  okul: [['Yeni bir kursa başladın, ilk derste en arkada oturdun.', 'Haftanın iki akşamı artık orada geçiyor, not defterin yarıya geldi.']],
  ara: [['Okula ara verdin, dolabını boşaltıp kampüsten çıktın.', 'Bir süre sonra günlerin yavaşladı. Ara verenlerin bir kısmı geri dönüyor, kapın açık.']],
  ev: [['Aynı şehirde başka bir eve taşındın, kutuları iki kişi taşıdınız.', 'İki hafta sonra son kutu da açıldı, yeni yolun ezberinde.']],
  sehir: [['Başka bir şehirden iyi bir teklif çıktı, eşyanı toplayıp yola çıktın.', 'Yeni şehirde ilk ay sokakları öğrendin, akşamları eskileri aradın.']],
  grip: [['Grip oldun, bir hafta evden çıkamadın.', 'Biriken işler iki gününü aldı, sonra her şey eski haline döndü.']],
  kaza: [['Merdivende ayağın burkuldu, birkaç gün üstüne basamadın.', 'Bir hafta yavaş yürüdün, sonra unuttun.']],
  hastane: [['Hastanede birkaç gece yattın, yanında biri kaldı.', 'Eve döndün, birkaç hafta işleri yavaştan aldın, gücün yerine geldi.']],
  tukenme: [['Bir sabah hiçbir şey yapamadın. Elinde ne varsa bırakıp her şeye ara verdin.', 'Biriyle konuşmaya başladın, günlerin kısa yürüyüşlerle yeniden kuruldu. Bunu yaşayanların yarısı üç ay, dörtte üçü bir yıl içinde toparlıyor.']],
  aile: [['Ailenden biri ağır hastalandı, haftanın yarısı hastane yolunda geçti.', 'Bir düzen kurdunuz: kim hangi gün gidecek, kim yemek yapacak. Arkadaşların sırayla aradı.']],
  masraf: [['Hesapta olmayan bir masraf çıktı, ayın bütçesi bir günde değişti.', 'İki ay dışarıda daha az yedin, hesap yerine geldi.'], ['Bilgisayarın bozuldu, yenisini almak zorunda kaldın.', 'Taksitleri takvime yazdın, bir tatil bir sonraki yıla kaldı.']],
  kart: [['Kartından haberin olmayan bir para çekilmiş, bankayı aradın.', 'Banka on gün sonra parayı geri yatırdı, kartın yenilendi.']],
  hirsiz: [['Kalabalıkta telefonun çalındı, eve yürüyerek döndün.', 'Bir hafta eski telefonla idare ettin, fotoğrafların yedekteymiş.']],
  ferah: [['Beklemediğin bir para geldi, ilk iş borcunu kapattın.', 'Ay sonunu artık hesaplamıyorsun, kenarda biraz para var.']],
  darlik: [['Para işlerin çok kötüleşti, iki faturayı aynı ay ödeyemedin.', 'Ödemeleri bölüştürdün, bir arkadaşın ek iş buldu. Üç ay sonra hesap yine başa baş.']],
  arac: [['İki günde yaptığın bir işi yapay zekâ yarım saatte bitirdi, ekrana bir süre baktın.', 'O işi artık ona veriyorsun, boşalan vaktin başka işlerle doldu.'], ['Çalıştığın yerde yeni bir yapay zekâ aracına geçildi, bir hafta herkes onu denedi.', 'İşinin bir parçası değişti, neyin sende kaldığını kendin seçtin.']],
  rakip: [['Senin yaptığını yapan biri daha çıktı, tanıtımını iki kez izledin.', 'Üç müşterin onu sordu, ikisi sende kaldı.']],
  kural: [['Yabancılar için bir kural değişti, haberi görünce belgelerini çıkarıp baktın.', 'Bir danışmana sordun, iki yeni belgeyle iş çözüldü.']],
  durgun: [['Haberlerde ekonomi durgunlaştı dendi, işe alımlar her yerde yavaşladı.', 'Büyük harcamaları ertelediniz, çevrende iki kişi iş aramaya başladı.']],
  kur: [['Bir sabah dolar ve euro fırladı, herkes telefonundan kura baktı.', 'Yurt dışından alacağın bir şeyi erteledin, markette birkaç etiket değişti.'], ['Kur birkaç günde sıçradı, haberlerde başka bir şey konuşulmadı.', 'Ay sonunda hesabı baştan yaptın, bir harcamayı sonraya bıraktın.']],
  deprem: [['Gece güçlü bir deprem oldu, herkesle birlikte dışarı çıktın, bina ayakta kaldı.', 'Birkaç gece bir arkadaşında kaldın, çantan kapının yanında durdu. Haftalar geçtikçe günlerin eski haline döndü.']],
};
/** Somebody met: that hour, where it stays at that, and where it does not. */
export const MEET: [string, string, string][] = [
  ['Bir arkadaşının masasında hiç tanımadığın biriyle bir saat konuştun.', 'Numaralarınızı almadınız, adını bir hafta sonra unuttun.', 'Ertesi hafta yazdı. Şimdi ayda birkaç kez görüşüyorsunuz.'],
  ['Kuyrukta önündekiyle laflamaya başladınız, sıra bitince de konuşmaya devam ettiniz.', 'İyi günler deyip ayrıldınız, bir daha karşılaşmadınız.', 'Aynı yerde bir daha karşılaştınız, bu kez oturup kahve içtiniz.'],
  ['Bir etkinlikte yanına oturan kişiyle aynı şeye takıldığınızı fark ettiniz.', 'Çıkışta herkes dağıldı, bir daha yazışmadınız.', 'Yazdığı uzun mesaja aynı gece cevap verdin, o günden beri konuşuyorsunuz.'],
  ['Yolda sana adres soran biriyle aynı yöne yürüdünüz, yol boyunca sohbet ettiniz.', 'Köşede vedalaştınız, adını sormadığın sonradan aklına geldi.', 'Numaranı istedi. İki hafta sonra seni kendi arkadaşlarıyla tanıştırdı.'],
];
