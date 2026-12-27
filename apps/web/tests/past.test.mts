import assert from 'node:assert/strict';
import test from 'node:test';
import { past } from '../src/app/(village)/dashboard/past.ts';
import { envelopes, open, outcome, promises, score, seal } from '../src/app/(village)/dashboard/seal.ts';
import { join } from '../src/app/(village)/dashboard/account.ts';
import { BREATH, LEAST, MOST, due, honest, sew } from '../src/app/(village)/dashboard/ear.ts';
import { fromStory, organize } from '../src/app/(village)/dashboard/journal.ts';
import { alerts, empty, graphItems, type Item, type Profile } from '../src/app/(village)/dashboard/memory.ts';
import { listen } from '../src/app/(village)/dashboard/ahead.ts';
import { count, now, stories } from '../../../research/past/exam.mts';

const DAY = 864e5, T0 = Date.parse('2027-01-04T20:00:00Z'), story = stories.practice[0].text;
const page = (d: number, text: string, more: Partial<Item> = {}): Item => ({ id: 'u-d' + d, title: 'Günlük', kind: 'journal', text, at: new Date(T0 + d * DAY).toISOString(), src: 'El ile', links: ['me'], ...more });
const told = (text: string): Profile => { const e = page(0, text, { id: 'u-gecmis', kind: 'notes', story: true, title: 'Geçmişim' }), p = past(text, 2027); return organize({ ...empty(p.name ?? 'Ben'), items: [e] }, e, [fromStory(p)]); };

