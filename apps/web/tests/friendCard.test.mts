import assert from "node:assert/strict";
import test from "node:test";
import { scoreLink, readScore, type PublicScore } from "../src/lib/first/friendCard";
import { comparison } from "../src/lib/first/friend";
import type { Picks } from "../src/lib/first/story";

const bits = (i: number): Picks => [(i >> 2) as 0 | 1, ((i >> 1) & 1) as 0 | 1, (i & 1) as 0 | 1];

test("a score link encodes only aggregate totals, even when given all the private picks", () => {
  for (const lang of ["en", "tr"] as const) {
    for (let i = 0; i < 8; i++) {
      for (let j = 0; j < 8; j++) {
        for (let k = 0; k < 8; k++) {
          const { cards } = comparison(bits(i), bits(j), bits(k), i % 2 ? undefined : bits(i + 1));
          const hash = scoreLink(cards, lang);
          const digits = cards.map((c) => c.score).join("");
          assert.equal(hash, "#scores.1." + lang + "." + digits);
          assert.deepEqual(readScore(hash), { lang, scores: cards.map(({ seat, score }) => ({ seat, score })) });
        }
      }
    }
  }
});
test("reject an unknown score version, bad totals and other kinds of link", () => {
  for (const hash of [
    "#reply.1.en.32",
    "#invite.1.en.22",
    "#scores.2.en.01",
    "#scores.1.en.3",
    "#scores.1.fr.13",
    "#scores.1.tr.31.extra",
    "#scores.1.en.4a",
    "#scores.1.tr.24",
    "#scores.1.en.0123",
    "#scores.1.en.12\n",
  ]) {
    assert.equal(readScore(hash), null);
  }
  const scores: PublicScore[] = [
    { seat: "echo", score: 1 },
    { seat: "friend", score: 2 },
  ];
  assert.throws(() => scoreLink(scores, "en"));
  scores.reverse();
  scores[0].score = 3.1;
  assert.throws(() => scoreLink(scores, "en"));
});
