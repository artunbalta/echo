import { LoaderCircle, MapPin, Moon, Upload } from 'lucide-react';
import { useState } from 'react';
import { measure, measured, placeFrom, sleepFrom, slept, type Measured, type Place, type Sleep } from './measured';

export type Kept = 'Uyku' | 'Konum';
const dot = (x: number) => String(x).replace('.', ',');
const HOW: Record<Kept, { file: string; where: string; keeps: string; yes: string; use: string }> = {
  Uyku: {
    file: '.zip,.xml',
    where: 'iPhone’da Sağlık uygulamasını aç, sağ üstte fotoğrafına bas, en alttan bütün sağlık verilerini dışa aktar. Çıkan ZIP’i buraya getir. Uykun saatle ya da telefonla ölçülmüyorsa içinde bir şey olmaz.',
    keeps: 'Dosya bu sayfada okunur ve bırakılır, hiçbir yere gönderilmez. Yalnız her gece kaç saat uyuduğun kalır, o da bu tarayıcıda. Hesabına yazılmaz, çıkınca silinir.',
    yes: 'Uykum sağlık bilgisidir. Burada okunmasına ve dünyalarımda kullanılmasına izin veriyorum.',
    use: 'Dünyaların bu uykudan başlar ve yorgunsan yorgun görünürsün. Hiçbir ihtimali değiştirmez.',
  },
  Konum: {
    file: '.json',
    where: 'Google Haritalar’da Zaman Çizelgesi açıksa: Android’de Ayarlar, Konum, Konum hizmetleri, Zaman Çizelgesi’nden; iPhone’da Haritalar’ın ayarlarında Konum ve gizlilik’ten dışa aktar. Çıkan dosyayı buraya getir.',
    keeps: 'Dosya bu sayfada okunur ve bırakılır, hiçbir yere gönderilmez. Yalnız dört sayı kalır: haftada kaç gün ve kaç saat işte olduğun, yolun kaç dakika sürdüğü, dört haftada kaç gece evde olmadığın. Adres ve yer adı kalmaz. Hesabına yazılmaz, çıkınca silinir.',
    yes: 'Nerede olduğumun burada okunmasına ve dünyalarımda kullanılmasına izin veriyorum.',
    use: 'Boş saatlerin buna göre hesaplanır, anlattığın bir şey varsa o geçerli.',
  },
};
const ofSleep = (s: Sleep) => { const x = slept({ sleep: s }, s.at); return x ? [`Gecede ${dot(x.usual)} saat`, ...(x.lately !== undefined ? [`Son hafta ${dot(x.lately)} saat`] : []), `Son 28 gecenin ${x.nights} tanesi ölçülmüş`] : null; };
const ofPlace = (p: Place) => [...(p.days ? [`Haftada ${dot(p.days)} gün, ${p.hours} saat işte`] : ['İş yeri görünmüyor']), ...(p.road ? [`Yol ${p.road} dakika`] : []), p.away ? `Dört haftada ${p.away} gece evde değil` : 'Dört haftadır her gece evde'];
/** What is about health, and about where they were: asked for by itself, read here, and taken back with one press. */
export function MeasuredFrom({ kind, back }: { kind: Kept; back: () => void }) {
  const h = HOW[kind], [has, keep] = useState<Measured | null>(() => measured()), [yes, agree] = useState(false), [part, tell] = useState<number | null>(null), [found, find] = useState<Measured | null>(null), [error, fail] = useState('');
  const kept = kind === 'Uyku' ? has?.sleep && ofSleep(has.sleep) : has?.place && ofPlace(has.place), lines = kind === 'Uyku' ? found?.sleep && ofSleep(found.sleep) : found?.place && ofPlace(found.place), Icon = kind === 'Uyku' ? Moon : MapPin;
  async function read(file: File) {
    fail(''); find(null); tell(0);
    try {
      if (kind === 'Uyku') { const s = await sleepFrom(file, Date.now(), tell); if (!s) throw Error('Son üç ayda ölçülmüş bir uyku yok.'); if (!ofSleep(s)) throw Error('Ölçülen gece az. En az on dört gece gerek.'); find({ sleep: s }); }
      else { if (file.size > 400e6) throw Error('Bu dosya çok büyük.'); let json: unknown; try { json = JSON.parse(await file.text()); } catch { throw Error('Bu, Zaman Çizelgesi dosyası değil.'); } const p = placeFrom(json); if (!p) throw Error('İçinde evinin işaretli olduğu bir gün bulamadım.'); find({ place: p }); }
    } catch (e) { fail(e instanceof Error && e.message ? e.message : 'Dosya okunamadı.'); } finally { tell(null); }
  }
  return (
    <div className="sheet">
      <button className="subtle" onClick={back}>← Kaynaklar</button>
      <h1><Icon />{kind}</h1>
      {kept && !found && (
        <div className="importBox"><ul className="measured">{kept.map((x) => <li key={x}>{x}</li>)}</ul><p>{h.use}</p><button className="subtle" onClick={() => { keep(measure(kind === 'Uyku' ? { sleep: undefined } : { place: undefined })); agree(false); }}>Bunu sil</button></div>
      )}
      <p>{h.where}</p>
      <p>{h.keeps}</p>
      <fieldset className="importBox" disabled={part !== null}>
        <div className="checkList"><label><input type="checkbox" checked={yes} onChange={(e) => { agree(e.target.checked); if (!e.target.checked) find(null); }} /><span>{h.yes}</span></label></div>
        {yes && !found && <label className="filePick"><Upload />Dosya seç<input type="file" accept={h.file} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void read(f); }} /></label>}
        {part !== null && <p role="status"><LoaderCircle className="spinner" /> Okuyorum{part > 0.01 ? `, yüzde ${Math.round(part * 100)}` : ''}…</p>}
        {error && <p role="alert" className="warm">{error}</p>}
        {yes && found && lines && <><p>Dosyadan çıkan:</p><ul className="measured">{lines.map((x) => <li key={x}>{x}</li>)}</ul><button className="solid" onClick={() => { keep(measure(found)); find(null); agree(false); }}>Bunu kullan</button>{' '}<button className="subtle" onClick={() => find(null)}>Vazgeç</button></>}
      </fieldset>
    </div>
  );
}
