import { type Source, type Item, type Kind, uid } from './memory';
import { askNearby, nearby } from './nearby';
import { worded } from './words';
import { either } from './tongue';
export type Draft = {
  kind?: Kind;
  self?: boolean;
  title: string;
  text: string;
  external?: string;
  at?: string;
  place?: string;
  people?: string[];
  /** How they are called in it themselves. */
  me?: string;
  /** Out of another calendar (`almanac.ts`): how long, how often, a whole day, called off, and whether it is left to them to tick. */
  long?: number;
  times?: number[];
  whole?: true;
  off?: true;
  shy?: true;
};
export const when = (value?: string) =>
  value && Number.isFinite(Date.parse(value)) ? new Date(value).toISOString() : new Date().toISOString();
export function records(src: Source, drafts: Draft[], existing: Item[]): Item[] {
  const refs = new Map(existing.map((n) => [n.kind + '-' + n.title.toLocaleLowerCase('tr'), n.id]));
  const additions: Item[] = [];
  const ref = (title: string, kind: 'people' | 'places', at: string) => {
    const key = kind + '-' + title.toLocaleLowerCase('tr');
    let id = refs.get(key);
    if (!id) {
      id = 'u-' + uid();
      refs.set(key, id);
      additions.push({
        id,
        title: title.slice(0, 120),
        kind,
        at,
        src,
        links: ['me'],
        text: kind === 'places' ? either('Place of an event', 'Etkinlik konumu') : either('Taking part in an event', 'Etkinlik katılımcısı'),
      });
    }
    return id;
  };
  for (const draft of drafts) {
    const at = when(draft.at),
      links = ['me'];
    if (draft.place) links.push(ref(draft.place, 'places', at));
    for (const person of (draft.people ?? []).slice(0, 50))
      if (person.trim()) links.push(ref(person.trim(), 'people', at));
    const old = draft.external
      ? existing.find((x) => x.src === src && x.external === draft.external)
      : undefined;
    additions.push({
      id: old?.id || 'u-' + uid(),
      kind:
        draft.kind ??
        (src === 'Takvim'
          ? 'events'
          : src === 'Granola'
            ? 'meetings'
            : src === 'Whisper'
              ? 'journal'
              : 'notes'),
      src,
      title: draft.self ? either('LinkedIn profile', 'LinkedIn profili') : draft.title.slice(0, 120),
      text: (draft.self ? draft.title + ' · ' + draft.text : draft.text).slice(0, 16000),
      external: draft.external,
      at,
      links,
      ...(draft.me ? { me: draft.me } : {}),
      ...(draft.long ? { long: draft.long } : {}),
      ...(draft.times ? { times: draft.times } : {}),
      ...(draft.whole ? { whole: true as const } : {}),
      ...(draft.off ? { state: 'olmadi' as const } : {}),
    });
  }
  return additions;
}
export async function parseFile(src: Source, file: File): Promise<Draft[]> {
  if (file.size > 40 * 1024 * 1024) throw Error(either('Choose a file smaller than 40 MB.', '40 MB’tan küçük bir dosya seç.'));
  if (src === 'LinkedIn' || src === 'Dosyalar') {
    const { profileFile } = await import('./profileFiles');
    return profileFile(file);
  }
  const title = file.name.replace(/\.[^.]+$/, '');
  if (src === 'Whisper' && !/\.(txt|md)$/i.test(file.name)) {
    const text = await transcribe(file);
    return [{ title, text }];
  }
  if (src === 'Takvim') {
    // One calendar, or all of them as Google gives them: nothing else in the archive is opened.
    const { entries, shown } = await import('./almanac'),
      now = Date.now();
    let books: string[];
    if (/\.zip$/i.test(file.name)) {
      const { unzipSync, strFromU8 } = await import('fflate');
      books = Object.values(unzipSync(new Uint8Array(await file.arrayBuffer()), { filter: (f) => /\.ics$/i.test(f.name) && f.originalSize < 60e6 })).map((b) => strFromU8(b));
      if (!books.length) throw Error(either('There is no calendar file (.ics) in the archive.', 'Arşivde takvim dosyası (.ics) yok.'));
    } else books = [await file.text()];
    const all = (await Promise.all(books.map((b) => entries(b, now)))).flat();
    if (!all.length) throw Error(either('No record in the last three months or the next six.', 'Son üç ayda ve önündeki altı ayda bir kayıt yok.'));
    return shown(all, now);
  }
  const body = await file.text();
  if (src === 'ChatGPT' && file.name.toLowerCase().endsWith('.json')) {
    type Turn = {
      parent?: string;
      message?: { author?: { role?: string }; content?: { parts?: unknown[] } };
    };
    type Thread = {
      id: string;
      title: string;
      create_time?: number;
      mapping: Record<string, Turn>;
      current_node: string;
    };
    const rows: Thread[] = JSON.parse(body);
    return rows
      .slice(0, 250)
      .map((c) => {
        const prompts: string[] = [],
          seen = new Set<string>();
        let id: string | undefined = c.current_node;
        while (id && !seen.has(id)) {
          seen.add(id);
          const t: Turn = c.mapping[id];
          if (!t) break;
          if (t.message?.author?.role === 'user')
            prompts.unshift((t.message.content?.parts || []).filter((x) => typeof x === 'string').join(' '));
          id = t.parent;
        }
        return {
          title: c.title || either('Chat', 'Sohbet'),
          text: prompts.join('\n\n').slice(0, 16000),
          external: c.id,
          at: c.create_time ? new Date(c.create_time * 1000).toISOString() : undefined,
        };
      })
      .filter((c) => c.text);
  }
  return [{ title, text: body.slice(0, 16000) }];
}
async function local(url: string, init: RequestInit) {
  const res = await askNearby(url, {
    ...init,
    headers: { 'x-forenod': 'local', ...init.headers },
  });
  const data = await res.json();
  if (!res.ok) throw Object.assign(Error(worded(data.error || '') || either('It could not be completed.', 'İşlem tamamlanamadı.')), { status: res.status });
  return data;
}
/** On the live site it goes through the desk's own door, for whoever is signed in; Granola answers no other page's browser (C183). */
async function granola(token: string, note?: string) {
  const init = { method: 'POST', cache: 'no-store' as const, body: JSON.stringify({ key: token.trim(), note }) };
  if (nearby()) return local('granola', { ...init, headers: { 'Content-Type': 'application/json' } });
  const r = await fetch('/api/masa/granola', { ...init, headers: { 'Content-Type': 'application/json' } }), data = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(Error(worded(data.error || '') || either('Granola could not be reached.', 'Granola’ya ulaşılamadı.')), { status: r.status });
  return data;
}
/** The last thirty, by name and day. What is here already is left to them to tick again. */
export async function meetings(token: string, items: readonly Item[]): Promise<Draft[]> {
  const { me, notes } = (await granola(token)) as { me?: string; notes: { id: string; title: string; at: string }[] }, had = new Set(items.filter((n) => n.src === 'Granola').map((n) => n.external));
  return notes.map((n) => ({ title: n.title || either('Meeting', 'Görüşme'), external: n.id, text: '', at: n.at, ...(me ? { me } : {}), ...(had.has(n.id) ? { shy: true as const } : {}) }));
}
/** A summary comes in headings and dots. It is kept as it reads: a line for each thing said, and a stop at its end. */
export const unmarked = (s: string) => s.replace(/\r/g, '').split('\n').map((l) => l.replace(/^\s*(?:#+|[-*•]|\d+[.)])\s+/, (m) => (/#/.test(m) ? '\u0001' : '')).replace(/\*\*|__|`/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').trim()).filter((l) => /[\p{L}\d]/u.test(l)).map((l) => (l[0] === '\u0001' ? l.slice(1).replace(/[:.]*$/, ':') : /[.!?:…]$/.test(l) ? l : l + '.')).join('\n');
/** What each of them comes to, a few at a time: Granola takes five a second. One that has no summary is passed over, and does not end the others. */
export async function summaries(token: string, picked: readonly Draft[]): Promise<Draft[]> {
  const out: (Draft | null)[] = [];
  let n = 0;
  await Promise.all(Array.from({ length: 3 }, async () => {
    while (n < picked.length) {
      const i = n++, d = picked[i];
      const got = (await granola(token, d.external).catch((e) => { if ((e as { status?: number }).status === 404) return null; throw e; })) as { summary: string; at: string } | null;
      out[i] = got?.summary.trim() ? { ...d, text: unmarked(got.summary), at: got.at || d.at } : null;
    }
  }));
  const found = out.filter((d) => d !== null);
  if (!found.length) throw Error(either('The notes you chose have no summary.', 'Seçtiğin notların özeti yok.'));
  return found;
}
async function samples(context: AudioContext, blob: Blob) {
  const audio = await context.decodeAudioData(await blob.arrayBuffer());
  if (audio.duration > 300) throw Error(either('Choose a recording of at most 5 minutes.', 'En fazla 5 dakikalık bir kayıt seç.'));
  const pcm = new Int16Array(audio.length);
  for (let j = 0; j < audio.numberOfChannels; j++) {
    const channel = audio.getChannelData(j);
    for (let i = 0; i < pcm.length; i++)
      pcm[i] += (Math.min(1, Math.max(-1, channel[i])) * 32767) / audio.numberOfChannels;
  }
  return pcm;
}
/** Everything that was said, heard again from the start by the slower and better listener, who is told the names it may meet. */
export async function transcribeAll(blobs: Blob[], names: string[]): Promise<string> {
  const context = new AudioContext({ sampleRate: 16000 }),
    most = 16000 * 280;
  try {
    const groups: Int16Array[][] = [[]];
    let n = 0;
    for (const b of blobs) {
      const pcm = await samples(context, b);
      if (n && n + pcm.length > most) {
        groups.push([]);
        n = 0;
      }
      groups.at(-1)!.push(pcm);
      n += pcm.length;
    }
    const out: string[] = [];
    for (const g of groups) {
      const all = new Int16Array(g.reduce((s, x) => s + x.length, 0));
      let at = 0;
      for (const x of g) {
        all.set(x, at);
        at += x.length;
      }
      // The names go in a header: an address is written down in logs.
      const { text } = await local('whisper&lang=tr&iyi=1', {
        body: all,
        headers: { 'Content-Type': 'audio/pcm', 'x-forenod-names': encodeURIComponent(names.join(', ').slice(0, 480)) },
      });
      out.push(text);
    }
    return out.filter(Boolean).join(' ');
  } finally {
    await context.close();
  }
}
/** One piece of it. The names it may meet are told here too: a name nobody told it of is the word it gets wrong most (C166). */
export async function transcribe(blob: Blob, turkish = false, names: string[] = []): Promise<string> {
  const context = new AudioContext({ sampleRate: 16000 });
  try {
    const pcm = await samples(context, blob);
    const { text } = await local(turkish ? 'whisper&lang=tr' : 'whisper', {
      body: pcm,
      headers: { 'Content-Type': 'audio/pcm', ...(names.length ? { 'x-forenod-names': encodeURIComponent(names.join(', ').slice(0, 480)) } : {}) },
    });
    if (!text) throw Error(either('No speech was heard in the recording.', 'Kayıtta konuşma algılanmadı.'));
    return text;
  } finally {
    await context.close();
  }
}

interface GIS {
  accounts: {
    oauth2: {
      initTokenClient: (options: {
        client_id: string;
        scope: string;
        callback: (res: { access_token?: string }) => void;
        error_callback: () => void;
      }) => { requestAccessToken: () => void };
    };
  };
}
export async function calendar(clientId: string): Promise<Draft[]> {
  const get = () => (window as Window & { google?: GIS }).google;
  if (!get()) {
    await new Promise<void>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.onload = () => resolve();
      script.onerror = () => reject(Error(either('The Google sign-in window could not be opened.', 'Google oturum penceresi açılamadı.')));
      document.head.append(script);
    });
  }
  const token = await new Promise<string>((resolve, reject) => {
    const fail = () => reject(Error(either('Calendar access was not given, or the window was closed.', 'Takvime izin verilmedi veya oturum kapandı.')));
    get()!
      .accounts.oauth2.initTokenClient({
        client_id: clientId,
        scope: 'https://www.googleapis.com/auth/calendar.events.readonly',
        callback: (r) => (r.access_token ? resolve(r.access_token) : fail()),
        error_callback: fail,
      })
      .requestAccessToken();
  });
  const { BACK, DAY, FIELDS, ON, rows, shown } = await import('./almanac'),
    now = Date.now(),
    all: Parameters<typeof rows>[0] = [];
  // Only the name, the times and whether it was called off are asked for: who else is in it never gets here.
  for (let page = '', n = 0; n < 5; n++) {
    const params = new URLSearchParams({ singleEvents: 'true', showDeleted: 'true', maxResults: '2500', fields: FIELDS, timeMin: new Date(now - BACK * DAY).toISOString(), timeMax: new Date(now + ON * DAY).toISOString(), ...(page ? { pageToken: page } : {}) });
    const response = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events?' + params, { headers: { Authorization: 'Bearer ' + token }, cache: 'no-store' });
    if (!response.ok) throw Error(either('Google Calendar could not be read. Check what the app is allowed to do.', 'Google Takvim okunamadı. Uygulama iznini kontrol et.'));
    const data = await response.json();
    all.push(...(data.items ?? []));
    page = data.nextPageToken ?? '';
    if (!page) break;
  }
  return shown(rows(all, now), now);
}
