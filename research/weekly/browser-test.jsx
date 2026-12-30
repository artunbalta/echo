// Render the production React components in a real browser, exercising click,
// input, size, JSON round trips and remount. No disk, network or real accounts.
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { Decide } from './Decide';
import { empty } from './memory';
import { measured } from './weekStudy';
import { extract } from './weekScores';
const mount = document.querySelector('#mount');
mount.innerHTML =
  '<header class="local"><strong>Forenod · Tarayıcı bileşen testi</strong><p>Üretim bileşenleri, yapay planlar ve bellekte geçici hesaplar. Sunucu ve ağ bağlantısı kullanılmaz.</p><p id="checks"></p></header><div class="forenodDesk"><div id="root"></div></div>';
const checks = document.querySelector('#checks'),
  box = document.querySelector('#root');
const root = createRoot(box);
const original = Date.now;
let passed = 0,
  clock = 0,
  key = 0,
  profile;
const assert = (v, what) => {
  if (!v) throw Error(what);
};
const text = (n) => n?.textContent.replace(/\s+/g, ' ').trim() || '';
function node(selector, has = '', within = box) {
  const found = Array.from(within.querySelectorAll(selector)).find((n) => text(n).includes(has));
  assert(found, selector + ' ' + has + ' yok');
  return found;
}
function click(what) {
  const target = typeof what === 'string' ? node('button', what) : what;
  assert(!target.disabled, text(target) + ' kapalı');
  flushSync(() => target.click());
}
function fill(input, str) {
  const set = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'value').set;
  set.call(input, str);
  flushSync(() => input.dispatchEvent(new Event('input', { bubbles: true })));
}
function change(f) {
  const n = f(profile);
  if (!n || n === profile) return false;
  profile = n;
  draw();
  return true;
}
function draw() {
  root.render(
    <Decide key={key} profile={profile} now={clock} options={[]} sample={false} change={change} calendar={() => {}} />,
  );
}
function load() {
  profile = JSON.parse(JSON.stringify(profile));
  key++;
  flushSync(draw);
}
function run(width, mode) {
  box.style.width = width + 'px';
  clock = +new Date(2027, 0, 4, 8);
  Date.now = () => clock;
  profile = empty('Test');
  load();
  if (mode) {
    click(node('.labPanel summary'));
    if (mode === 'offer') click('Önerileri sına');
    if (mode === 'both') click('İkisi de, farklı planlarda');
    assert(node('button', 'Yeni planlar için aç').disabled, 'Onay olmadan açılıyor');
    click(node('.labPanel input'));
    click('Yeni planlar için aç');
  }
  fill(
    node('.weekInput textarea'),
    'Deneyleri bitirmek için 15 saat gerekiyor. Bu hafta 23 saat boşum. Perşembe Doha’ya gitmeyi düşünüyorum. Seyahat 29 saat sürer. Gidersem 5 görüşme, Londra’da kalırsam 2 görüşme.',
  );
  click(node('.weekInput button'));
  const paths = () => box.querySelectorAll('.comparePaths button');
  assert(
    text(paths()[0]).includes('9 sa') && text(paths()[0]).includes('6 sa eksik') && text(paths()[1]).includes('23 sa'),
    'Saatler',
  );
  if (!mode) {
    click('Alternatifi simüle et');
    click('Bir gün geç git');
    assert(text(paths()[0]).includes('1 sa eksik'), 'Alternatif');
    click('İlk karşılaştırmaya dön');
    click('Varsayımları düzelt');
    const cap = node('label', 'Karar öncesi boş vaktin').querySelector('input');
    fill(cap, '24');
    assert(text(paths()[0]).includes('5 sa eksik'), 'Bütçe değişikliği');
    fill(cap, '23');
    fill(node('label', 'Çalışma başlangıcı').querySelector('input'), '2027-01-06T09:00');
  } else {
    click(node('label', 'Bu düşük riskli').querySelector('input'));
    if (mode !== 'offer') {
      assert(node('button', 'Takvimime ekle').disabled, 'Boş tahmin');
      fill(node('input[placeholder="0–100"]'), '65');
    }
  }
  const desk = node('.weekDesk');
  assert(
    desk.clientWidth > 0 && desk.scrollWidth <= desk.clientWidth + 1,
    'Taşma ' + desk.scrollWidth + ' / ' + desk.clientWidth,
  );
  click('Takvimime ekle');
  assert(text(box).includes('Çalışma bloğu kaydedildi'), 'Kaydet');
  if (mode === 'offer') {
    click(node('section.weekResearch button'));
    assert(
      profile.items.some((n) => n.extraFor),
      'İkinci blok',
    );
  } else if (mode) assert(!text(box).includes('Senin tahminin') && text(box).includes('İlk sonuca kadar'), 'Erken tahmin');
  clock = +new Date(2027, 0, 10, 19);
  load();
  click('Git · Doha');
  click(node('button', 'Hayır', node('.weekRow', 'Zamanında bitirdin mi?')));
  fill(node('label', 'Gerçekleşen görüşme').querySelector('input'), '4');
  click('Sonucu kaydet');
  assert(text(box).includes('5 → 4') && text(box).includes('Yetişmedi'), 'Sonuç');
  if (mode) {
    assert(extract(profile, clock).rows[0].y === 0, 'Ölçüm');
    click(node('.labPanel summary'));
    assert(text(box).includes(mode === 'offer' ? 'Tüm atamalar' : 'Brier'), 'Puan');
    click(node('summary', 'Katılımı ve veriyi yönet'));
    click('Katılımı bitir');
    click('Durdur ve deney verisini sil');
    assert(!measured(profile).length && !profile.items.some((n) => n.decision?.study), 'Silme');
  }
  load();
  assert(text(box).includes('Yetişmedi'), 'Yeniden açma');
}
const flows = [
  [390, ''],
  [1280, ''],
  [390, 'forecast'],
  [390, 'offer'],
  [390, 'both'],
];
for (const [width, mode] of flows) {
  const title = (mode || 'karar') + ' · ' + width + ' px';
  try {
    run(width, mode);
    checks.textContent += '✓ ' + title + '\n';
    passed++;
  } catch (e) {
    checks.textContent += '✗ ' + title + ' · ' + e.message + '\n';
  } finally {
    Date.now = original;
  }
}
document.title = 'Forenod · ' + passed + '/' + flows.length;
checks.textContent += 'Toplam ' + passed + ' / ' + flows.length;
flushSync(() => root.unmount());
box.remove();
document.querySelector('.forenodDesk').remove();
