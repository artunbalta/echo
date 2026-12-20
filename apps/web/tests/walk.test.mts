/**
 * An agent's wish carried out by the village's page (DECISIONS C125), from the page's side and the web app's.
 *
 * What is held: a wish is claimed before anything is done and by one page alone; what stands in the way is said and nothing
 * goes; what the page says of a walk is what Forenod takes, no more, and the fingerprint is the one Forenod looks for; a look,
 * a call back and a walk whose time is up each bring what there is, from the room or from the web app's record of it; news that
 * comes while something is being done is not lost; a no to the echo takes what Forenod has of it; the room's own report ends a
 * walk when no page is open, for the one it belongs to and nobody else; where it was and whom it was with goes along, by the names
 * the room has for them and without what it saw when it chose; and in all of it there is no word an agent could make an echo
 * bolder with.
 *
 * Run:  node --import tsx --test tests/walk.test.mts   (in apps/web)
 */
import { test } from "node:test";
import assert from "node:assert/strict";

import { allThingKinds, verbsOf } from "@echo/planet";
import { TALK_KIND, type AwayEntry, type Recap, type RecapLine } from "@echo/shared";
import { walks } from "@forenod/api";

import { Courier, fingerprint, type Ended, type Job, type Out, type Site, type Village, type Why } from "../src/lib/walk";
import { walkOver } from "../src/lib/walkOver";
import { ENGLISH, seenOf, type Words } from "../src/lib/walkWords";
import { momentWords, outcomeWords } from "../src/lib/knowable/say";
import { recapWords } from "../src/components/world/Recap";

const ME = "e1f3e0fc-1111-4222-8333-444455550003";
const T = Date.UTC(2026, 11, 20, 9);
const log: AwayEntry[] = [
  { at: T + 60_000, kind: "greeting", call: "greet-warm", p: 0.82, may: "act", did: "greet-warm" },
  { at: T + 120_000, kind: "lost-purse", call: "leave", p: 0.6, may: "watch", did: "on" },
  { at: T + 150_000, kind: "lost-purse", call: "on", p: 0.7, may: "watch", did: "on" },
  { at: T + 180_000, kind: TALK_KIND, call: "answer", p: 0.9, may: "act", did: "answer", said: "Morning." },
  { at: T + 200_000, kind: "no-such-moment", call: "x", p: 0.9, may: "act", did: "x" },
];
/** The room's story of the same walk: what it saw at a choice is in a line as long as its person's own page has it, and what is in the log is in it too. */
const recap: Recap = {
  metres: 641.4,
  lines: [
    { what: "went", at: T + 30_000, thing: "well", s: 72, m: "1.what.it.saw", chose: { goal: 3 } },
    { what: "went", at: T + 90_000, thing: "campfire" },
    { what: "with", at: T + 50_000, who: "Maren Holt", spoke: "both", s: 41 },
    { what: "with", at: T + 160_000, who: "Tor Vessen", s: 8 },
    { what: "did", at: T + 60_000, act: "greet-warm", e: { ...log[0]! } },
    { what: "did", at: T + 100_000, thing: "bench", act: "sit", s: 130, m: "1.what.it.saw", chose: { act: 1 } },
    { what: "left", at: T + 120_000, act: "leave", e: { ...log[1]! } },
    { what: "left", at: T + 140_000, who: "Tor Vessen", act: "give" },
  ],
  sealed: "c2VhbGVk",
};
const words = (lang: "en" | "tr"): Words => ({ moment: (k) => momentWords(lang, k, null).name, way: (k, c) => outcomeWords(lang, k, c), line: (l) => recapWords(lang, l) });
const OUT: Out = { cell: "84dcee5ffffffff", room: "KTRWM", place: "Drurnscree", how: "plays", since: T, until: T + 45 * 60_000 };

/** Forenod, as the page hears it: it goes by the same rules, and refuses what it would refuse. */
function forenod(walk: Job | null, on = true): Site & { walk: Job | null; on: boolean; said: { id: string; what: any }[]; free: boolean } {
  return {
    walk,
    on,
    said: [],
    /** nobody else has claimed it */ free: true,
    async ask() {
      return { on: this.on, walk: this.walk && { ...this.walk } };
    },
    async say(id, what) {
      const b = walks.FromPage.parse(what);
      if (b.state === "going" && !this.free) return false;
      this.said.push({ id, what: b });
      if (!this.walk) return true;
      if (b.state === "going") this.walk = { ...this.walk, state: "going" };
      else if (b.state === "out") this.walk = { id, state: "out", room: b.room, since: b.since, until: b.until, ...(this.walk.stop ? { stop: true } : {}) };
      else if (b.state === "seen") delete this.walk.look;
      else this.walk = null;
      return true;
    },
  };
}
function made(over: Partial<Village> = {}): Village & { did: string[] } {
  const did: string[] = [];
  const v: Village = {
    here: () => false,
    send: async () => OUT,
    look: async () => ({ log, recap }),
    back: async (): Promise<Ended | null> => ({ ended: T + 5 * 60_000, log, recap }),
    kept: async () => null,
    ...over,
  };
  return {
    did,
    here: v.here,
    send: async (r) => (did.push(`send ${r ?? ""}`.trim()), v.send(r)),
    look: async (r) => (did.push(`look ${r}`), v.look(r)),
    back: async (r) => (did.push(`back ${r}`), v.back(r)),
    kept: async (r, s) => (did.push(`kept ${r}`), v.kept(r, s)),
  };
}
const courier = (s: Site, v: Village, now = T + 60_000) => new Courier(s, v, (d) => seenOf(ENGLISH, d.log, d.recap), async () => ME, () => now);

