import { Live, type Weights } from '@echo/brain';
import { readFileSync } from 'node:fs';
import { choseGame, weighGame } from '../src/lib/brain/games.ts';
import { forecast, decide, questions } from '../src/app/(village)/dashboard/forecast.ts';
import assert from 'node:assert/strict';
import test from 'node:test';
import { strToU8, zipSync } from 'fflate';
import { meetings, parseFile, records, summaries, unmarked } from '../src/app/(village)/dashboard/imports.ts';
import { askNearby, LOCAL_ONLY, readBy } from '../src/app/(village)/dashboard/nearby.ts';
import {
  empty,
  example,
  addBatch,
  neighbors,
  canPlay,
  type Profile,
  type Source,
} from '../src/app/(village)/dashboard/memory.ts';

async function upload(file: File, src: Source, p: Profile = empty('Ben')) {
  const drafts = await parseFile(src, file);
  return addBatch(p, records(src, drafts, p.items));
}

test('LinkedIn imports only profile sections and keeps stable identities across uploads', async () => {
  const zip = zipSync({
    'export/Profile.csv': strToU8(
      'First Name,Last Name,Headline,Address\nİpek,Öztürk,"Araştırmacı, tasarımcı",Private\n',
    ),
    'export/Positions.csv': strToU8('Company Name,Title,Started On\nStüdyo,Kurucu,2025'),
    'export/Education.csv': strToU8('School Name,Start Date,Degree Name\nBilkent,2021,Lisans'),
    'export/Skills.csv': strToU8('Name\nC++\nC#\nPython'),
    'export/Connections.csv': strToU8('First Name,Last Name\nPrivate,Contact'),
    'messages.csv': strToU8('Title,Description\nPrivate,Message'),
  });
  const file = new File([new Uint8Array(zip)], 'archive.zip');
  const drafts = await parseFile('LinkedIn', file);
  assert.equal(drafts.length, 6);
  assert.equal(drafts.find((d) => d.self)?.title, 'İpek Öztürk');
  assert.doesNotMatch(JSON.stringify(drafts), /Private/);
  const first = await upload(file, 'LinkedIn');
  assert.equal(first.items.length, 6);
  assert.equal(first.items.filter((n) => n.kind === 'skills').length, 3);
  assert.equal(first.items.find((n) => n.kind === 'education')?.title, 'Bilkent');
  assert.equal(first.items.find((n) => n.kind === 'career')?.title, 'Stüdyo · Kurucu');
  assert.ok(first.items.every(canPlay));
  const [a, b] = first.items;
  a.result = 'My outcome';
  a.links.push(b.id);
  const second = await upload(file, 'LinkedIn', first);
  assert.deepEqual(
    second.items.map((i) => i.id),
    first.items.map((i) => i.id),
  );
  assert.equal(second.items[0].result, a.result);
  assert.ok(second.items[0].links.includes(b.id));
  await assert.rejects(
    parseFile('LinkedIn', new File(['First Name,Last Name\nPrivate,Contact'], 'Connections.csv')),
  );
});

test('Turkish CV sections are categorized and auto-linked independent of import order', async () => {
  const cv = new File(
    ['Deneyim\nKampüs Atölyesi\nYetenekler\nRobotik\nEğitim\nBilkent Üniversitesi'],
    'cv.txt',
  );
  const event = new File(['Bilkent Üniversitesi için Robotik çalışması'], 'toplantı.md');
  for (const [a, b] of [
    [cv, event],
    [event, cv],
  ]) {
    const p = await upload(b, 'Dosyalar', await upload(a, 'Dosyalar'));
    const note = p.items.find((n) => n.kind === 'notes')!;
    assert.deepEqual(
      neighbors(p, note)
        .map((i) => i.title)
        .sort(),
      ['Ben', 'Bilkent Üniversitesi', 'Robotik'],
    );
  }
});