test('a life told in one go is understood', () => {
  const a = count(stories.practice, now), b = count(stories.held, now);
  assert.equal(a.right, a.all, a.missed.join('\n')); assert.ok(b.right >= 92 && b.all === 93, b.missed.join('\n'));
});
test('speech has no apostrophes and few stops: one friend stays one friend', () => {
  const p = past('Ben Baran. En yakın arkadaşım Tolga ama Tolgayla iki aydır konuşmuyoruz. Ablam Defne İzmir’de. Leyla hocam bana inandı. Geçen yıl zordu, Onu anlatmak istemem. Bir devizem var, haziranda bitiyor.', 2027);
  assert.deepEqual([...p.people].sort(), ['Defne', 'Leyla', 'Tolga']); assert.equal(p.roles.Defne, 'Ablan'); assert.equal(p.tips[0]?.do, 'Vize işini öne al.');
  assert.ok(!past('Trenle gittik. Arabayla döndük. Üniversiteyle ayrıldık.', 2027).people.length);
});
test('every suggestion stands on a sentence of their own', () => {
  for (const s of [...stories.practice, ...stories.held]) for (const t of past(s.text, s.year).tips) assert.ok(s.text.includes(t.quote.replace(/[.!…]+$/, '')), s.id + ': ' + t.quote);
});
test('what they told hangs on them, and a sister is the one they named', () => {
  let p = told(story); const names = p.items.filter((n) => n.kind === 'people').map((n) => n.title); assert.ok(names.includes('Defne') && !names.includes('Ablam'), names.join());
  const g = graphItems(p); assert.ok(!g.some((n) => n.story)); assert.ok(g.filter((n) => n.derived).every((n) => n.links.includes('me')));
  const e = page(1, 'Ablamla konuştum, iyi geldi.'); p = organize({ ...p, items: [...p.items, e] }, e, [{ baslik: '', ozet: '', kisiler: ['Ablam'], yerler: [], projeler: [], baglar: [] } as never]);
  assert.equal(p.items.filter((n) => n.kind === 'people').length, names.length); assert.ok(p.items.find((n) => n.id === e.id)!.links.includes(p.items.find((n) => n.title === 'Defne')!.id));
  assert.equal(alerts(told(story), false, T0).length, 0);
});
test('the first telling is enough: a line, the thoughts and their lives are there before any diary', () => {
  const l = listen(told(story), T0);
  assert.match(l.state.line, /Londra/); assert.ok(l.past!.tips.length >= 2); assert.equal(l.self.born, 2004);
  assert.deepEqual(l.past!.said.filter((w) => w.stand !== 'oldu').map((w) => w.wish).sort(), ['doktora', 'kendi']);
});
test('a promise is heard, a wish or the weather is not', () => {
  for (const [t, n] of [['Yarın spora gideceğim.', 1], ['Vize işini halletmem lazım.', 1], ['Raporu cumaya kadar teslim edeceğim.', 1], ['Belki sinemaya gideceğim.', 0], ['Ne yapacağım bilmiyorum.', 0], ['Yarın hava güzel olacak.', 0], ['Bugün iyi geçti.', 0], ['Artık şeker yemeyeceğim.', 0]] as const) assert.equal(promises(t, T0).length, n, t);
  assert.equal(promises('Vizem haziranda bitiyor, onu halletmem lazım.', T0)[0].text, 'Vizem haziranda bitiyor, onu halletmem lazım');
});
test('a later page opens the envelope', () => {
  for (const [a, b, want] of [['Yarın spora gideceğim.', 'Bugün spora gittim, iyi geldi.', true], ['Yarın spora gideceğim.', 'Spora gidemedim yine.', false], ['Yarın spora gideceğim.', 'Cem’le yemeğe gittik.', undefined], ['Bu akşam annemi arayacağım.', 'Annemi aramadım, unuttum.', false], ['Bu akşam annemi arayacağım.', 'Annemle konuştum.', true], ['Vize işini halletmem lazım.', 'Sonunda vizeyi hallettim.', true], ['Kitabı bitireceğim bu hafta.', 'Kitap bitti.', true]] as const) assert.equal(outcome(promises(a, T0)[0], b), want, a + ' / ' + b);
});
test('the guess is closed before the day, moves with what they did, and is counted beside a stranger’s', () => {
  let p = empty('X'); const day = (d: number, text: string) => { const n = page(d, text); p = { ...p, items: [...p.items, { ...n, seals: seal(p, text, Date.parse(n.at), n.id) }] }; };
  day(0, 'Yarın spora gideceğim.'); day(1, 'Spora gitmedim. Yarın spora gideceğim.'); day(2, 'Yine spora gitmedim. Yarın spora gideceğim.'); day(3, 'Spora gidemedim. Yarın spora gideceğim.');
  const all = envelopes(p, T0 + 3.1 * DAY); assert.equal(all.length, 4); assert.deepEqual(all.map((o) => o.did), [false, false, false, undefined]);
  for (let i = 1; i < all.length; i++) assert.ok(all[i].p < all[i - 1].p); assert.equal(all[3].late, false); assert.equal(envelopes(p, T0 + 6 * DAY)[3].late, true);
  const s = score(all); assert.equal(s.n, 3); assert.equal(s.did, 0); assert.ok(s.hit > s.base && s.off < s.baseOff);
  assert.deepEqual(open([{ quote: 'Bir de vizem bitiyor, onu halletmem lazım.' }, { quote: 'Gece geç yatıyorum.' }], [{ ...all[0], text: 'Vizem bitiyor, onu halletmem lazım', did: true }]).map((t) => t.quote), ['Gece geç yatıyorum.']);
});
test('two copies of one desk become one, and what was erased stays erased', () => {
  const a = { ...empty('Ben'), items: [page(0, 'bir')], updated: 10 }, b = { ...empty('Baran'), items: [page(0, 'eski'), page(1, 'iki')], updated: 5 };
  const j = join(a, b)!; assert.equal(j.name, 'Baran'); assert.deepEqual(j.items.map((n) => n.text), ['iki', 'bir']); assert.deepEqual(join(b, a)!.items.length, 2); assert.equal(join(null, b), b); assert.equal(join(null, null), null);
  // A browser that was left open and worked on after the erasing: only what is newer than that comes along.
  const late = Date.parse(page(0, '').at) + 1000; assert.deepEqual(join({ ...empty('Baran'), wiped: late, updated: late }, { ...b, updated: late + 9 })!.items.map((n) => n.text), ['iki']);
  assert.equal(join({ ...empty('Baran'), wiped: T0 + 9 * DAY, updated: T0 + 9 * DAY }, b)!.items.length, 0); assert.equal(join(b, { ...empty('Baran'), wiped: T0 + 9 * DAY, updated: T0 + 9 * DAY })!.items.length, 0);
});
test('listening is cut at a breath and never in a word that is still coming', () => {
  assert.equal(due({ spoke: true, since: 0, loud: 0 }, LEAST - 1), false); assert.equal(due({ spoke: true, since: 0, loud: LEAST }, LEAST + BREATH - 1), false); assert.equal(due({ spoke: true, since: 0, loud: LEAST }, LEAST + BREATH + 1), true); assert.equal(due({ spoke: true, since: 0, loud: MOST }, MOST + 1), true);
  assert.equal(honest('Altyazı M.K.'), ''); assert.equal(honest('Bugün iyiydi. İzlediğiniz için teşekkür ederim.'), 'Bugün iyiydi.');
  assert.equal(sew(['Ablamı aradım', '', 'Geçen yıl zordu.', 'Sonra geçti']), 'Ablamı aradım. Geçen yıl zordu. Sonra geçti'); assert.equal(sew(['Annem ve', 'babam geldi']), 'Annem ve babam geldi');
});
test('what somebody is to them is not what they do for a living', () => {
  for (const t of ['Perşembe danışmanım Derya ile görüşeceğim.', 'Müdürüm çok iyi biri.', 'Avukatım yarın arayacak.', 'Öğretmenim beni çok severdi.', 'Eskiden doktordum.']) assert.equal(past(t, 2026).job, undefined, t);
  for (const [t, job] of [['Ben doktorum.', 'Doktor'], ['Ben avukatım, kendi büromda.', 'Avukat'], ['Yazılımcıyım.', 'Yazılımcı'], ['Lisede öğretmenim, on yıldır.', 'Öğretmen'], ['Takım lideriyim.', 'Takım lideri'], ['Üç yıldır garsonum.', 'Garson']]) assert.equal(past(t, 2026).job, job, t);
});
