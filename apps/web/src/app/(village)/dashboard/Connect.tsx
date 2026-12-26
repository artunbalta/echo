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
  SquarePen,
} from 'lucide-react';
import { type Draft, calendar, granola, parseFile, records, transcribe } from './imports';
import { LOCAL_ONLY, nearby } from './nearby';
import { type Item, type Source, kinds } from './memory';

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
    hint: 'Kişisel API anahtarınla son notları listele veya bir toplantı metni seç. Sadece seçtiğin özetler alınır.',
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
    tag: 'Etkinlik ve mekânlar',
    hint: 'Bir iCalendar dosyası seç veya Google Takvim’den geçen 7 ve gelecek 30 günün etkinliklerine salt okunur erişim ver.',
    accept: '.ics',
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
}: {
  items: Item[];
  pick: (s: Source | undefined) => void;
  source?: Source;
  save: (n: Item[], name?: string) => void;
  sample: boolean;
}) {
  const [drafts, set] = useState<Draft[]>([]),
    [selected, select] = useState<number[]>([]),
    [busy, wait] = useState(false),
    [error, fail] = useState(''),
    [record, recording] = useState(false);
  const [editing, edit] = useState<number>();
  const draft = editing !== undefined ? drafts[editing] : undefined;
  function revise(changes: Partial<Draft>) {
    set((ds) => ds.map((d, i) => (i === editing ? { ...d, ...changes } : d)));
  }
  const token = useRef<HTMLInputElement>(null),
    recorder = useRef<MediaRecorder | null>(null),
    active = useRef(true),
    timer = useRef(0);
  const def = connectors.find((c) => c.src === source);
  const sampleNote =
    (sample ? 'Onayladığın kayıtlar ayrı kişisel profiline eklenir. ' : '') +
    'Kayıtlar bu tarayıcıda şifresiz saklanır.';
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
    edit(undefined);
    try {
      const result = await get();
      if (!result.length) throw Error('Okunabilir bir kayıt bulunamadı.');
      set(result);
      select(result.length === 1 ? [0] : []);
      edit(result.length === 1 ? 0 : undefined);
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
      const batch: Draft[] = [];
      for (const i of selected) {
        const d = drafts[i];
        if (d.external && source === 'Granola' && !d.text) {
          const { summary } = await granola(token.current!.value, d.external);
          batch.push({ ...d, text: summary });
        } else batch.push(d);
      }
      if (active.current) save(records(source!, batch, items), batch.find((d) => d.self)?.title);
    } catch (e) {
      fail(e instanceof Error ? e.message : 'Kayıt alınamadı.');
    } finally {
      wait(false);
    }
  }
  if (!source || !def)
    return (
      <div className="sheet">
        <h1>Kaynaklar</h1>
        <p>{sampleNote} Hiçbir hesap kendiliğinden bağlanmaz.</p>
        {connectors.map(({ src, icon: Icon, tag }) => {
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
      </div>
    );
  const Icon = def.icon;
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
            <p>Anahtar kaydedilmez. Yerel sunucu üzerinden Granola’ya gönderilir.</p>
            <button
              className="solid"
              onClick={() =>
                load(async () => {
                  const data = await granola(token.current!.value);
                  return data.notes.map((n: { title: string; id: string; at?: string }) => ({
                    title: n.title || 'Görüşme',
                    external: n.id,
                    text: '',
                    at: n.at,
                  }));
                })
              }
            >
              Son notları getir
            </button>
          </>
        )}
        {source === 'Takvim' && (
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
              multiple={source === 'LinkedIn' || source === 'Dosyalar'}
              accept={def.accept}
              onChange={(e) => {
                const files = Array.from(e.target.files || []);
                e.target.value = '';
                if (files.length)
                  void load(async () => {
                    if (files.length > 15) throw Error('Bir defada en çok 15 dosya seç.');
                    const all: Draft[] = [];
                    for (const file of files) all.push(...(await parseFile(source, file)));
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
              En çok 250 kayıt gösterilir. Her metnin ilk 16.000 karakteri alınır.{' '}
              {source === 'Takvim'
                ? 'Takvimden etkinlik adı, tarihi, yeri ve adı görünen katılımcılar eklenir.'
                : ''}{' '}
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
                <div className={i === editing ? 'reviewing' : ''} key={i}>
                  <label>
                    <input
                      type="checkbox"
                      checked={selected.includes(i)}
                      onChange={() => {
                        const next = selected.includes(i)
                          ? selected.filter((n) => n !== i)
                          : [...selected, i];
                        select(next);
                        edit(next.includes(i) ? i : next.at(-1));
                      }}
                    />
                    <span>
                      {d.kind && <small className="warm">{d.self ? 'Profil adı' : kinds[d.kind]}</small>}
                      {d.title}
                      <small>{d.place || d.text.slice(0, 90)}</small>
                      {!!d.people?.length && <small>{d.people.slice(0, 50).join(', ')}</small>}
                    </span>
                  </label>
                  <button
                    title={'Önizle ve düzenle · ' + d.title}
                    onClick={() => edit(editing === i ? undefined : i)}
                  >
                    <SquarePen />
                  </button>
                </div>
              ))}
            </div>
            {draft && (
              <>
                <div className="flexLine">
                  <small>
                    {selected.includes(editing!) ? 'İçe aktarılacak' : 'Önizleme · Kayıt seçilmedi'}
                  </small>
                  <button className="subtle end" onClick={() => edit(undefined)}>
                    Düzenlemeyi kapat
                  </button>
                </div>
                <label>
                  {draft.self ? 'Profil adı' : 'Başlık'}
                  <input
                    maxLength={draft.self ? 48 : 120}
                    value={draft.title}
                    onChange={(e) => revise({ title: e.target.value })}
                  />
                </label>
                {draft.kind && !draft.self && (
                  <label>
                    Kategori
                    <select
                      value={draft.kind}
                      onChange={(e) => revise({ kind: e.target.value as Item['kind'] })}
                    >
                      {Object.entries(kinds).map(([key, label]) => (
                        <option key={key} value={key}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {draft.place !== undefined && (
                  <label>
                    Mekân
                    <input value={draft.place || ''} onChange={(e) => revise({ place: e.target.value })} />
                  </label>
                )}
                {!!draft.people?.length && (
                  <label>
                    Katılımcılar · Her satıra bir kişi
                    <textarea
                      rows={2}
                      value={draft.people.slice(0, 50).join('\n')}
                      onChange={(e) => revise({ people: e.target.value.split('\n') })}
                    />
                  </label>
                )}
                {!(draft.external && source === 'Granola') && (
                  <label>
                    İçerik
                    <textarea
                      rows={5}
                      value={draft.text}
                      onChange={(e) => revise({ text: e.target.value })}
                    />
                  </label>
                )}
              </>
            )}
            <button
              className="solid"
              disabled={!selected.length || selected.some((i) => !drafts[i].title.trim())}
              onClick={commit}
            >
              <FileText />
              Seçilenleri ekle ({selected.length})
            </button>
          </>
        )}
      </fieldset>
    </div>
  );
}
