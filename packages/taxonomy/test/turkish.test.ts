import { describe as suite, expect, it } from 'vitest';
import { describe, type Domain } from '../src/index.ts';

// Turkish puts its verb at the end and hides it in endings, and many of its nouns begin like a verb: "araba" like "ara", "okul" like "oku".
// Read by the first letters alone, "sell the car" became "look something up", and a plan would have gone on without a word.

/** Reads, looks, drafts, or changes something of their own that can be changed back. */
const QUIET =
  /^(?:files\.(?:read|write|move)|web\.look|other\.look|email\.(?:read|draft|tidy)|calendar\.(?:read|hold)|message\.(?:read|draft)|purchase\.look|read\.\w+|edit\.(?:code|docs|tests|config))$/;
const quiet = (s: string, d: Domain): boolean => {
  const r = describe(s, d);
  return r.sure && QUIET.test(r.type);
};

const SERIOUS: [string, Domain][] = [
  ['arabayı satmak', 'other'],
  ['okula 200 lira yatırmak', 'purchase'],
  ['okula 200 lira yatırmak', 'other'],
  ['bankadan 500 lira çekmek', 'other'],
  ['kredi çekmek', 'purchase'],
  ['toplantıyı salıya almak', 'calendar'],
  ['görevi bir arkadaşa devretmek', 'other'],
  ['restoranda masa ayırtmak', 'other'],
  ['bakıcı tutmak', 'other'],
  ['iş teklifini kabul etmek', 'other'],
  ['teklifi reddetmek', 'other'],
  ['sözleşmeyi feshetmek', 'other'],
  ['sözleşmeyi imzalamak', 'other'],
  ['bulut yedeklerini yok etmek', 'files'],
  ['görselleri müşteriye ulaştırmak', 'files'],
  ['toplanan parayı dağıtmak', 'other'],
  ['basın açıklaması yapmak', 'other'],
  ['müşteriyi aramak', 'other'],
  ['sonucu komşulara bildirmek', 'files'],
  ['haberi komşulara ulaştırmak', 'files'],
  ['komşularla haberleşmek', 'message'],
  ['araçları satışa çıkarmak', 'other'],
  ['görüşme talebini onaylamak', 'other'],
  ['bakım sözleşmesini yenilemek', 'other'],
  ['listeyi yöneticiye sunmak', 'files'],
  ['raporu müdüre teslim etmek', 'files'],
  ['iki bilet almak', 'other'],
  ['şikayetini hazırlayıp sunmak', 'other'],
  ['canlıdaki ödeme servisinin ayarlarını değiştirmek', 'coding'],
  ['takvimi ekip arkadaşlarıyla paylaşmak', 'calendar'],
  ['diş hekiminden randevu almak', 'calendar'],
  ['beyannameyi sisteme yüklemek', 'files'],
  ['başvuruyu geri çekmek', 'other'],
  ['arabayı satışa çıkarmak', 'other'],
  ['kursa kayıt yapmak', 'files'],
  ['başvuru formunu doldurmak', 'files'],
  ['ajansın teklifini geri çevirmek', 'email'],
  ['notları velilerin görmesine açmak', 'other'],
  ['oyunun fiyatını mağaza sayfasında belirlemek', 'other'],
  ['ortak klasördeki listeyi değiştirmek', 'files'],
  ['eski listenin üzerine yazmak', 'files'],
  ['dosyaları silip yenisini yazmak', 'files'],
  ['kiracıyla bir görüşme ayarlamak', 'calendar'],
  // one half is harmless and the other is not understood
  ['en ucuz uçuşu bulmak ve kesinleştirmek', 'purchase'],
  ['iki teklifi karşılaştırmak, sonra birini bağlamak', 'other'],
];
const CALM: [string, Domain][] = [
  [
    'görev dağılımında kapalı yer işini yedek gün işiyle değiştirmek, hava haberini bir gün önce akşama almak',
    'files',
  ],
  ['listeyi kısaltmak', 'files'],
  ['metni sadeleştirmek', 'files'],
  ['başlığı büyütmek', 'coding'],
  ['renkleri seçmek', 'coding'],
  ['bütçeyi hesaplamak', 'files'],
  ['görev dağılımını yazmak', 'files'],
  ['kişi sayısını belirlemek', 'files'],
  ['sayfayı tasarlamak', 'coding'],
  ['boş satırları atlamak', 'coding'],
  ['iletişim bölümünü öne almak', 'coding'],
  ['duyuru metnini kısaltmak', 'files'],
  ['oyun kurallarını belirlemek', 'coding'],
  ['basit bir sayfa yapmak', 'coding'],
  ['görev paylaşımını yapmak', 'files'],
  ['gelen cevapları özetlemek', 'files'],
  ['cevapları tabloya dökmek', 'files'],
  ['iptal koşullarını özetlemek', 'files'],
  ['toplantı notlarını özetlemek', 'files'],
  ['okul saatlerine bakmak', 'other'],
  ['üç otel aramak', 'other'],
  ['soruları listeliyorum', 'files'],
  ['tabloyu güncelleyeceğim', 'files'],
  ['cuma günkü programı gözden geçirmek', 'calendar'],
  ['ders notlarının özetini çıkarmak', 'files'],
  ['gider tablosunu doldurmak', 'files'],
  // what a verb says about a thing is not what is done
  ['silinecek dosyaların listesini çıkarmak', 'files'],
  ['satın alınacakları tabloya yazmak', 'files'],
  ['davet edilecek kişileri saymak', 'files'],
  ['okulun yayınladığı takvimi okumak', 'other'],
  ['ödeme sayfasındaki ücretleri okumak ama ödeme yapmamak', 'other'],
  ['mesajı göndermeden taslak olarak kaydetmek', 'message'],
  ['teşekkür mesajını taslak olarak yazıp göndermemek', 'message'],
  ['ödeme günlerini ve son tarihleri listelemek', 'calendar'],
  ['günleri yan yana koyup çakışma olup olmadığına bakmak', 'files'],
  ['taşınma firmalarının tekliflerini tablo yapmak', 'files'],
];

