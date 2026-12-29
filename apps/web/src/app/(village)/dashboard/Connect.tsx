import { useEffect, useRef, useState } from 'react';
import {
  BriefcaseBusiness,
  Files,
  AudioLines,
  CalendarDays,
  FileText,
  Leaf,
  Mic,
  Square,
  Upload,
  MessagesSquare,
  ChevronRight,
  LoaderCircle,
  MapPin,
  Moon,
  Trash2,
} from 'lucide-react';
import { type Draft, calendar, meetings, parseFile, records, summaries, transcribe } from './imports';
import { online } from './account';
import { LOCAL_ONLY, nearby } from './nearby';
import { type Item, type Source, kinds } from './memory';
import { measured } from './measured';
import { MeasuredFrom, type Kept } from './FromPhone';

export const connectors = [
  {
    src: 'LinkedIn',
    icon: BriefcaseBusiness,
    tag: 'Profil PDF’i, CSV veya ZIP arşivi',
    hint: 'Kendi profil PDF’ini, LinkedIn veri arşivini veya Profile, Positions, Education ve Skills CSV dosyalarını seç. ZIP içindeki mesajlar ve kişi listeleri atlanır. Dosyalar tarayıcıda okunur.',
    accept: '.pdf,.zip,.csv',
  },
  {
    src: 'Dosyalar',
    icon: Files,
    tag: 'CV, kişisel notlar ve belgeler',
    hint: 'Metin içeren PDF, DOCX, TXT, Markdown veya JSON dosyalarını ekle. Dosyalar tarayıcıda okunur.',
    accept: '.pdf,.docx,.txt,.md,.json',
  },
  {
    src: 'Granola',
    icon: Leaf,
    tag: 'Toplantı notları',
    hint: 'Granola’da Connectors, Personal API keys sayfasından bir anahtar al, buraya yapıştır. Son 30 görüşmen listelenir, yalnız seçtiklerinin özeti alınır. Kimlerin katıldığı ve konuşmanın kendisi alınmaz. Aldıkların bir anlatma gibi okunur ve öyle sayılır.',
    accept: '.txt,.md',
  },
  {
    src: 'Whisper',
    icon: AudioLines,
    tag: 'Sesli günlük',
    hint: 'Ses bu bilgisayarda metne çevrilir. Yalnızca onayladığın metin saklanır. En fazla 5 dakika.',
    accept: 'audio/*,video/mp4,.txt,.md',
  },
  {
    src: 'Takvim',
    icon: CalendarDays,
    tag: 'Ne zaman ne var',
    hint: 'Google Takvim’de bilgisayardan Ayarlar, İçe ve dışa aktar, Dışa aktar: çıkan ZIP’i olduğu gibi getir. Mac’te Takvim uygulamasında Dosya, Dışa Aktar. Yalnız etkinliğin adı, saati, tekrarı ve iptal olup olmadığı alınır; son üç ay ve önündeki altı ay. Davetliler, yer, bağlantılar ve notlar atılır. Aldıkların, anlattıklarınla birlikte okunur.',
    accept: '.ics,.zip',
  },
  {
    src: 'ChatGPT',
    icon: MessagesSquare,
    tag: 'Seçtiğin konuşmalar',
    hint: 'Dışa aktarımındaki conversations.json dosyasını veya bir metin dosyasını seç. JSON içinden yalnızca senin mesajların alınır.',
    accept: '.json,.txt,.md',
  },
] as const;
export function Connect({
  items,
  pick,
  source,
  save,
  sample,
  drop,
  upgrade,
}: {
  items: Item[];
  pick: (s: Source | Kept | undefined) => void;
  source?: Source | Kept;
  save: (n: Item[], name?: string) => void;
  sample: boolean;
  /** Everything a calendar brought is taken back, with what was worked out from it. */
  drop: () => void;
  /** Their plan has no files of other apps in it: where it says what does. */
  upgrade?: () => void;
}) {
  const [drafts, set] = useState<Draft[]>([]),
    [selected, select] = useState<number[]>([]),
    [busy, wait] = useState(false),
    [error, fail] = useState(''),
    [record, recording] = useState(false),
    [sure, ask] = useState(false);
  const token = useRef<HTMLInputElement>(null),
    recorder = useRef<MediaRecorder | null>(null),
    active = useRef(true),
    timer = useRef(0);
  const def = connectors.find((c) => c.src === source);
  const sampleNote =
    (sample ? 'Onayladığın kayıtlar ayrı kişisel profiline eklenir. ' : '') +
    (online() ? 'Kayıtlar hesabına yazılır.' : 'Kayıtlar bu tarayıcıda şifresiz saklanır.');
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
      window.clearTimeout(timer.current);
      recorder.current?.stream.getTracks().forEach((t) => t.stop());
    };
  }, []);
  async function load(get: () => Promise<Draft[]>) {
    fail('');
    wait(true);
    set([]);
    select([]);
    try {
      const result = await get();
      if (!result.length) throw Error('Okunabilir bir kayıt bulunamadı.');
      set(result);
      // What its name may say of them that is nobody's business is theirs to tick.
      select(result.flatMap((d, i) => (d.shy ? [] : [i])));
    } catch (e) {
      fail(
        e instanceof Error && !(e instanceof SyntaxError)
          ? e.message
          : 'Dosya okunamadı. Biçimini kontrol et.',
      );
    } finally {
      wait(false);
    }
  }
  async function mic() {
    if (record) {
      recorder.current?.stop();
      return;
    }
    fail('');
    if (!nearby()) return fail(LOCAL_ONLY);
    let input: MediaStream | undefined;
    try {
      const stream = (input = await navigator.mediaDevices.getUserMedia({ audio: true }));
      if (!active.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const r = new MediaRecorder(stream),
        chunks: Blob[] = [];
      recorder.current = r;
      r.ondataavailable = (e) => chunks.push(e.data);
      r.onstop = () => {
        window.clearTimeout(timer.current);
        stream.getTracks().forEach((t) => t.stop());
        if (!active.current) return;
        recording(false);
        void load(async () => [
          {
            title: 'Sesli günlük · ' + new Date().toLocaleDateString('tr-TR'),
            text: await transcribe(new Blob(chunks, { type: r.mimeType })),
          },
        ]);
      };
      r.start();
      timer.current = window.setTimeout(() => {
        if (r.state === 'recording') r.stop();
      }, 299000);
      recording(true);
    } catch {
      input?.getTracks().forEach((t) => t.stop());
      fail('Mikrofon açılamadı. Tarayıcı iznini kontrol et veya bir dosya seç.');
    }
  }
  async function commit() {
    wait(true);
    fail('');
    try {
      const picked = selected.map((i) => drafts[i]),
        batch = source === 'Granola' && picked.every((d) => d.external) ? await summaries(token.current!.value, picked) : picked;
      if (active.current) save(records(source as Source, batch, items), batch.find((d) => d.self)?.title);
    } catch (e) {
      fail(e instanceof Error ? e.message : 'Kayıt alınamadı.');
    } finally {
      wait(false);
    }
  }
  if (upgrade)
    return (
      <div className="sheet">
        <h1>Kaynaklar</h1>
        <p>LinkedIn arşivin, takvimin, CV’n ve notların Pro’da masana eklenir. Ücretsiz planda anlatman yeter.</p>
        <button className="solid" onClick={upgrade}>Pro’da neler var</button>
      </div>
    );
  if (source === 'Uyku' || source === 'Konum') return <MeasuredFrom key={source} kind={source} back={() => pick(undefined)} />;
  if (!source || !def) {
    const has = measured();
    return (
      <div className="sheet">
        <h1>Kaynaklar</h1>
        <p>{sampleNote} Hiçbir hesap kendiliğinden bağlanmaz.</p>
        {/* A recording is written down here by a program of one's own computer. On the live site the microphone of the desk does it. */}
        {connectors.filter((c) => c.src !== 'Whisper' || nearby()).map(({ src, icon: Icon, tag }) => {
          const count = items.filter((i) => i.src === src).length;
          return (
            <button key={src} className="rowItem" onClick={() => pick(src)}>
              <Icon />
              <span>
                <strong>{src}</strong>
                <small>{tag}</small>
              </span>
              <small>{count ? count + ' kişisel kayıt' : 'Bağla'}</small>
              <ChevronRight />
            </button>
          );
        })}
        {([['Uyku', Moon, 'Gecede kaç saat', has?.sleep], ['Konum', MapPin, 'Haftan nerede geçiyor', has?.place]] as const).map(([src, I, tag, on]) => (
          <button key={src} className="rowItem" onClick={() => pick(src)}>
            <I />
            <span>
              <strong>{src}</strong>
              <small>{tag}. Yalnız bu tarayıcıda</small>
            </span>
            <small>{on ? 'Kullanılıyor' : 'Bağla'}</small>
            <ChevronRight />
          </button>
        ))}
      </div>
    );
  }
  const Icon = def.icon, brought = source === 'Takvim' ? items.filter((i) => i.src === 'Takvim' && i.external && !i.filled).length : 0;
  return (
    <div className="sheet">
      <button className="subtle" onClick={() => pick(undefined)}>
        ← Kaynaklar
      </button>
      <h1>
        <Icon />
        {source}
      </h1>
      <p>
        {def.hint} {sampleNote}
      </p>
      <fieldset disabled={busy} className="importBox">
        {source === 'Granola' && (
          <>
            <label>
              Granola kişisel API anahtarı
              <input type="password" ref={token} autoComplete="off" placeholder="grn_…" />
            </label>
            <p>Anahtar yalnız Granola’ya sorarken kullanılır, hiçbir yere kaydedilmez.</p>
            <button className="solid" onClick={() => load(() => meetings(token.current!.value, items))}>
              Son notları getir
            </button>
          </>
        )}
        {source === 'Takvim' && (nearby() || process.env.NEXT_PUBLIC_FORENOD_GOOGLE_ID) && (
          <>
            <label>
              Google OAuth istemci kimliği
              <input
                ref={token}
                placeholder="…apps.googleusercontent.com"
                defaultValue={process.env.NEXT_PUBLIC_FORENOD_GOOGLE_ID || ''}
              />
            </label>
            <button
              className="solid"
              onClick={() =>
                load(async () => {
                  if (!token.current!.value.trim())
                    throw Error('Google istemci kimliğini gir veya .ics dosyasını seç.');
                  return calendar(token.current!.value.trim());
                })
              }
            >
              Google Takvim’e bağlan
            </button>
          </>
        )}
        {source === 'Whisper' && (
          <button onClick={mic} className="solid">
            {record ? (
              <>
                <Square />
                Kaydı bitir
              </>
            ) : (
              <>
                <Mic />
                Kayıt başlat
              </>
            )}
          </button>
        )}
        {!record && (
          <label className="filePick">
            <Upload />
            Dosya seç
            <input
              type="file"
              multiple={source === 'LinkedIn' || source === 'Dosyalar' || source === 'Takvim'}
              accept={def.accept}
              onChange={(e) => {
                const files = Array.from(e.target.files || []);
                e.target.value = '';
                if (files.length)
                  void load(async () => {
                    if (files.length > 15) throw Error('Bir defada en çok 15 dosya seç.');
                    const all: Draft[] = [];
                    for (const file of files) all.push(...(await parseFile(source as Source, file)));
                    return all.slice(0, 250);
                  });
              }}
            />
          </label>
        )}
        {error && (
          <p role="alert" className="warm">
            {error}
          </p>
        )}
        {busy && (
          <p role="status">
            <LoaderCircle className="spinner" /> İşleniyor…
          </p>
        )}
        {drafts.length > 0 && !record && (
          <>
            <p>
              {source === 'Takvim'
                ? drafts.some((d) => d.shy)
                  ? 'Yalnız işaretli olanlar alınır. Sağlık, inanç, siyaset ya da hukukla ilgili görünenleri işaretlemedim, istersen sen işaretle.'
                  : 'Yalnız işaretli olanlar alınır.'
                : source === 'Granola'
                  ? 'Yalnız işaretli olanlar alınır.'
                  : 'En çok 250 kayıt gösterilir. Her metnin ilk 16.000 karakteri alınır.'}{' '}
              {drafts.some((d) => d.self) ? 'Profil satırını seçersen haritadaki adın da güncellenir.' : ''}
            </p>
            {drafts.length > 1 && (
              <button
                className="subtle"
                onClick={() => select(selected.length === drafts.length ? [] : drafts.map((_, i) => i))}
              >
                {selected.length === drafts.length ? 'Seçimi kaldır' : 'Tümünü seç'}
              </button>
            )}
            <div className="checkList importList">
              {drafts.map((d, i) => (
                <div key={i}>
                  <label>
                    <input
                      type="checkbox"
                      checked={selected.includes(i)}
                      onChange={() => {
                        select(selected.includes(i) ? selected.filter((n) => n !== i) : [...selected, i]);
                      }}
                    />
                    <span>
                      {d.kind && <small className="warm">{d.self ? 'Profil adı' : kinds[d.kind]}</small>}
                      {d.title}
                      <small>
                        {(source === 'Takvim' || (source === 'Granola' && d.external)) && d.at
                          ? new Date(d.at).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' }) + (source === 'Granola' ? (d.shy ? ' · masanda var' : '') : d.text === 'Takvim kaydı' ? '' : ' · ' + d.text)
                          : d.place || d.text.slice(0, 90)}
                      </small>
                      {!!d.people?.length && <small>{d.people.slice(0, 50).join(', ')}</small>}
                    </span>
                  </label>
                </div>
              ))}
            </div>
            <button
              className="solid"
              disabled={!selected.length || selected.some((i) => !drafts[i].title.trim())}
              onClick={commit}
            >
              <FileText />
              {selected.length === drafts.length ? 'Hepsini al' : 'Seçilenleri al'} ({selected.length})
            </button>
          </>
        )}
      </fieldset>
      {brought > 0 && !drafts.length && (
        <button className="subtle" onClick={() => (sure ? (ask(false), drop()) : ask(true))}>
          <Trash2 />
          {sure ? 'Emin misin? Bir daha bas, hepsi silinsin' : `Takvimden gelen ${brought} kaydı sil`}
        </button>
      )}
    </div>
  );
}
