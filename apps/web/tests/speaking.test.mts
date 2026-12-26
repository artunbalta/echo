import assert from 'node:assert/strict';
import test from 'node:test';
import { dictate, fetchPack, sentences, wayHere, wayNow, whose, type Recogniser, type Trouble } from '../src/app/(village)/dashboard/voice.ts';
import { wishes } from '../src/app/(village)/dashboard/hear.ts';
const g = globalThis as unknown as { SpeechRecognition?: unknown; location?: unknown }, tick = () => new Promise((r) => setTimeout(r, 1));
class Fake implements Recogniser {
  static all: Fake[] = []; lang = ''; continuous = false; interimResults = false; processLocally = false; stopped = false; onresult: Recogniser['onresult'] = null; onerror: Recogniser['onerror'] = null; onend: Recogniser['onend'] = null;
  constructor() { Fake.all.push(this); } start() {} stop() { this.stopped = true; setTimeout(() => this.onend?.(), 0); } abort() { this.onend?.(); }
  hears(...parts: [string, boolean][]) { this.onresult?.({ results: parts.map(([transcript, isFinal]) => ({ isFinal, 0: { transcript } })) }); }
}
const open = (local = true, android = false) => { Fake.all = []; const seen: string[] = [], wrong: [Trouble, string][] = []; return { seen, wrong, d: dictate({ local, say: (s) => seen.push(s), fail: (t, s) => wrong.push([t, s]) }, () => new Fake(), android), now: () => Fake.all.at(-1)! }; };

test('what is said is kept through the silences the browser stops at', async () => {
  const v = open(); assert.deepEqual([v.now().lang, v.now().continuous, v.now().processLocally], ['tr-TR', true, true]);
  v.now().hears(['bugün işe gittim', true], ['akşam', false]); assert.equal(v.seen.at(-1), 'Bugün işe gittim. Akşam'); v.now().hears(['bugün işe gittim', true], ['akşam yine doktora düşündüm', true]); v.now().onend!();
  assert.equal(Fake.all.length, 2); v.now().hears(['sonra uyudum', false]); const text = await v.d.stop(); assert.equal(text, 'Bugün işe gittim. Akşam yine doktora düşündüm. Sonra uyudum.'); assert.equal(Fake.all.length, 2, 'it does not start again once finished'); assert.deepEqual(wishes(text).map((w) => w.wish), ['doktora']);
});
test('on Android it listens a sentence at a time, or everything is heard twice', () => { const v = open(false, true); assert.equal(v.now().continuous, false); assert.equal(v.now().processLocally, false); v.d.cancel(); assert.equal(Fake.all.length, 1); });
test('no permission says so; a service that fails gives back what it had heard', async () => {
  const a = open(); a.now().onerror!({ error: 'not-allowed' }); a.now().onend!(); assert.deepEqual(a.wrong, [['izin', '']]); assert.equal(Fake.all.length, 1);
  const b = open(); b.now().hears(['yoruldum', true]); b.now().onerror!({ error: 'network' }); assert.deepEqual(b.wrong, [['hizmet', 'Yoruldum.']]);
  const c = open(); c.now().onerror!({ error: 'no-speech' }); assert.equal(c.wrong.length, 0); for (let i = 0; i < 6; i++) c.now().onend!(); assert.deepEqual(c.wrong, [['hizmet', '']], 'one that only ever ends is given up on'); await tick();
});
test('speech has no full stops, and gets them where a thought ends', () => {
  assert.equal(sentences(['bugün ofiste uzun bir gündü eve dönerken yine doktora yapmayı düşündüm bilmiyorum akşam umutla sahilde yürüdük çok iyi geldi']), 'Bugün ofiste uzun bir gündü eve dönerken yine doktora yapmayı düşündüm. Bilmiyorum. Akşam umutla sahilde yürüdük. Çok iyi geldi');
  assert.equal(sentences(['tüm gün yardım ettim ama hayatım değişmedi düşündüm ki eğitim önemli']), 'Tüm gün yardım ettim ama hayatım değişmedi düşündüm ki eğitim önemli'); assert.equal(sentences(['Ofiste', 'çok yoruldum', ' eve geldim ', '']), 'Ofiste çok yoruldum. Eve geldim.'); assert.equal(sentences([]), ''); });
test('the device comes before anybody’s service, and one’s own computer before both', async () => {
  const was = [g.SpeechRecognition, g.location]; const at = async (hostname: string, state?: string) => { g.location = { hostname }; g.SpeechRecognition = state === undefined ? undefined : Object.assign(class extends Fake {}, state ? { available: async (o: { langs: string[]; processLocally: boolean }) => (assert.deepEqual(o, { langs: ['tr-TR'], processLocally: true }), state) } : {}); return wayHere(); };
  assert.deepEqual([await at('localhost', 'available'), await at('forenod.com', 'available'), await at('forenod.com', 'downloadable'), await at('forenod.com', 'unavailable'), await at('forenod.com', ''), await at('forenod.com')], ['near', 'device', 'pack', 'browser', 'browser', 'none']); [g.SpeechRecognition, g.location] = was;
  let asked = 0; g.location = { hostname: 'forenod.com' }; g.SpeechRecognition = Object.assign(class extends Fake {}, { available: async () => (asked++, 'available') }); assert.equal(wayNow(), 'ask'); assert.equal(asked, 0, 'opening the page asks the browser nothing'); [g.SpeechRecognition, g.location] = was;
  assert.deepEqual([whose('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0) CriOS/130 Safari/604'), whose('Mozilla/5.0 (Macintosh) Version/18 Safari/605'), whose('Mozilla/5.0 (Linux; Android 15) Chrome/140 Mobile Safari/537')], ['Apple', 'Apple', 'Google']);
});
test('a download that never comes is not waited for', async () => { const was = g.SpeechRecognition; g.SpeechRecognition = Object.assign(class extends Fake {}, { install: () => new Promise(() => {}) }); assert.equal(await fetchPack(20), false); g.SpeechRecognition = Object.assign(class extends Fake {}, { install: async () => true }); assert.equal(await fetchPack(20), true); g.SpeechRecognition = was; });