test('iCalendar gives an entry and its time, nobody and no place of it, and knows what was called off', async () => {
  const soon = new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10).replaceAll('-', '');
  const file = new File(
    [
      [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'BEGIN:VEVENT',
        'UID:one',
        'SUMMARY:Sunum',
        'DTSTART:' + soon + 'T080000Z',
        'LOCATION:Bilkent',
        'ATTENDEE;CN=Ece:mailto:test@example.com',
        'END:VEVENT',
        'BEGIN:VEVENT',
        'UID:two',
        'STATUS:CANCELLED',
        'SUMMARY:Cancelled',
        'DTSTART:' + soon + 'T120000Z',
        'END:VEVENT',
        'END:VCALENDAR',
      ].join('\r\n'),
    ],
    'test.ics',
  );
  // Nobody who was asked to it and no place comes with it (C181); what was called off is known as that.
  const p = await upload(file, 'Takvim', await upload(file, 'Takvim'));
  assert.deepEqual(p.items.map((n) => [n.title, n.state]), [['Cancelled', 'olmadi'], ['Sunum', undefined]]);
  assert.doesNotMatch(JSON.stringify(p), /@example.com|Bilkent|Ece/);
});

test('ChatGPT import follows the active branch and keeps only user text', async () => {
  const msg = (role: string, s: string, parent?: string) => ({
    parent,
    message: { author: { role }, content: { parts: [s] } },
  });
  const data = [
    {
      title: 'Sohbet',
      id: 't',
      mapping: {
        a: msg('user', 'Bir'),
        b: msg('assistant', 'Response', 'a'),
        c: msg('user', 'İki', 'b'),
        d: msg('user', 'Other', 'b'),
      },
      current_node: 'c',
    },
  ];
  const [draft] = await parseFile('ChatGPT', new File([JSON.stringify(data)], 'conversations.json'));
  assert.equal(draft.text, 'Bir\n\nİki');
});

test('Demo graph is self-contained and personal profiles start empty', () => {
  const p = example();
  const ids = new Set(['me', ...p.items.map((n) => n.id)]);
  assert.equal(ids.size, p.items.length + 1);
  for (const n of p.items) for (const target of n.links) assert.ok(ids.has(target), n.id + ' => ' + target);
  assert.deepEqual(empty('Ben').items, []);
});

const weights: Weights = JSON.parse(
  readFileSync(new URL('../public/brain/v1.json', import.meta.url), 'utf8'),
);

test('A real action corrects an earlier rehearsal without rewriting the original path', () => {
  const p = example(),
    n = p.items.find((i) => i.id === 'demo')!;
  const before = forecast(p, n, weights);
  assert.equal(decide(before, 'katki').choice, 1);
  const play = p.items.find((i) => i.id === 'pitch2')!;
  play.actualChoice = 2;
  const revised = forecast(p, n, weights);
  assert.equal(revised.rehearsed, 2);
  assert.equal(revised.reported, 1);
  assert.equal(decide(revised, 'katki').choice, 2);
  assert.equal(play.choice, 1);
  delete play.actualChoice;
  assert.deepEqual(forecast(p, n, weights), before);
});

test('Kept village state and in-session readings both reach the personal decision network', () => {
  const p = example(),
    n = p.items.find((i) => i.id === 'demo')!;
  p.items = p.items.filter((i) => i.kind !== 'plays');
  const blank = forecast(p, n, weights);
  const live = new Live({ weights });
  const q = questions.katki;
  for (let i = 0; i < 10; i++) assert.ok(choseGame(live, q.text, q.acts[2], 0));
  const signals = { katki: weighGame(live, q.text) };
  const saved = live.save();
  const before = saved.slice(0);
  const fromDisk = forecast(p, n, weights, saved),
    inSession = forecast(p, n, weights, saved, signals);
  assert.ok(fromDisk.moments > 0);
  assert.notDeepEqual(blank.voices, fromDisk.voices);
  assert.notDeepEqual(fromDisk.voices, inSession.voices);
  assert.equal(decide(inSession, 'katki').choice, 2);
  assert.equal(decide(fromDisk, 'katki').choice, 2);
  assert.deepEqual(before, saved);
  assert.deepEqual(forecast(p, n, weights), blank);
});

