/**
 * C132: what the village says means something. Two villagers answer each other as who they are, a line
 * at a time, never the same line twice; a passer-by never hears a pair open with the same thing twice in a
 * day; and a villager talking with the stranger answers what was just said, remembers them, and does not
 * repeat themselves.
 *
 * Run:  node --import tsx --test apps/web/tests/talk.test.mts
 */
import test from "node:test";
import assert from "node:assert/strict";

import type { Deed, Person, Weather } from "@echo/planet";
import { LINE_S, lineAt, timed, turnToward } from "../src/game/world/exchange";

const CELL = "843f6a1ffffffff";
const DAY = 12588;

async function villageOn(cell: string, day: number) {
  const { createRequire } = await import("node:module");
  const require_ = createRequire(import.meta.url);
  const SERVER_ONLY = require_.resolve("server-only");
  require_.cache[SERVER_ONLY] = { id: SERVER_ONLY, filename: SERVER_ONLY, path: SERVER_ONLY, loaded: true, exports: {}, children: [], paths: [] } as never;
  const { planet } = await import("../src/lib/planet");
  const P = await import("@echo/planet");
  const { field, calibration, commons, world } = planet();
  const village = P.villageAt(world.seed, cell, field, calibration, world.radiusKm, { commons: commons.cells, day })!;
  return { P, village };
}

const SKIES = ["clear", "cloudy", "rain", "storm", "fog", "snow"] as const;
const sky = (kind: (typeof SKIES)[number]) => ({ kind, cloud: 0.5, fall: 0, wind: 0, fog: 0 }) as unknown as Weather;
const HOURS = [0.3, 0.5, 0.62, 0.8, 0.95];

const deed = (d: Partial<Deed>): Deed => ({ id: "d1", verb: "force-door", kind: "house", thing: "house:1", thingName: "the Kost house", reading: "trespass", weight: 3, day: DAY, hour: 0.3, witnesses: [], owners: [], ...d });

test("C132: two villagers answer each other: the turns alternate, nothing is said twice, and Turkish says the same in its own words", async () => {
  const { P, village } = await villageOn(CELL, DAY);
  const s = village.settlement;
  const here = s.people.filter((p) => P.present(s, p, DAY) && P.ageYears(p, DAY) >= 6).slice(0, 20);
  const needs = P.needsOn(s, village.plan, DAY);
  let talked = 0;
  let answered = 0;
  let closed = 0;
  for (let i = 0; i < here.length; i++)
    for (let j = 0; j < here.length; j++) {
      if (i === j) continue;
      const [a, b] = [here[i], here[j]];
      for (const hour of HOURS) {
        const weather = sky(SKIES[(i + j) % SKIES.length]);
        const ctx = { weather, plan: village.plan, needs };
        const en = P.conversation(s, a, b, DAY, hour, ctx);
        const tr = P.conversation(s, a, b, DAY, hour, { ...ctx, lang: "tr" });
        assert.equal(en === null, tr === null, "one language talked where the other was quiet");
        if (!en || !tr) continue;
        talked++;
        assert.ok(en.length >= 1 && en.length <= 3, `${en.length} lines`);
        en.forEach((t, k) => assert.equal(t.by.id, (k % 2 ? b : a).id, `line ${k} is not ${(k % 2 ? b : a).given}'s: ${t.text}`));
        assert.equal(new Set(en.map((t) => t.text)).size, en.length, `a line said twice: ${en.map((t) => t.text).join(" / ")}`);
        assert.deepEqual(tr.map((t) => t.by.id), en.map((t) => t.by.id), "Turkish has other people speaking");
        assert.notEqual(tr[0].text, en[0].text);
        if (en.length >= 2) answered++;
        if (en.length === 3) closed++;
      }
    }
  assert.ok(talked > 500, `only ${talked} conversations`);
  // Every opening has an answer: nobody talks to the air.
  assert.equal(answered, talked, `${talked - answered} openings went unanswered`);
  assert.ok(closed > talked * 0.15, `the first speaker had the last word in only ${closed} of ${talked}`);
});

