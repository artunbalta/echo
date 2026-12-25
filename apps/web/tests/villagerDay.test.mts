/**
 * A villager on their own day (`lib/villagerDay.ts`, DECISIONS C141): what they say of it is what the plan has them do,
 * in the stranger's language, whoever is asked and whatever the hour.
 *
 * Run:  node --import tsx --test tests/villagerDay.test.mts   (from apps/web)
 */
import test from "node:test";
import { createRequire } from "node:module";
import assert from "node:assert/strict";
import { ageYears, doingAt, dayPlans, present, timeOfDay, worldClock, worldDayIndex, type Doing } from "@echo/planet";
import { CELLS, groundOf } from "@echo/sim";

// The route's helpers are marked for the server only: here, that mark is nothing.
const require_ = createRequire(import.meta.url), only = require_.resolve("server-only");
require_.cache[only] = { id: only, filename: only, loaded: true, exports: {} } as unknown as NodeJS.Module;
// Keys of the test's own, and no database.
Object.assign(process.env, { ECHO_IDENTITY_SECRET: "a-test-of-the-day-a-test-of-the-day-0001", VILLAGE_STORE: "memory" });
const { dayAnswer, dayAsk, dayLines, ownDay } = await import("../src/lib/villagerDay.ts");
const { localReply } = await import("../src/lib/villageDialogue.ts");
const { nowLine } = await import("../src/lib/villager.ts");
const { conversationHour, signConversation } = await import("../src/lib/villageTalk.ts");
const { WORLD_EPOCH } = await import("@echo/planet");

const DAY = 3000;
const places = CELLS.slice(0, 6).flatMap((cell) => [DAY, DAY + 1].map((day) => ({ ...groundOf(cell, day), day })));
const ASKS = ["doing", "where", "from", "done", "next", "why"] as const;
const HOURS = [0.02, 0.24, 0.29, 0.34, 0.4, 0.46, 0.52, 0.58, 0.64, 0.7, 0.76, 0.83, 0.95];

test("C141: whoever is asked, at whatever hour, has an answer to every question about their day, in both languages", () => {
  let said = 0;
  const seen = new Set<Doing["what"]>();
  for (const { settlement: s, plan, day } of places) {
    const given = new Set(s.people.map((p) => p.given));
    for (const me of s.people.filter((p) => present(s, p, day) && ageYears(p, day) >= 4))
      for (const hour of HOURS) {
        const own = ownDay(s, plan, me, day, hour);
        if (!own?.now) continue;
        for (const q of [own.now, ...own.done, ...own.next]) seen.add(q.what);
        for (const ask of ASKS)
          for (const tr of [false, true]) {
            const a = dayAnswer(ask, own, s, me, day, tr)!, about = `${me.given}, ${ask}, ${hour}: ${a}`;
            assert.ok(a && a.length > 5 && a.length < 220, about);
            assert.match(a, /^[A-ZÇĞİÖŞÜ][^]*[.!]$/, about);
            assert.doesNotMatch(a, /undefined|null|NaN|\s\s|\.\.|, \.| ,|—/, about);
            // Nothing English in the Turkish and nothing Turkish in the English, names aside.
            const words = a.split(/[^\p{L}’']+/u).filter((w) => w && !given.has(w) && !given.has(w.replace(/[’'].*$/, "")));
            if (tr) assert.ok(!words.some((w) => /^(the|to|for|and|with|from|then|my|I’m|I’ll)$/i.test(w)), about);
            else assert.ok(!words.some((w) => /[ğışçİ]/.test(w)), about);
            assert.ok(!words.includes(me.given), about);
            said++;
          }
      }
  }
  assert.ok(said > 10_000, `${said} answers`);
  assert.ok(seen.size > 20, `${seen.size} kinds of thing`);
});

test("C141: what they say they did, they did: before now and after they got up; and what they mean to do is still to come", () => {
  let looked = 0;
  for (const { settlement: s, plan, day } of places) {
    const { plans } = dayPlans(s, plan, day);
    for (const d of plans)
      for (const hour of HOURS) {
        const me = s.people.find((p) => p.id === d.person)!, own = ownDay(s, plan, me, day, hour)!;
        assert.deepEqual(own.now, d.doings[doingAt(d, hour)]);
        assert.ok(own.done.every((q) => q.t1 <= hour + 1e-9 && q.what !== "bed"));
        assert.ok(own.next.every((q) => q.t0 >= hour - 1e-9));
        // Nobody knows beforehand whom they will run into.
        assert.ok(!own.next.some((q) => q.what === "met"));
        const water = own.done.some((q) => q.what === "water"), told = dayLines(own, s, me, day)!;
        if (/You were [^.]*(drawing|carrying the) water|So far today you[^.]*fetched water/.test(told.rest)) assert.ok(water, `${me.given} at ${hour}: ${told.rest}`);
        looked++;
      }
  }
  assert.ok(looked > 1000, `${looked}`);
});