test('A new file is context, not a label. A correction teaches once, deletion rolls it back.', async () => {
  const p = await upload(
    new File(['Bugün toplantıda yeni sunumu üstlenmek istedim.'], 'Sunum.txt'),
    'Dosyalar',
  );
  const [n] = p.items;
  const start = forecast(p, n, weights);
  assert.equal(start.reported, 0);
  assert.equal(start.rehearsed, 0);
  assert.equal(start.documents, 1);
  const next = await upload(new File(['Sunum ve ekip toplantısı'], 'Sunum planı.md'), 'Dosyalar', p);
  assert.equal(forecast(next, n, weights).context[0].title, 'Sunum planı');
  next.items[0].actualChoice = 0;
  const trained = forecast(next, n, weights);
  assert.equal(trained.reported, 1);
  assert.notDeepEqual(trained.voices, start.voices);
  next.items.shift();
  assert.deepEqual(forecast(next, n, weights), start);
});

import { organize, understand, withoutItem, type Extracted } from '../src/app/(village)/dashboard/journal.ts';
import { graphItems, type Item } from '../src/app/(village)/dashboard/memory.ts';

const diary = (text: string, id = 'j1'): Item => ({
  id,
  kind: 'journal',
  src: 'Whisper',
  title: 'Sesli günlük',
  autoTitle: true,
  analysis: 'pending',
  at: '2026-02-10T08:00:00Z',
  links: ['me'],
  text,
});
const sampleJournal: Extracted = {
  baslik: 'Ayşe ile tanışma',
  kisiler: ['Ayşe', 'Deniz', 'Ece', 'Ben', 'Yusuf'],
  yerler: ['Bilkent Üniversitesi'],
  projeler: [],
  baglar: [],
};
test('Spoken diary links encounters to the right existing contact and preserves the evidence', () => {
  const item = diary(
    'Bilkent Üniversitesi’nde Ayşe ile buluştum. Ayşe beni Deniz’le tanıştırdı. Deniz ve Ece eski arkadaşlar.',
  );
  const ayse: Item = {
    ...diary('', 'a'),
    kind: 'people',
    title: 'Ayşe Kaya',
    analysis: undefined,
    src: 'El ile',
  };
  const p = organize(addBatch(empty('Ben'), [ayse, item]), item, [sampleJournal]);
  const [entry] = p.items;
  assert.equal(entry.analysis, 'done');
  assert.equal(entry.title, sampleJournal.baslik);
  assert.equal(p.items.length, 5);
  assert.equal(entry.ties?.length, 2);
  assert.equal(entry.ties?.[0].quote, 'Ayşe beni Deniz’le tanıştırdı.');
  const deniz = p.items.find((n) => n.title === 'Deniz')!;
  assert.ok(neighbors(p, ayse).includes(deniz));
  assert.ok(
    graphItems(p)
      .find((n) => n.id === 'a')
      ?.links.includes(deniz.id),
  );
  assert.ok(!ayse.links.includes(deniz.id));
  assert.deepEqual(
    withoutItem(p, item.id).items.map((n) => n.id),
    ['a'],
  );
});
test('Do not link unrelated, hypothetical, negated, or ambiguous pairs', () => {
  const t =
    'Ayşe ve Ece henüz tanışmadılar. Deniz ve Ece yarın tanışacak. Ayşe ile Deniz aynı sınıfta. Deniz ve Ece arkadaş değil.';
  const entry = diary(t);
  const p = organize(empty('Ben'), entry, [
    { ...sampleJournal, baglar: [{ a: 'Deniz', b: 'Ece', cumle: 'Deniz ve Ece arkadaş.' }] },
  ]);
  assert.equal(p.items[0].ties?.length, 0);
  const contacts = ['Deniz Ay', 'Deniz Su'].map((title, i): Item => ({
    ...diary('', String(i)),
    title,
    kind: 'people',
  }));
  const second = organize(addBatch(empty('Ben'), contacts), diary('Deniz ve Ece arkadaş.'), [sampleJournal]);
  assert.equal(second.items[0].ties?.length, 0);
  assert.equal(second.items.filter((n) => n.kind === 'people').length, 3);
});
test('Editing or undoing a diary only removes the connections it introduced', () => {
  const original = diary('Ayşe ve Deniz arkadaşlar.');
  const p = organize(empty('Ben'), original, [sampleJournal]);
  const second = diary('Ayşe geldi.', 'j2');
  const both = organize(p, second, [sampleJournal]);
  const edited = organize(both, { ...p.items[0], text: 'Ece geldi.' }, [sampleJournal]);
  assert.equal(edited.items[0].ties?.length, 0);
  assert.deepEqual(
    edited.items
      .filter((n) => n.kind === 'people')
      .map((n) => n.title)
      .sort(),
    ['Ayşe', 'Ece'],
  );
  assert.deepEqual(
    withoutItem(edited, 'j2').items.map((n) => n.title),
    [sampleJournal.baslik, 'Ece'],
  );
});
test('Away from one\'s own computer nothing said leaves the browser, and a key goes only to the door of the desk', async () => {
  const g = globalThis as { location?: unknown; fetch: unknown },
    was = [g.location, g.fetch];
  const sent: string[] = [];
  g.fetch = async (url: string) => (sent.push(url), Response.json({ baslik: 'x', notes: [{ id: 'not_1', title: '', at: '2026-12-28T10:00:00Z' }] }));
  try {
    for (const hostname of ['forenod.com', 'echovirtualworld.com', 'localhost.example.com', '192.168.1.5']) {
      g.location = { hostname };
      // The rules read the names in the page itself.
      const [read] = await understand('Bugün Ayşe ile buluştum.', new AbortController().signal);
      assert.deepEqual([read.kisiler, read.yerler], [['Ayşe'], []]);
      assert.deepEqual(sent, []);
      await assert.rejects(askNearby('scene', {}), { message: LOCAL_ONLY });
      assert.deepEqual(await meetings(' grn_ornek_anahtar ', []), [{ title: 'Görüşme', external: 'not_1', text: '', at: '2026-12-28T10:00:00Z' }]);
      assert.deepEqual(sent.splice(0), ['/api/masa/granola']);
    }
    g.location = { hostname: 'localhost' };
    await understand('Bugün Ayşe ile buluştum.', new AbortController().signal);
    assert.deepEqual(sent, ['/api/dashboard?source=journal']);
  } finally {
    [g.location, g.fetch] = was;
  }
});