test("a wish is claimed, done, and said to be done, with the fingerprint Forenod looks for", async () => {
  const s = forenod({ id: "wlk_1", state: "asked" });
  const v = made();
  await courier(s, v).turn();
  assert.deepEqual(v.did, ["send"]);
  assert.deepEqual(s.said.map((x) => x.what.state), ["going", "out"]);
  assert.deepEqual(s.said[1]!.what, { state: "out", ...OUT, who: walks.fingerprint("wlk_1", ME) });
  assert.equal(await fingerprint("wlk_1", ME), walks.fingerprint("wlk_1", ME));
  // who they are in the village is in nothing that is sent
  assert.ok(!JSON.stringify(s.said).includes(ME));
  // asked again, there is nothing to do
  await courier(s, v).turn();
  assert.equal(s.said.length, 2);
});

test("a room they named goes along; another page's claim is left alone; with nothing asked nothing is done", async () => {
  const v = made();
  await courier(forenod({ id: "wlk_1", state: "asked", room: "ABCDE" }), v).turn();
  assert.deepEqual(v.did, ["send ABCDE"]);
  const s = forenod({ id: "wlk_1", state: "asked" });
  s.free = false;
  const w = made();
  await courier(s, w).turn();
  assert.deepEqual([w.did, s.said], [[], []]);
  for (const job of [null, { id: "wlk_1", state: "going" } as Job, { id: "wlk_1", state: "out", room: "KTRWM", since: T, until: T + 45 * 60_000 } as Job]) {
    const q = forenod(job);
    await courier(q, w).turn();
    assert.deepEqual([w.did, q.said], [[], []]);
  }
});

test("somebody who is there themselves is not stood in for, and what stands in the way is said", async () => {
  const s = forenod({ id: "wlk_1", state: "asked" });
  const v = made({ here: () => true });
  await courier(s, v).turn();
  assert.deepEqual(v.did, []);
  assert.deepEqual(s.said[1]!.what, { state: "cannot", why: "here" });
  for (const why of ["no_yes", "nowhere", "offline", "full", "lost"] as Why[]) {
    const q = forenod({ id: "wlk_2", state: "asked" });
    await courier(q, made({ send: async () => why })).turn();
    assert.deepEqual(q.said[1]!.what, { state: "cannot", why });
  }
  const q = forenod({ id: "wlk_3", state: "asked" });
  await courier(q, made({ send: () => Promise.reject(new Error("the room went away")) })).turn();
  assert.deepEqual(q.said[1]!.what, { state: "cannot", why: "lost" });
});

const out = (more: Partial<Job> = {}): Job => ({ id: "wlk_1", state: "out", room: "KTRWM", since: T, until: T + 45 * 60_000, ...more });

test("a look and a call back bring what it did, in words", async () => {
  const s = forenod(out({ look: true }));
  await courier(s, made()).turn();
  assert.equal(s.said[0]!.what.state, "seen");
  assert.deepEqual(s.said[0]!.what.seen, seenOf(ENGLISH, log, recap));

  const b = forenod(out({ stop: true }));
  const v = made();
  await courier(b, v).turn();
  assert.deepEqual(v.did, ["back KTRWM"]);
  assert.deepEqual(b.said[0]!.what, { state: "back", ended: T + 5 * 60_000, seen: seenOf(ENGLISH, log, recap) });
});

test("where it came back by itself, the web app's record of it is told; and where there is none, only that it is over", async () => {
  const kept = async () => ({ ended: T + 44 * 60_000, log });
  for (const [job, now] of [[out(), T + 46 * 60_000], [out({ stop: true }), T + 60_000], [out({ look: true }), T + 60_000]] as const) {
    const s = forenod(job);
    await courier(s, made({ back: async () => null, look: async () => null, kept }), now).turn();
    assert.deepEqual(s.said.map((x) => x.what), [{ state: "back", ended: T + 44 * 60_000, seen: seenOf(ENGLISH, log) }]);
  }
  const none = forenod(out());
  await courier(none, made({ back: async () => null }), T + 50 * 60_000).turn();
  assert.deepEqual(none.said[0]!.what, { state: "back", ended: T + 45 * 60_000, seen: null });
  // the rooms do not answer and nothing is kept: it is still out, as far as anybody knows
  const dark = forenod(out({ look: true }));
  await courier(dark, made({ look: async () => null })).turn();
  assert.deepEqual(dark.said, []);
});

