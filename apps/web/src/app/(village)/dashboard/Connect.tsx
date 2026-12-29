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
import { either, locale } from './tongue';

export const connectors = [
  {
    src: 'LinkedIn',
    icon: BriefcaseBusiness,
    tag: either('Profile PDF, CSV or ZIP archive', 'Profil PDF’i, CSV veya ZIP arşivi'),
    hint: either('Choose your own profile PDF, your LinkedIn data archive, or the Profile, Positions, Education and Skills CSV files. Messages and contact lists inside the ZIP are skipped. Files are read in your browser.', 'Kendi profil PDF’ini, LinkedIn veri arşivini veya Profile, Positions, Education ve Skills CSV dosyalarını seç. ZIP içindeki mesajlar ve kişi listeleri atlanır. Dosyalar tarayıcıda okunur.'),
    accept: '.pdf,.zip,.csv',
  },
  {
    src: 'Dosyalar',
    icon: Files,
    tag: either('CV, personal notes and documents', 'CV, kişisel notlar ve belgeler'),
    hint: either('Add PDF, DOCX, TXT, Markdown or JSON files that contain text. Files are read in your browser.', 'Metin içeren PDF, DOCX, TXT, Markdown veya JSON dosyalarını ekle. Dosyalar tarayıcıda okunur.'),
    accept: '.pdf,.docx,.txt,.md,.json',
  },
  {
    src: 'Granola',
    icon: Leaf,
    tag: either('Meeting notes', 'Toplantı notları'),
    hint: either('In Granola, get a key from Connectors, Personal API keys, and paste it here. Your last 30 meetings are listed, and only the summaries of the ones you choose are taken. Who attended and the conversation itself are not taken. What you take is read like something you told, and counts as one.', 'Granola’da Connectors, Personal API keys sayfasından bir anahtar al, buraya yapıştır. Son 30 görüşmen listelenir, yalnız seçtiklerinin özeti alınır. Kimlerin katıldığı ve konuşmanın kendisi alınmaz. Aldıkların bir anlatma gibi okunur ve öyle sayılır.'),
    accept: '.txt,.md',
  },
  {
    src: 'Whisper',
    icon: AudioLines,
    tag: either('Voice diary', 'Sesli günlük'),
    hint: either('Your voice is turned into text on this computer. Only the text you approve is kept. 5 minutes at most.', 'Ses bu bilgisayarda metne çevrilir. Yalnızca onayladığın metin saklanır. En fazla 5 dakika.'),
    accept: 'audio/*,video/mp4,.txt,.md',
  },
  {
    src: 'Takvim',
    icon: CalendarDays,
    tag: either('What is when', 'Ne zaman ne var'),
    hint: either('In Google Calendar on a computer: Settings, Import & export, Export, then bring the ZIP as it is. On a Mac, in the Calendar app: File, Export. Only an event’s name, time, repeats and whether it was cancelled are taken, for the last three months and the next six. Guests, places, links and notes are left out. What you take is read together with what you have told.', 'Google Takvim’de bilgisayardan Ayarlar, İçe ve dışa aktar, Dışa aktar: çıkan ZIP’i olduğu gibi getir. Mac’te Takvim uygulamasında Dosya, Dışa Aktar. Yalnız etkinliğin adı, saati, tekrarı ve iptal olup olmadığı alınır; son üç ay ve önündeki altı ay. Davetliler, yer, bağlantılar ve notlar atılır. Aldıkların, anlattıklarınla birlikte okunur.'),
    accept: '.ics,.zip',
  },
  {
    src: 'ChatGPT',
    icon: MessagesSquare,
    tag: either('Conversations you choose', 'Seçtiğin konuşmalar'),
    hint: either('Choose the conversations.json file from your export, or a text file. From the JSON, only your own messages are taken.', 'Dışa aktarımındaki conversations.json dosyasını veya bir metin dosyasını seç. JSON içinden yalnızca senin mesajların alınır.'),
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
    (sample ? either('What you approve is added to a separate personal profile. ', 'Onayladığın kayıtlar ayrı kişisel profiline eklenir. ') : '') +
    (online() ? either('Records are saved to your account.', 'Kayıtlar hesabına yazılır.') : either('Records are kept in this browser, not encrypted.', 'Kayıtlar bu tarayıcıda şifresiz saklanır.'));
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
      if (!result.length) throw Error(either('No readable record was found.', 'Okunabilir bir kayıt bulunamadı.'));
      set(result);
      // What its name may say of them that is nobody's business is theirs to tick.
      select(result.flatMap((d, i) => (d.shy ? [] : [i])));
    } catch (e) {
      fail(
        e instanceof Error && !(e instanceof SyntaxError)
          ? e.message
          : either('The file could not be read. Check its format.', 'Dosya okunamadı. Biçimini kontrol et.'),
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
            title: either('Voice diary · ', 'Sesli günlük · ') + new Date().toLocaleDateString(locale()),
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
      fail(either('The microphone could not be opened. Check the browser’s permission or choose a file.', 'Mikrofon açılamadı. Tarayıcı iznini kontrol et veya bir dosya seç.'));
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
      fail(e instanceof Error ? e.message : either('The recording could not be made.', 'Kayıt alınamadı.'));
    } finally {
      wait(false);
    }
  }
  if (upgrade)
    return (
      <div className="sheet">
        <h1>{either('Sources', 'Kaynaklar')}</h1>
        <p>{either('On Pro, your LinkedIn archive, calendar, CV and notes are added to your desk. On the free plan, telling is enough.', 'LinkedIn arşivin, takvimin, CV’n ve notların Pro’da masana eklenir. Ücretsiz planda anlatman yeter.')}</p>
        <button className="solid" onClick={upgrade}>{either('What is in Pro', 'Pro’da neler var')}</button>
      </div>
    );
  if (source === 'Uyku' || source === 'Konum') return <MeasuredFrom key={source} kind={source} back={() => pick(undefined)} />;
  if (!source || !def) {
    const has = measured();
    return (
      <div className="sheet">
        <h1>{either('Sources', 'Kaynaklar')}</h1>
        <p>{sampleNote}{either(' No account is ever connected by itself.', ' Hiçbir hesap kendiliğinden bağlanmaz.')}</p>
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
              <small>{count ? count + either(count === 1 ? ' personal record' : ' personal records', ' kişisel kayıt') : either('Connect', 'Bağla')}</small>
              <ChevronRight />
            </button>
          );
        })}
        {([['Uyku', Moon, either('Hours a night', 'Gecede kaç saat'), has?.sleep], ['Konum', MapPin, either('Where your week goes by', 'Haftan nerede geçiyor'), has?.place]] as const).map(([src, I, tag, on]) => (
          <button key={src} className="rowItem" onClick={() => pick(src)}>
            <I />
            <span>
              <strong>{src}</strong>
              <small>{tag}{either('. In this browser only', '. Yalnız bu tarayıcıda')}</small>
            </span>
            <small>{on ? either('In use', 'Kullanılıyor') : either('Connect', 'Bağla')}</small>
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
        {either('← Sources', '← Kaynaklar')}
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
              {either('Granola personal API key', 'Granola kişisel API anahtarı')}
              <input type="password" ref={token} autoComplete="off" placeholder="grn_…" />
            </label>
            <p>{either('The key is used only while asking Granola. It is not stored anywhere.', 'Anahtar yalnız Granola’ya sorarken kullanılır, hiçbir yere kaydedilmez.')}</p>
            <button className="solid" onClick={() => load(() => meetings(token.current!.value, items))}>
              {either('Get the latest notes', 'Son notları getir')}
            </button>
          </>
        )}
        {source === 'Takvim' && (nearby() || process.env.NEXT_PUBLIC_FORENOD_GOOGLE_ID) && (
          <>
            <label>
              {either('Google OAuth client ID', 'Google OAuth istemci kimliği')}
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
                    throw Error(either('Enter the Google client ID or choose an .ics file.', 'Google istemci kimliğini gir veya .ics dosyasını seç.'));
                  return calendar(token.current!.value.trim());
                })
              }
            >
              {either('Connect Google Calendar', 'Google Takvim’e bağlan')}
            </button>
          </>
        )}
        {source === 'Whisper' && (
          <button onClick={mic} className="solid">
            {record ? (
              <>
                <Square />
                {either('Stop recording', 'Kaydı bitir')}
              </>
            ) : (
              <>
                <Mic />
                {either('Start recording', 'Kayıt başlat')}
              </>
            )}
          </button>
        )}
        {!record && (
          <label className="filePick">
            <Upload />
            {either('Choose a file', 'Dosya seç')}
            <input
              type="file"
              multiple={source === 'LinkedIn' || source === 'Dosyalar' || source === 'Takvim'}
              accept={def.accept}
              onChange={(e) => {
                const files = Array.from(e.target.files || []);
                e.target.value = '';
                if (files.length)
                  void load(async () => {
                    if (files.length > 15) throw Error(either('Choose 15 files at most at a time.', 'Bir defada en çok 15 dosya seç.'));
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
            <LoaderCircle className="spinner" />{either(' Working…', ' İşleniyor…')}
          </p>
        )}
        {drafts.length > 0 && !record && (
          <>
            <p>
              {source === 'Takvim'
                ? drafts.some((d) => d.shy)
                  ? either('Only the ticked ones are taken. I left out the ones that look like they are about health, belief, politics or law. Tick them yourself if you like.', 'Yalnız işaretli olanlar alınır. Sağlık, inanç, siyaset ya da hukukla ilgili görünenleri işaretlemedim, istersen sen işaretle.')
                  : either('Only the ticked ones are taken.', 'Yalnız işaretli olanlar alınır.')
                : source === 'Granola'
                  ? either('Only the ticked ones are taken.', 'Yalnız işaretli olanlar alınır.')
                  : either('At most 250 records are shown. The first 16,000 characters of each text are taken.', 'En çok 250 kayıt gösterilir. Her metnin ilk 16.000 karakteri alınır.')}{' '}
              {drafts.some((d) => d.self) ? either('If you choose the profile row, your name on the map is updated too.', 'Profil satırını seçersen haritadaki adın da güncellenir.') : ''}
            </p>
            {drafts.length > 1 && (
              <button
                className="subtle"
                onClick={() => select(selected.length === drafts.length ? [] : drafts.map((_, i) => i))}
              >
                {selected.length === drafts.length ? either('Clear the selection', 'Seçimi kaldır') : either('Select all', 'Tümünü seç')}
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
                      {d.kind && <small className="warm">{d.self ? either('Profile name', 'Profil adı') : kinds[d.kind]}</small>}
                      {d.title}
                      <small>
                        {(source === 'Takvim' || (source === 'Granola' && d.external)) && d.at
                          ? new Date(d.at).toLocaleDateString(locale(), { day: 'numeric', month: 'long', weekday: 'long' }) + (source === 'Granola' ? (d.shy ? either(' · on your desk', ' · masanda var') : '') : d.text === 'Takvim kaydı' ? '' : ' · ' + d.text)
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
              {selected.length === drafts.length ? either('Take all', 'Hepsini al') : either('Take the selected', 'Seçilenleri al')} ({selected.length})
            </button>
          </>
        )}
      </fieldset>
      {brought > 0 && !drafts.length && (
        <button className="subtle" onClick={() => (sure ? (ask(false), drop()) : ask(true))}>
          <Trash2 />
          {sure ? either('Are you sure? Press again and all of them are deleted', 'Emin misin? Bir daha bas, hepsi silinsin') : either(`Delete the ${brought} records from your calendar`, `Takvimden gelen ${brought} kaydı sil`)}
        </button>
      )}
    </div>
  );
}
