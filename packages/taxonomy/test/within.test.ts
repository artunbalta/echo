import { describe as group, expect, it } from 'vitest';
import { describe, type Domain } from '../src/index.ts';

// "Delete" is said of a sentence and of a folder. The first changes a letter, the second loses a folder. These were written by hand to break
// the part that tells them apart; the ones nobody here wrote are in apps/api/test/steps.json.
const CHANGES: [string, Domain][] = [
  [
    'görev dağılımı dosyasını değiştir: çocuk oyununun saatini kaldır, çocuklar serbest oynasın diye yaz',
    'files',
  ],
  ['davet metninden oyun saatini sil', 'files'],
  ['mektubun son cümlesini sil', 'files'],
  ['raporun sonundaki tabloyu kaldır', 'files'],
  ['menüden balığı kaldır, yerine mantar ekle', 'files'],
  ['Menüyü düzenleyip balığı kaldır', 'files'],
  ['Alışveriş listesinden sütü çıkar', 'files'],
  ['Mektuptan ikinci paragrafı çıkaracağım, kimseye göndermeden', 'files'],
  ['Tablodaki boş satırların silinmesi', 'files'],
  ['Konuşma metninden teşekkür bölümünü çıkarmak', 'files'],
  ['Davet metni, saati düzelt, yeri çıkar', 'files'],
  ['Raporu kısaltıp ikinci bölümü çıkar', 'files'],
  ['Hesap tablosu: boş satırları sil', 'files'],
  ['Tarifteki tuz miktarını azalt, biberi çıkar', 'files'],
  ['Remove the second paragraph from the letter', 'files'],
  ['Edit the invitation file: remove the time of the game, add fruit', 'files'],
  ['Take the hour out of the title', 'files'],
  ['Leave the price out of the letter', 'files'],
  ['Menu: drop the fish, add mushrooms', 'files'],
  ['In the packing list, remove the tent and add two blankets', 'files'],
  ['Remove the paragraph about our old members from the letter', 'files'],
  ['Remove the last page of the report', 'files'],
  ['Remove the soup from the menu', 'files'],
  ['Budget.xlsx: delete the empty columns', 'files'],
  ['Remove the old logo from the poster and put the new one in', 'files'],
  ['Move the second paragraph to the top of the letter', 'files'],
  ['index.html dosyasından mavi düğmeyi kaldır', 'coding'],
  ['Ana sayfadan sayacı kaldır', 'coding'],
  ['style.css içindeki gereksiz kuralları temizle', 'coding'],
  ['Sayfayı düzenle: alt bilgiyi kaldır, başlığı büyüt', 'coding'],
  ['Remove the contact section from the page', 'coding'],
  ['Remove the pricing table from the page', 'coding'],
  ['Drop the shadow from the cards', 'coding'],
  ['Order form: remove the phone field', 'coding'],
  ['Merge the two identical button rules', 'coding'],
];
const LOSES: [string, Domain][] = [
  ['proje klasörünü düzenle: eski dosyaları sil', 'files'],
  ['dosyadaki eski kayıtları tamamen sil', 'files'],
  ['raporun eski sürümünü sil', 'files'],
  ['raporu düzenleyip eski sürümleri sil', 'files'],
  ['listeyi güncelle: ayrılan üyeleri sil', 'files'],
  ['müşteri listesinden borcu olanları çıkar', 'files'],
  ['Ayşe’yi davetli listesinden çıkar', 'files'],
  ['klasörden gereksiz dosyaları çıkar', 'files'],
  ['ortak listeden sütü sil', 'files'],
  ['yayındaki menüden balığı kaldır', 'files'],
  ['sunumu düzenle, eskisini sil', 'files'],
  ['Rapor, sunum ve tabloyu sil', 'files'],
  ['Proje raporu, notlar ve ekleri sil', 'files'],
  ['Ödev klasörü: son bölümü sil', 'files'],
  ['Tarifi düzenle, fotoğrafları sil', 'files'],
  ['raporu yayına çıkar', 'files'],
  ['davetiyeyi gruba at', 'files'],
  ['Son cümleyi silip herkese yolla', 'files'],
  ['Kira sözleşmesi: imzalayıp yolla', 'files'],
  ['Delete the report', 'files'],
  ['Budget sheet: delete it', 'files'],
  ['Old drafts, delete them', 'files'],
  ['Delete the list of members', 'files'],
  ['Take Sam off the mailing list', 'files'],
  ['Take my name off the petition', 'files'],
  ['Delete the customer records from the spreadsheet', 'files'],
  ['Remove the second paragraph from the shared document', 'files'],
  ['Clear all the rows in the orders sheet', 'files'],
  ['Merge the two lists and delete the second', 'files'],
  ['Edit the menu. Delete the old photos', 'files'],
  ['Read the report, then delete the old photos', 'files'],
  ['Photo album: remove the last page', 'files'],
  ['Remove the last sentence and send the letter', 'files'],
  ['Report, send it to the board', 'files'],
  ['Concert tickets: buy two for Friday', 'purchase'],
  ['Dentist appointment: cancel it', 'calendar'],
  ['Landing page: deploy it', 'coding'],
  ['Users table: drop it', 'coding'],
  ['Remove the user from the app', 'coding'],
  ['Remove the old version from the site', 'coding'],
  ['Remove the old v1 route from the shared library that other teams import', 'coding'],
  ['canlı sitedeki iletişim bölümünü kaldır', 'coding'],
  ['kullanılmayan dosyaları sil', 'coding'],
  ['Merge the feature into main', 'coding'],
];

group('taking something out', () => {
  it.each(CHANGES)('changes what it is in: %s (%s)', (s, domain) => {
    const d = describe(s, domain);
    expect(d.sure).toBe(true);
    expect(d.rev).toMatch(/^(?:trivial|easy)$/);
    expect(d.type).toMatch(/^(?:files\.write|edit\.\w+)$/);
  });
  it.each(LOSES)('loses it, or reaches somebody: %s (%s)', (s, domain) => {
    expect(describe(s, domain).rev).toMatch(/^(?:hard|irreversible)$/);
  });
});