test('Meetings are brought by the ones that were ticked: one without a summary ends nothing, one that is here is not ticked again', async () => {
  const g = globalThis as { location?: unknown; fetch: unknown }, was = [g.location, g.fetch], asked: string[] = [];
  let open = 0, most = 0;
  g.location = { hostname: 'forenod.com' };
  g.fetch = async (_: string, init: { body: string }) => {
    const { key, note } = JSON.parse(init.body); assert.equal(key, 'grn_ornek_anahtar'); asked.push(note); most = Math.max(most, ++open); await new Promise((r) => setTimeout(r, 2)); open--;
    if (!note) return Response.json({ notes: ['a', 'b'].map((id) => ({ id: 'not_' + id, title: 'Toplantı ' + id, at: '2026-12-20T09:00:00Z' })) });
    if (note === 'not_yok') return Response.json({ error: 'Bu notun özeti yok.' }, { status: 404 });
    if (note === 'not_kapali') return Response.json({ error: 'izin yok' }, { status: 403 });
    return Response.json({ summary: note === 'not_bos' ? ' ' : 'Özet ' + note, at: '2026-12-21T09:00:00Z' });
  };
  const pick = (...ids: string[]) => ids.map((id) => ({ title: id, external: 'not_' + id, text: '', at: '2026-12-20T09:00:00Z' }));
  try {
    const have = records('Granola', [{ title: 'Toplantı a', external: 'not_a', text: 'x' }], []);
    assert.deepEqual((await meetings('grn_ornek_anahtar', have)).map((d) => [d.external, !!d.shy]), [['not_a', true], ['not_b', false]]);
    const got = await summaries('grn_ornek_anahtar', pick('1', 'yok', '2', 'bos', '3', '4'));
    assert.deepEqual(got.map((d) => [d.text, d.at]), ['1', '2', '3', '4'].map((n) => ['Özet not_' + n + '.', '2026-12-21T09:00:00Z']), 'in the order they were ticked, on the day they were held');
    assert.ok(most <= 3, 'Granola takes five a second');
    await assert.rejects(summaries('grn_ornek_anahtar', pick('yok', 'bos')), { message: 'Seçtiğin notların özeti yok.' });
    await assert.rejects(summaries('grn_ornek_anahtar', pick('1', 'kapali')), { message: 'izin yok' });
    const [n] = records('Granola', got, []);
    assert.deepEqual([n.kind, n.src, n.external, n.at, n.links], ['meetings', 'Granola', 'not_1', '2026-12-21T09:00:00.000Z', ['me']]);
  } finally { [g.location, g.fetch] = was; }
});