test("news that comes while it is being sent is looked at after, once", async () => {
  const s = forenod({ id: "wlk_1", state: "asked" });
  let go: (o: Out) => void = () => {};
  const v = made({ send: () => new Promise<Out>((ok) => (go = ok)) });
  const c = courier(s, v);
  const first = c.turn();
  for (let i = 0; i < 5; i++) await Promise.resolve();
  await new Promise((ok) => setTimeout(ok, 5));
  // called back before it has got there
  s.walk = { ...s.walk!, stop: true };
  const more = [c.turn(), c.turn()];
  go(OUT);
  await Promise.all([first, ...more]);
  assert.deepEqual(v.did, ["send", "back KTRWM"]);
  assert.deepEqual(s.said.map((x) => x.what.state), ["going", "out", "back"]);
});

test("a no to the echo: one that is out is out no more for Forenod, and nothing it did is told", async () => {
  const s = forenod(out());
  const c = courier(s, made());
  await c.forget();
  assert.equal(s.said.length, 0, "nobody asked whether it is switched on: nothing is said");
  await c.turn();
  await c.forget();
  assert.deepEqual(s.said[0]!.what, { state: "back", ended: T + 60_000, seen: null });
});

test("the words are the village's own, in both languages, and fit what Forenod takes", () => {
  const en = seenOf(words("en"), log), tr = seenOf(words("tr"), log), own = seenOf(ENGLISH, log);
  for (const seen of [en, tr, own]) assert.deepEqual(walks.Seen.parse(seen), seen);
  assert.equal(en.met.length, 3);
  assert.deepEqual(en.met.map((m) => [m.done, m.way !== null, m.sure]), [[true, true, 0.82], [false, true, 0.6], [false, false, 0.7]]);
  assert.deepEqual(en.said, ["Morning."]);
  assert.notEqual(en.met[0]!.what, tr.met[0]!.what);
  // what the route says, which has no browser, is what an English page says
  assert.deepEqual(own, en);
  const long = seenOf(ENGLISH, Array.from({ length: 200 }, (_, i) => ({ ...log[i % 4]!, at: T + i })));
  walks.Seen.parse(long);
  assert.equal(long.met.at(-1)!.at, T + 198);
});

test("where it was and whom it was with goes along in words, once each, and nothing of what it saw when it chose", () => {
  const en = seenOf(words("en"), log, recap), tr = seenOf(words("tr"), log, recap), own = seenOf(ENGLISH, log, recap);
  for (const seen of [en, tr, own]) assert.deepEqual(walks.Seen.parse(seen), seen);
  assert.deepEqual(own, en, "what the route says, which has no browser, is what an English page says");
  const s = en.story!, line = (l: { what: string; more: string }) => `${l.what} / ${l.more}`;
  assert.equal(s.metres, 641);
  assert.deepEqual(s.with.map(line), ["Maren Holt / spoke with it · near each other for 41 s", "Tor Vessen / near each other for 8 s"]);
  assert.equal(line(s.went[0]!), "The well / 1 min");
  // what the log has is told from the log
  assert.deepEqual([s.went.length, s.did.length, s.left.length, en.met.length], [2, 1, 1, 3]);
  assert.match(line(s.did[0]!), /^The bench \/ .+ · 2 min$/);
  assert.match(line(s.left[0]!), /^Tor Vessen \/ would have: ./);
  assert.notEqual(tr.story!.went[0]!.what, s.went[0]!.what);
  for (const seen of [en, tr]) assert.ok(!/what\.it\.saw|chose|c2VhbGVk/.test(JSON.stringify(seen)));
  // every kind of thing there is has a name a page and the route agree on
  for (const thing of allThingKinds()) {
    const same = (l: RecapLine) => assert.deepEqual(ENGLISH.line(l), recapWords("en", l), JSON.stringify(l));
    same({ what: "went", at: T, thing, s: 20 });
    for (const { id } of verbsOf(thing)) for (const what of ["did", "left"] as const) same({ what, at: T, thing, act: id, s: 300 });
  }
});

test("what an agent can ask for has no word in it for what an echo may do", () => {
  // a job as Forenod makes one, and everything this page does with it: go, look, back
  const keys = new Set(["id", "state", "room", "since", "until", "stop", "look"]);
  const all: Required<Job> = { id: "", state: "asked", room: "", since: 0, until: 0, stop: true, look: true };
  assert.deepEqual(new Set(Object.keys(all)), keys);
  assert.equal(made().send.length, 1);
});

test("a room's report is nobody's walk where Forenod was never asked anything", async () => {
  const had = process.env.DATABASE_URL;
  delete process.env.DATABASE_URL;
  await walkOver({ sub: ME, room: "KTRWM", until: T, log });
  assert.equal((globalThis as { __forenod?: unknown }).__forenod, undefined);
  if (had !== undefined) process.env.DATABASE_URL = had;
});