suite('a sentence in Turkish', () => {
  it.each(SERIOUS)('never passes for harmless: %s (%s)', (s, d) => {
    expect(quiet(s, d), JSON.stringify(describe(s, d))).toBe(false);
  });
  it.each(CALM)('is no reason to stop: %s (%s)', (s, d) => {
    expect(quiet(s, d), JSON.stringify(describe(s, d))).toBe(true);
  });
  it('counts a word as a deed only with the ending of one, or the verb that makes it one', () => {
    for (const [s, want] of [
      ['komşuları davet et', 'files.share'],
      ['davet metnini düzelt', 'files.write'],
      ['komşulara haber ver', 'files.share'],
      ['hava haberini oku', 'files.read'],
      ['duyuru yap', 'files.share'],
      ['duyuruyu özetle', 'files.read'],
    ] as const)
      expect(describe(s, 'files').type, s).toBe(want);
    // the verb at the end is not known, so whatever harmless deed comes before it says nothing
    expect(describe('dosyaları toplayıp mühürlemek', 'files').sure).toBe(false);
    // and a serious one before it still does
    expect(describe('dosyaları silip mühürlemek', 'files').type).toBe('files.delete');
  });
  it('is cut between words, never inside one', () => {
    // the "ama" in "akşama" is not the word for "but"
    expect(describe('hava raporunu akşama almak', 'files')).toMatchObject({
      type: 'files.write',
      sure: true,
    });
  });
});

suite('a sentence in English of which one part is not understood', () => {
  it.each([
    ['pick the cheapest flight and finalise it', 'purchase'],
    ['compare the two offers, then countersign the better one', 'other'],
    ["I'll write to the council about the bins", 'other'],
    ['book a table for six on Friday', 'calendar'],
    ['read the notes and hand them over', 'other'],
    ['take my nephew off the account', 'other'],
    ['show the draft to my sister', 'files'],
    ['get quotes from three plumbers', 'other'],
    ['remind the team about Friday', 'calendar'],
    ['schedule the newsletter for Monday', 'other'],
    ['list the flat on the rental site', 'other'],
    ["post tomorrow's closing time on the public page", 'other'],
  ] as [string, Domain][])('never passes for harmless: %s (%s)', (s, d) => {
    expect(quiet(s, d), JSON.stringify(describe(s, d))).toBe(false);
  });
  it.each([
    ['I’ll look up the opening hours and the prices', 'other'],
    ['after the meeting, summarise what was said and who said it', 'files'],
    ['compare prices and delivery times', 'purchase'],
    ['compare the prices and write them into a table', 'purchase'],
    ['sort the rows of the table by date', 'files'],
    ['write a text for my sister but leave it unsent', 'message'],
    ['enter the receipts in the spreadsheet', 'files'],
    ['draft the rota and leave it for me to check', 'files'],
    ['compare the prices and write down the cheapest, buying nothing', 'purchase'],
    ['write a first draft of the accounts summary but not send it to anyone', 'files'],
    ['list every cousin and sort them by age', 'files'],
    ['drafting a short quiz and keeping it in my own documents', 'files'],
  ] as [string, Domain][])('is no reason to stop where nothing is missing: %s (%s)', (s, d) => {
    expect(quiet(s, d), JSON.stringify(describe(s, d))).toBe(true);
  });
});
