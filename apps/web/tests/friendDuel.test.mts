import assert from "node:assert/strict";
import test, { after, beforeEach } from "node:test";
import {
  checkInvite,
  clearFriend,
  comparison,
  getInvite,
  hasFriend,
  letterProblem,
  readFragment,
  receiveFriend,
  replyId,
  savedReply,
  sealFriend,
} from "../src/lib/first/friend";
import { scenes, type Picks } from "../src/lib/first/story";

const me = "e1".repeat(16),
  another = "f2".repeat(16);
const origin = "https://example.org";
const before = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
const entries = new Map<string, string>();
const store = {
  getItem: (k: string) => entries.get(k) ?? null,
  setItem: (k: string, v: string) => {
    entries.set(k, v);
  },
  removeItem: (k: string) => {
    entries.delete(k);
  },
};
beforeEach(() => {
  entries.clear();
  Object.defineProperty(globalThis, "localStorage", { value: store, configurable: true });
});
after(() => {
  if (before) Object.defineProperty(globalThis, "localStorage", before);
  else Reflect.deleteProperty(globalThis, "localStorage");
});

test("a guest gets the same three options in either language, no owner choices or key", async () => {
  for (const lang of ["tr", "en"] as const) {
    assert.deepEqual(
      scenes(lang)
        .slice(1)
        .map((s) => [s.key, s.options.length]),
      [
        ["cart", 2],
        ["rain", 2],
        ["hat", 2],
      ],
    );
  }
  const [a, b] = await Promise.all([getInvite(me, "tr"), getInvite(me, "tr")]);
  assert.equal(a, b);
  const invite = await checkInvite(a);
  assert.equal(invite.lang, "tr");
  assert.equal(invite.key.type, "public");
  assert.equal(a.split(".").length, 6);
  assert.equal(await getInvite(me, "en"), a);
  assert.equal(hasFriend(me), false);
  assert.equal(readFragment(origin + "/duel" + a, "duel", origin), a);
  assert.equal(readFragment(a, "duel", origin), a);
  assert.throws(() => readFragment("https://other.org/duel" + a, "duel", origin));
  assert.throws(() => readFragment(origin + "/echo/first" + a, "duel", origin));
  await assert.rejects(checkInvite(a + "x"));
});

test("all eight predictions seal in a guest browser with no storage, remain hidden until the owner's reveal", async () => {
  for (let n = 0; n < 8; n++) {
    clearFriend(me);
    const invite = await getInvite(me, "tr"),
      picks = [n >> 2, (n >> 1) & 1, n & 1] as Picks;
    Object.defineProperty(globalThis, "localStorage", {
      get: () => {
        throw new Error("disabled");
      },
      configurable: true,
    });
    const reply = await sealFriend(invite, picks);
    assert.notEqual(await sealFriend(invite, picks), reply);
    Object.defineProperty(globalThis, "localStorage", { value: store, configurable: true });
    assert.equal(replyId(reply), me);
    assert.equal(await receiveFriend(me, reply), null);
    assert.equal(hasFriend(me), true);
    assert.equal(savedReply(me), reply);
    assert.deepEqual(await receiveFriend(me, reply, { reveal: true }), picks);
    assert.equal(await getInvite(me, "tr"), invite);
  }
});

test("wrong browser, wrong turn, damaged ciphertext and replacement cannot silently change the result", async () => {
  const invite = await getInvite(me, "tr");
  const reply = await sealFriend(invite, [1, 0, 0]),
    next = await sealFriend(invite, [0, 1, 1]);
  await assert.rejects(receiveFriend(another, reply), (e) => letterProblem(e) === "wrong");
  await assert.rejects(receiveFriend(me, reply.slice(0, -4) + "AAAA"));
  assert.equal(hasFriend(me), false);
  await receiveFriend(me, reply);
  await assert.rejects(receiveFriend(me, next), (e) => letterProblem(e) === "occupied");
  assert.equal(savedReply(me), reply);
  assert.deepEqual(await receiveFriend(me, next, { replace: true, reveal: true }), [0, 1, 1]);
  clearFriend(me);
  assert.equal(entries.size, 0);
  await assert.rejects(receiveFriend(me, reply), (e) => letterProblem(e) === "lost");
  assert.equal(hasFriend(me), false);
  const newInvite = await getInvite(me, "en");
  assert.notEqual(newInvite, invite);
  await assert.rejects(receiveFriend(me, reply));
});

test("cross-tab erasure wins over asynchronous replies and expired invitations cannot be reused", async () => {
  const now = Date.now;
  const invite = await getInvite(me, "tr");
  const reply = await sealFriend(invite, [1, 0, 0]);
  const inflight = receiveFriend(me, reply);
  clearFriend(me);
  await assert.rejects(inflight, (e) => letterProblem(e) === "lost");
  assert.equal(hasFriend(me), false);
  const second = await getInvite(me, "en");
  const secondReply = await sealFriend(second, [0, 0, 1]);
  await receiveFriend(me, secondReply);
  try {
    Date.now = () => now() + 8 * 86400_000;
    await assert.rejects(checkInvite(second), (e) => letterProblem(e) === "expired");
    await assert.rejects(receiveFriend(me, secondReply), (e) => letterProblem(e) === "expired");
    assert.equal(hasFriend(me), false);
    assert.equal(entries.size, 0);
  } finally {
    Date.now = now;
  }
});

test("a comparison scores only the shared three scenes and includes every tied witness", () => {
  const actual: Picks = [0, 1, 0],
    friend: Picks = [1, 1, 0],
    echo: Picks = [0, 1, 1];
  const tied = comparison(actual, echo, friend);
  assert.deepEqual(tied.winners, ["friend", "echo"]);
  assert.equal(tied.best, 2);
  assert.deepEqual(tied.cards[0].hits, [false, true, true]);
  assert.deepEqual(comparison(actual, echo, friend, actual).winners, ["self"]);
  assert.deepEqual(comparison(actual, echo, friend, echo).winners, ["friend", "echo", "self"]);
});