test("C132: the answer is to what was said: news of the stranger is asked after by whoever had not heard it, and said by whoever saw it", async () => {
  const { P, village } = await villageOn(CELL, DAY);
  const s = village.settlement;
  const [a, b] = s.people.filter((p) => P.present(s, p, DAY) && P.ageYears(p, DAY) >= 20);
  const about = (witnesses: string[], lang?: "tr") => {
    for (let h = 0; h < 48; h++) {
      const turns = P.conversation(s, a, b, DAY, h / 48, { weather: null, deeds: [deed({ witnesses })], plan: village.plan, lang });
      if (turns && /stranger|yabancı/i.test(turns[0].text)) return turns.map((t) => t.text);
    }
    return null;
  };
  // Seen by the speaker today: the other has not heard yet.
  assert.deepEqual(about([a.id])?.slice(1), ["No! Who saw it?", "I did. With my own eyes."]);
  assert.deepEqual(about([a.id], "tr")?.slice(1), ["Yok artık! Kim gördü?", "Ben gördüm. Kendi gözümle."]);
  // Seen by both: the other says they heard, and nobody asks who saw it.
  const both = about([a.id, b.id]);
  assert.ok(both, "the deed both saw was never spoken of");
  assert.match(both[1], /^I heard\./);
  assert.equal(both.length, 2);
  // A kindness is answered as one.
  const kind = (() => {
    for (let h = 0; h < 48; h++) {
      const turns = P.conversation(s, a, b, DAY, h / 48, { weather: null, deeds: [deed({ verb: "tend", kind: "field", thingName: "the Kost field", reading: "help", witnesses: [a.id] })], plan: village.plan });
      if (turns && /stranger/.test(turns[0].text)) return turns.map((t) => t.text);
    }
    return null;
  })();
  assert.deepEqual(kind?.slice(1), ["Did they? Good.", "Not every stranger's trouble."]);
});