test('A meeting is read as a meeting: whose desk it is is known by the name they have there, and is nobody else on the map', async () => {
  assert.equal(unmarked('### Launch\n- New **date** is January 19\n  * Tom books the test.\n\n---\n1. See [the plan](https://ornek.test/x)\n'), 'Launch:\nNew date is January 19.\nTom books the test.\nSee the plan.');
  const { readPlans } = await import('../src/app/api/dashboard/plans.ts'), { reading } = await import('../src/app/api/dashboard/readers.ts'), { read } = await import('../src/app/(village)/dashboard/journal.ts'), { toldOf } = await import('../src/app/(village)/dashboard/hinges.ts');
  const text = 'Next steps:\nDeniz to send the deck by Friday.\nNext sync on Tuesday, January 5 at 10:00.', asked: [string, string][] = [];
  const ask = async (system: string, turns: string[]) => (asked.push([system, turns.at(-1)!]), '3 | gorusme | Haftalık toplantı | Tuesday, January 5 at 10:00 | - | olacak');
  assert.deepEqual((await readPlans(text, [], ask, false, 'Deniz Er')).map((x) => [x.sort, x.when]), [['gorusme', 'Tuesday, January 5 at 10:00']]);
  await readPlans(text, [], ask, false, '|\n'); await readPlans(text, [], ask);
  assert.ok(asked[0][0].includes('bir toplantının özeti') && asked[0][1].startsWith('Defterin sahibi: Deniz Er.')); assert.ok(asked[1][1].startsWith('Defterin sahibi: adı bilinmiyor.')); assert.ok(!asked[2][0].includes('bir toplantının özeti'), 'a diary is read as it was');
  asked.length = 0; await reading('defter', { text, met: 'Deniz Er' }, ask); assert.ok(asked.some(([s]) => s.includes('bir toplantının özeti')));
  // Their desk goes by a user name, as many do; the meeting calls them Deniz.
  const g = globalThis as { location?: unknown; fetch: unknown }, was = [g.location, g.fetch], sent: { source: string; self?: string; met?: string }[] = [];
  let p = addBatch(empty('denizer7'), records('Granola', [{ title: 'Weekly sync', external: 'not_1', text, at: '2026-12-22T10:00:00Z', me: 'Deniz Er' }], []).map((n) => ({ ...n, analysis: 'pending' as const })));
  assert.match(toldOf(p)!.text, /görüşme özeti, içindeki Deniz Er kendisi/);
  g.location = { hostname: 'forenod.com' }; readBy(true, () => {});
  g.fetch = async (url: string, init: { body: string }) => { const source = url.split('source=')[1], b = JSON.parse(init.body); sent.push({ source, self: b.self, met: b.met }); return Response.json((await reading(source as never, b, async (s, t) => (/türü?/.test(s) && source === 'anla' && !b.things ? 'Deniz | kisi | katılan |\nTom | kisi | ekipten biri |' : 'yok'))) ?? {}); };
  try { await read(() => p, p.items.find((n) => n.external)!.id, new AbortController().signal, (x) => (p = x)); } finally { [g.location, g.fetch] = was; readBy(false, () => {}); }
  assert.equal(sent.find((x) => x.source === 'anla')?.self, 'Deniz Er'); assert.equal(sent.find((x) => x.source === 'defter')?.met, 'Deniz Er');
  assert.ok(!p.items.some((n) => n.kind === 'people' && /deniz/i.test(n.title)), p.items.map((n) => n.title).join());
});