test("C141: nothing is told twice in one breath", () => {
  for (const { settlement: s, plan, day } of places)
    for (const me of s.people.filter((p) => present(s, p, day) && ageYears(p, day) >= 4)) {
      const own = ownDay(s, plan, me, day, 0.72);
      if (!own?.now) continue;
      const parts = dayAnswer("done", own, s, me, day, false)!.replace(/^I /, "").replace(/\.$/, "").split(/, then |\. After that I /);
      assert.equal(new Set(parts).size, parts.length, parts.join(" / "));
      const next = dayAnswer("next", own, s, me, day, false)!.replace(/^I’ll /, "").replace(/\.$/, "").split(", then ");
      assert.equal(new Set(next).size, next.length, next.join(" / "));
    }
});

test("C141: a line is heard as a question about the day, with Turkish letters or without, and other lines are left alone", () => {
  for (const [line, ask] of [
    ["ne yapiyorsun?", "doing"], ["napiyosun", "doing"], ["what are you doing?", "doing"], ["what are you carrying", "doing"],
    ["nereye gidiyorsun?", "where"], ["where are you going?", "where"], ["where are you off to", "where"],
    ["nereden geliyorsun?", "from"], ["where have you been?", "from"],
    ["bugun ne yaptin?", "done"], ["what did you do today?", "done"], ["how was your day?", "done"],
    ["sonra ne yapacaksin?", "next"], ["what will you do next?", "next"], ["what are you doing later?", "next"],
    ["neden oraya gidiyorsun?", "why"], ["why are you going there?", "why"],
  ] as const) assert.equal(dayAsk(line), ask, line);
  for (const line of ["merhaba", "hello", "who are you?", "kimsin?", "what is your name?", "do you have a family?", "evli misin?", "is it going to rain?", "bugun hava nasil?", "where is the well?", "kuyu nerede?", "can i help you?", "what do you do for work?", "goodbye"])
    assert.equal(dayAsk(line), null, line);
});

test("C141: asked in the village, they answer from it, in the language they are asked in; and why, when that is asked next", () => {
  const { settlement: s, plan, day } = places[0];
  let tr = 0, why = 0;
  for (const me of s.people.filter((p) => present(s, p, day) && ageYears(p, day) >= 13)) {
    const own = ownDay(s, plan, me, day, 0.4);
    if (!own?.now) continue;
    const ask = (text: string, history: { role: "stranger" | "villager"; text: string }[] = []) => localReply(s, me, day, 0.4, plan, text, history, null, null, false, {}, own);
    assert.equal(ask("Where are you going?"), dayAnswer("where", own, s, me, day, false));
    // Not a Turkish letter in it, and still Turkish.
    assert.equal(ask("Nereye gidiyorsun?"), dayAnswer("where", own, s, me, day, true));
    tr++;
    const first = ask("What are you doing?");
    assert.equal(ask("Why?", [{ role: "stranger", text: "What are you doing?" }, { role: "villager", text: first }]), dayAnswer("why", own, s, me, day, false));
    why++;
    // Without their day (an older caller), nothing else has changed.
    assert.ok(localReply(s, me, day, 0.4, plan, "Where are you going?", [], null).length > 0);
  }
  assert.ok(tr > 5 && why > 5);
});

test("C141: the model is told the same day, and that they are still at what they were stopped at", () => {
  const { settlement: s, plan, day } = places[0];
  let kept = 0;
  for (const me of s.people.filter((p) => present(s, p, day) && ageYears(p, day) >= 13)) {
    const own = ownDay(s, plan, me, day, 0.4);
    if (!own?.now) continue;
    const told = dayLines(own, s, me, day)!, line = nowLine(s, plan, me, day, 0.4);
    assert.ok(line.endsWith(told.rest), line);
    assert.doesNotMatch(line, /undefined|null|NaN|\bmy\b/);
    // Two minutes into a talk begun at .4 the plan has gone on; whoever is talking has not.
    const later = nowLine(s, plan, me, day, 0.44, [], 0.4);
    assert.equal(later.split("Right now")[1], line.split("Right now")[1]);
    if (nowLine(s, plan, me, day, 0.44) !== later) kept++;
  }
  assert.ok(kept > 3, `${kept}`);
});

test("C141: a conversation knows the hour it began at, on its own day only", () => {
  const clock = worldClock(WORLD_EPOCH), now = Date.now(), token = signConversation("echo-1", "84dcee5ffffffff", "p", now), day = worldDayIndex(clock, now);
  assert.equal(conversationHour(token, day), timeOfDay(clock, now));
  assert.equal(conversationHour(token, day + 1), null);
  for (const bad of [undefined, null, 7, "", "x.y", "."]) assert.equal(conversationHour(bad, day), null);
});
