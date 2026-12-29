import { LoaderCircle, MapPin, Moon, Upload } from 'lucide-react';
import { useState } from 'react';
import { measure, measured, placeFrom, sleepFrom, slept, type Measured, type Place, type Sleep } from './measured';
import { either } from './tongue';

export type Kept = 'Uyku' | 'Konum';
const dot = (x: number) => either(String(x), String(x).replace('.', ','));
const HOW: Record<Kept, { file: string; where: string; keeps: string; yes: string; use: string }> = {
  Uyku: {
    file: '.zip,.xml',
    where: either('On the iPhone open the Health app, press your photo at the top right, and at the very bottom export all health data. Bring the ZIP here. If your sleep is not measured by a watch or by the phone, there will be nothing in it.', 'iPhone’da Sağlık uygulamasını aç, sağ üstte fotoğrafına bas, en alttan bütün sağlık verilerini dışa aktar. Çıkan ZIP’i buraya getir. Uykun saatle ya da telefonla ölçülmüyorsa içinde bir şey olmaz.'),
    keeps: either('The file is read on this page and let go, it is sent nowhere. All that stays is how many hours you slept each night, and only in this browser. It is not written to your account and is deleted when you sign out.', 'Dosya bu sayfada okunur ve bırakılır, hiçbir yere gönderilmez. Yalnız her gece kaç saat uyuduğun kalır, o da bu tarayıcıda. Hesabına yazılmaz, çıkınca silinir.'),
    yes: either('My sleep is health information. I allow it to be read here and used in my worlds.', 'Uykum sağlık bilgisidir. Burada okunmasına ve dünyalarımda kullanılmasına izin veriyorum.'),
    use: either('Your worlds start from this sleep, and if you are tired you look tired. It changes no likelihood.', 'Dünyaların bu uykudan başlar ve yorgunsan yorgun görünürsün. Hiçbir ihtimali değiştirmez.'),
  },
  Konum: {
    file: '.json',
    where: either('If Timeline is on in Google Maps: on Android export it from Settings, Location, Location services, Timeline; on iPhone from Location and privacy in the Maps settings. Bring the file here.', 'Google Haritalar’da Zaman Çizelgesi açıksa: Android’de Ayarlar, Konum, Konum hizmetleri, Zaman Çizelgesi’nden; iPhone’da Haritalar’ın ayarlarında Konum ve gizlilik’ten dışa aktar. Çıkan dosyayı buraya getir.'),
    keeps: either('The file is read on this page and let go, it is sent nowhere. Only four numbers stay: how many days and hours a week you are at work, how many minutes the way takes, and how many nights in four weeks you were not at home. No address or place name stays. It is not written to your account and is deleted when you sign out.', 'Dosya bu sayfada okunur ve bırakılır, hiçbir yere gönderilmez. Yalnız dört sayı kalır: haftada kaç gün ve kaç saat işte olduğun, yolun kaç dakika sürdüğü, dört haftada kaç gece evde olmadığın. Adres ve yer adı kalmaz. Hesabına yazılmaz, çıkınca silinir.'),
    yes: either('I allow where I am to be read here and used in my worlds.', 'Nerede olduğumun burada okunmasına ve dünyalarımda kullanılmasına izin veriyorum.'),
    use: either('Your free hours are worked out from this, unless you told me otherwise.', 'Boş saatlerin buna göre hesaplanır, anlattığın bir şey varsa o geçerli.'),
  },
};
const ofSleep = (s: Sleep) => { const x = slept({ sleep: s }, s.at); return x ? [either(`${dot(x.usual)} hours a night`, `Gecede ${dot(x.usual)} saat`), ...(x.lately !== undefined ? [either(`${dot(x.lately)} hours in the last week`, `Son hafta ${dot(x.lately)} saat`)] : []), either(`${x.nights} of the last 28 nights were measured`, `Son 28 gecenin ${x.nights} tanesi ölçülmüş`)] : null; };
const ofPlace = (p: Place) => [...(p.days ? [either(`${dot(p.days)} days a week, ${p.hours} hours at work`, `Haftada ${dot(p.days)} gün, ${p.hours} saat işte`)] : [either('No workplace to be seen', 'İş yeri görünmüyor')]), ...(p.road ? [either(`${p.road} minutes on the way`, `Yol ${p.road} dakika`)] : []), p.away ? either(`${p.away} nights in four weeks away from home`, `Dört haftada ${p.away} gece evde değil`) : either('At home every night for four weeks', 'Dört haftadır her gece evde')];
/** What is about health, and about where they were: asked for by itself, read here, and taken back with one press. */
export function MeasuredFrom({ kind, back }: { kind: Kept; back: () => void }) {
  const h = HOW[kind], [has, keep] = useState<Measured | null>(() => measured()), [yes, agree] = useState(false), [part, tell] = useState<number | null>(null), [found, find] = useState<Measured | null>(null), [error, fail] = useState('');
  const kept = kind === 'Uyku' ? has?.sleep && ofSleep(has.sleep) : has?.place && ofPlace(has.place), lines = kind === 'Uyku' ? found?.sleep && ofSleep(found.sleep) : found?.place && ofPlace(found.place), Icon = kind === 'Uyku' ? Moon : MapPin;
  async function read(file: File) {
    fail(''); find(null); tell(0);
    try {
      if (kind === 'Uyku') { const s = await sleepFrom(file, Date.now(), tell); if (!s) throw Error(either('There is no measured sleep in the last three months.', 'Son üç ayda ölçülmüş bir uyku yok.')); if (!ofSleep(s)) throw Error(either('Too few nights were measured. At least fourteen are needed.', 'Ölçülen gece az. En az on dört gece gerek.')); find({ sleep: s }); }
      else { if (file.size > 400e6) throw Error(either('This file is too large.', 'Bu dosya çok büyük.')); let json: unknown; try { json = JSON.parse(await file.text()); } catch { throw Error(either('This is not a Timeline file.', 'Bu, Zaman Çizelgesi dosyası değil.')); } const p = placeFrom(json); if (!p) throw Error(either('I could not find a day with your home marked in it.', 'İçinde evinin işaretli olduğu bir gün bulamadım.')); find({ place: p }); }
    } catch (e) { fail(e instanceof Error && e.message ? e.message : either('The file could not be read.', 'Dosya okunamadı.')); } finally { tell(null); }
  }
  return (
    <div className="sheet">
      <button className="subtle" onClick={back}>{either('← Sources', '← Kaynaklar')}</button>
      <h1><Icon />{kind}</h1>
      {kept && !found && (
        <div className="importBox"><ul className="measured">{kept.map((x) => <li key={x}>{x}</li>)}</ul><p>{h.use}</p><button className="subtle" onClick={() => { keep(measure(kind === 'Uyku' ? { sleep: undefined } : { place: undefined })); agree(false); }}>{either('Delete this', 'Bunu sil')}</button></div>
      )}
      <p>{h.where}</p>
      <p>{h.keeps}</p>
      <fieldset className="importBox" disabled={part !== null}>
        <div className="checkList"><label><input type="checkbox" checked={yes} onChange={(e) => { agree(e.target.checked); if (!e.target.checked) find(null); }} /><span>{h.yes}</span></label></div>
        {yes && !found && <label className="filePick"><Upload />{either('Choose a file', 'Dosya seç')}<input type="file" accept={h.file} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void read(f); }} /></label>}
        {part !== null && <p role="status"><LoaderCircle className="spinner" />{either(' Reading', ' Okuyorum')}{part > 0.01 ? either(`, ${Math.round(part * 100)} percent`, `, yüzde ${Math.round(part * 100)}`) : ''}…</p>}
        {error && <p role="alert" className="warm">{error}</p>}
        {yes && found && lines && <><p>{either('From the file:', 'Dosyadan çıkan:')}</p><ul className="measured">{lines.map((x) => <li key={x}>{x}</li>)}</ul><button className="solid" onClick={() => { keep(measure(found)); find(null); agree(false); }}>{either('Use this', 'Bunu kullan')}</button>{' '}<button className="subtle" onClick={() => find(null)}>{either('Cancel', 'Vazgeç')}</button></>}
      </fieldset>
    </div>
  );
}
