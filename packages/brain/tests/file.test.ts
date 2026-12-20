import { test } from "node:test";
import assert from "node:assert/strict";
import { PACKED, openWalk, saveWalk } from "../src/index";

const ticks = (n: number, v: number) => new Uint8Array(n * PACKED).fill(v);

test("a walk saved and opened again is the same ticks, session by session, and a torn one is refused", () => {
  const f = saveWalk("2026-12-20", [{ began: "2026-12-20T10:00:00Z", hour: 8.5, ticks: ticks(7, 3) }, { began: "2026-12-20T11:00:00Z", ticks: new Uint8Array(PACKED * 2 + 5).fill(9) }, { began: "2026-12-20T12:00:00Z", ticks: new Uint8Array(0) }]);
  const w = openWalk(f);
  assert.deepEqual(w.about.sessions, [{ began: "2026-12-20T10:00:00Z", ticks: 7, hour: 8.5 }, { began: "2026-12-20T11:00:00Z", ticks: 2 }]);
  assert.equal(w.parts.length, 2);
  assert.ok(new Uint8Array(w.parts[0].buffer, w.parts[0].byteOffset, w.parts[0].byteLength).every((b) => b === 3));
  assert.ok(new Uint8Array(w.parts[1].buffer, w.parts[1].byteOffset, w.parts[1].byteLength).every((b) => b === 9));
  assert.throws(() => openWalk(f.subarray(0, f.length - 1)), /end missing/);
  assert.throws(() => openWalk(new TextEncoder().encode("hello\n")), /not a walk/);
  assert.throws(() => openWalk(new Uint8Array(0)), /not a walk/);
});