test("C132: they talk as who they are: children as children, husband and wife as family, and of the hour it is", async () => {
  const { P, village } = await villageOn(CELL, DAY);
  const s = village.settlement;
  const here = s.people.filter((p) => P.present(s, p, DAY) && P.ageYears(p, DAY) >= 6);
  const grownUp = /roof|washing|nets|barley|my back|forge|catch|kiln|loom|Snow, already|You should be asleep/i;
  const morningOnly = /^(Up early\.|Going out when the tide turns\.|A long day in the field ahead\.|The big oak comes down today\.)$/;
  const eveningOnly = /^(Poor catch today\.|My back, after today\.|Felled the big oak today\.|Long day\.)$/;
  const dayOnly = /^(Fine day for it\.|Warm, for once\.|You don't get many like this\.)$/;
  let children = 0;
  let couples = 0;
  for (const a of here)
    for (const b of here) {
      if (a === b) continue;
      for (const kind of SKIES)
        for (const hour of HOURS) {
          const turns = P.conversation(s, a, b, DAY, hour, { weather: sky(kind), plan: village.plan });
          if (!turns) continue;
          const open = turns[0].text;
          if (P.ageYears(a, DAY) < 13) {
            children++;
            assert.ok(!grownUp.test(open), `${a.given}, ${Math.floor(P.ageYears(a, DAY))}, says "${open}"`);
          }
          if (hour < 0.45) assert.ok(!eveningOnly.test(open), `"${open}" at ${hour}`);
          else assert.ok(!morningOnly.test(open), `"${open}" at ${hour}`);
          if (hour > 0.8 || hour < 0.25) assert.ok(!dayOnly.test(open), `"${open}" at night`);
          const wed = a.partner === b.index;
          if (/late tonight|eat tonight/.test(open)) assert.ok(wed, `${a.given} and ${b.given} are not married: "${open}"`);
          if (wed && /late tonight|eat tonight/.test(open)) couples++;
        }
    }
  assert.ok(children > 50, `children spoke ${children} times`);
  assert.ok(couples > 0, "no husband or wife ever spoke as one");
});

test("C132: a passer-by never hears a pair open with the same thing twice in a day — and would, without it", async () => {
  const { P, village } = await villageOn(CELL, DAY);
  const s = village.settlement;
  const here = s.people.filter((p) => P.present(s, p, DAY) && P.ageYears(p, DAY) >= 16).slice(0, 8);
  const pairs = here.flatMap((a, i) => here.slice(i + 1).map((b) => [a, b] as const));
  const weather = sky("rain");
  const run = (heard: Set<string> | undefined) => {
    const opened: string[] = [];
    for (let slot = 0; slot < 48; slot++)
      for (const [a, b] of pairs) {
        const turns = P.conversation(s, a, b, DAY, (slot + 0.5) / 48, { weather, plan: village.plan, heard });
        if (!turns) continue;
        opened.push(turns[0].text);
        heard?.add(turns[0].text);
      }
    return opened;
  };
  const kept = run(new Set());
  assert.ok(kept.length > 10, `only ${kept.length} openings all day`);
  assert.equal(new Set(kept).size, kept.length, "an opening heard twice");
  const loose = run(undefined);
  assert.ok(new Set(loose).size < loose.length, "without what was heard, nothing repeated: the test proves nothing");
});

test("C132: an exchange is shown a line at a time, the opening first, each long enough to read; a body turns to the other the short way, unhurried", () => {
  const a = { id: "a", given: "Ana" };
  const b = { id: "b", given: "Bo" };
  const { lines, end } = timed([{ by: a, text: "Poor catch today." }, { by: b, text: "Mine too. They've gone deep." }, { by: a, text: "Tomorrow, then." }], 10);
  assert.equal(lines[0].from, 10);
  for (let k = 0; k < lines.length; k++) {
    const l = lines[k];
    assert.ok(l.to - l.from >= LINE_S.least - 1e-9 && l.to - l.from <= LINE_S.most + 1e-9, `${l.text} for ${(l.to - l.from).toFixed(1)} s`);
    if (k) assert.equal(l.from, lines[k - 1].to, "a gap or an overlap between two lines");
  }
  assert.equal(end, lines[2].to);
  assert.equal(lineAt(lines, 10)?.id, "a");
  assert.equal(lineAt(lines, lines[1].from + 0.1)?.id, "b");
  assert.equal(lineAt(lines, end + 0.1), null);
  // Turning from east to north: never past it, and there in about half a second.
  let h = 0;
  let t = 0;
  while (Math.abs(h - Math.PI / 2) > 1e-9 && t < 2) {
    h = turnToward(h, Math.PI / 2, 1 / 60);
    assert.ok(h <= Math.PI / 2 + 1e-9, "turned past the other");
    t += 1 / 60;
  }
  assert.ok(t > 0.4 && t < 0.7, `took ${t.toFixed(2)} s`);
  // From just short of west to just past it: through west, not all the way round.
  assert.ok(turnToward(3, -3, 1 / 60) > 3);
});

test("C132: talking with the stranger, a villager answers what they just asked, never says a line twice, and never says the stranger's name back", async () => {
  const { P, village } = await villageOn(CELL, DAY);
  const { localReply } = await import("../src/lib/villageDialogue");
  const s = village.settlement;
  const here = s.people.filter((p) => P.present(s, p, DAY));
  const grown = here.filter((p) => P.ageYears(p, DAY) >= 20 && P.ageYears(p, DAY) < 60);
  const warm = grown.find((p) => P.temperamentOf(s, p)[0] >= 0.5)!;
  const cool = grown.find((p) => P.temperamentOf(s, p)[0] < 0.5)!;
  const old = here.find((p) => P.ageYears(p, DAY) >= 65)!;
  assert.ok(warm && cool && old, "Senstrand lacks a warm, a cool or an old villager");
  type Line = { role: "stranger" | "villager"; text: string };
  const say = (me: Person, lines: string[]) => {
    const history: Line[] = [];
    for (const m of lines) {
      const r = localReply(s, me, DAY, 0.326, village.plan, m, history, null);
      history.push({ role: "stranger", text: m }, { role: "villager", text: r });
    }
    return history.filter((l) => l.role === "villager").map((l) => l.text);
  };
  // Their own question, answered.
  const [hello, yes] = say(warm, ["Hello", "yes"]);
  assert.match(hello, /Just passing through\?$/);
  assert.equal(yes, "Drink from the well before you go. The water’s good.");
  assert.equal(say(warm, ["Hello", "no"])[1], "Staying? Good. We don’t get many.");
  const [coolHello, coolYes] = say(cool, ["Hello", "yes"]);
  assert.match(coolHello, /Looking for someone\?$/);
  assert.equal(coolYes, "Who? I know everyone here.");
  const [merhaba, evet] = say(warm, ["Merhaba", "evet"]);
  assert.match(merhaba, /Sen de mi buradan geçiyordun\?$/);
  assert.equal(evet, "Gitmeden kuyudan su iç. Suyu iyidir.");
  // Their name asked, and the stranger's given: heard, not said back.
  const [name, called] = say(warm, ["What's your name?", "Artun"]);
  assert.ok(name.includes(warm.given));
  assert.ok(!called.includes("Artun"), called);
  assert.equal(called, "Good. Now you know someone here.");
  // An age compared as who they are.
  assert.deepEqual(say(old, ["How old are you?", "25"])[1], "Just a child, then.");
  // The same questions over and over: never the same line twice.
  for (const me of [warm, cool, old]) {
    const lines = say(me, ["Hello", "What do you do?", "What do you do?", "What do you do?", "Where am I?", "Where am I?", "hmm", "hmm", "Thank you.", "Thank you.", "Can I help?", "Can I help?"]);
    assert.equal(new Set(lines).size, lines.length, `${me.given} repeated: ${lines.join(" / ")}`);
  }
});

test("C132: a villager remembers the stranger: what they gave, what they did, how often they came, and who the people they name are", async () => {
  const { P, village } = await villageOn(CELL, DAY);
  const { localReply } = await import("../src/lib/villageDialogue");
  const s = village.settlement;
  const here = s.people.filter((p) => P.present(s, p, DAY));
  const me = here.find((p) => P.ageYears(p, DAY) >= 20 && p.partner !== null && P.present(s, s.people[p.partner], DAY))!;
  assert.ok(me, "nobody in Senstrand has a living partner");
  const memory = (meetings: number) => ({ note: "", meetings, firstDay: DAY - 9, lastDay: DAY - 2 });
  const hello = (m: ReturnType<typeof memory> | null, known = {}, words = "Hello") => localReply(s, me, DAY, 0.326, village.plan, words, [], null, m, false, known);
  assert.equal(hello(memory(2), { gave: "shell" }), "You brought me a shell. I haven’t forgotten.");
  assert.equal(hello(memory(2), { gave: "shell" }, "Merhaba"), "Bana içi pembe bir deniz kabuğu getirmiştin. Unutmadım.");
  assert.equal(hello(null, { did: deed({ reading: "trespass" }) }), "I know what you did.");
  assert.equal(hello(null, { did: deed({ verb: "tend", reading: "help" }) }), "I’ve heard good things of you.");
  assert.equal(hello(memory(2)), "Back again. What brings you back?");
  assert.equal(hello(memory(5)), "You again! You’re almost one of us.");
  assert.ok(!/again|back/i.test(hello(null)), "a first meeting greeted as a return");
  // Whom the stranger names: family as family, anyone else by their trade.
  const partner = s.people[me.partner!];
  const ask = (words: string) => localReply(s, me, DAY, 0.326, village.plan, words, [], null);
  assert.equal(ask(`Who is ${partner.given}?`), `${partner.given}? My ${partner.sex === "f" ? "wife" : "husband"}.`);
  assert.match(ask(`Peki ${partner.given}?`), new RegExp(`^${partner.given} m[ıiuü]\\? Eşim\\.$`));
  const other = here.find((p) => p.id !== me.id && p.id !== partner.id && P.ageYears(p, DAY) >= 16 && !(p.parents ?? ([] as number[])).includes(me.index) && !(me.parents ?? ([] as number[])).includes(p.index) && !(me.parents && p.parents && (me.parents[0] === p.parents[0] || me.parents[1] === p.parents[1])))!;
  assert.match(ask(`Do you know ${other.given}?`), new RegExp(`^${other.given}\\? An? ${P.occupationOn(other, DAY)}\\.$`));
});

test("C132: asking the stranger for something does not come out of nowhere: they call out as who they are, and ask after it when the stranger comes back", async () => {
  const { needAddress, needAgain, needWords } = await import("../src/lib/residentLanguage");
  const shell = { id: "n1", person: "p", item: "shell", text: "Have you got a shell? A good one, with the pink inside", since: 0, until: 7 };
  const field = { id: "n2", person: "p", verb: "tend", thing: "field:1", text: "Somebody trampled our field. I could use a hand putting it right", since: 0, until: 7 };
  // A child calls out, someone old calls the stranger near, anyone else asks politely: four ways, in both languages.
  const ages = [7, 15, 40, 70];
  for (const tr of [false, true]) {
    const said = ages.map((a) => needAddress(a, tr));
    assert.equal(new Set(said).size, ages.length, said.join(" / "));
    for (const a of ages) assert.notEqual(needAddress(a, tr), needWords(shell as never, tr), "the call is the ask itself");
  }
  assert.equal(needAddress(7, false), "Hey! Stranger!");
  assert.equal(needAddress(7, true), "Hey! Yabancı!");
  // Coming back: what they asked for, remembered.
  assert.equal(needAgain(field as never, 40, false), "Did you get to the field?");
  assert.equal(needAgain(shell as never, 7, false), "Did you find any?");
  assert.equal(needAgain(shell as never, 40, true), "Bir şey çıktı mı?");
});
