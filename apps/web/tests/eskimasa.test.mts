/**
 * A desk from before the hours were heard (C155) opens as it did. The desk is an invented one, kept in `fixtures/eski_masa.json` together with what
 * the code of 27 December 2026 (1d0f8a0) made of it: what is on the map and between what, what it hears in the pages. The twenty lives of
 * that day were other people's and are gone (C174): the game that was played in one of them stays on the desk, and leans nothing.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { listen } from '../src/app/(village)/dashboard/ahead';
import { ahead as agenda } from '../src/app/(village)/dashboard/agenda';
import { graphItems, neighbors, type Profile } from '../src/app/(village)/dashboard/memory';
import { envelopes } from '../src/app/(village)/dashboard/seal';
import { lean, plan } from '../src/app/(village)/dashboard/worlds';

const FILE = new URL('./fixtures/eski_masa.json', import.meta.url), NOW = Date.parse('2026-12-27T12:00:00Z');
function seen(p: Profile) {
  const l = listen(p, NOW), g = graphItems(p);
  return JSON.parse(JSON.stringify({
    items: p.items.length, map: g.map((n) => [n.id, n.kind, n.title, [...n.links].sort()]), near: p.items.map((n) => [n.id, neighbors(p, n).map((x) => x.id).sort()]), heard: l.thoughts.map((t) => [t.wish, t.stand, t.times]), agenda: agenda(p, NOW, 60).map((n) => n.id), seals: envelopes(p, NOW).map((e) => [e.id, e.p, e.did ?? null]),
  }));
}
test('an old desk opens as it did, with every link and the game that was played', () => {
  const { profile, seen: was } = JSON.parse(readFileSync(FILE, 'utf8')) as { profile: Profile; seen: ReturnType<typeof seen> }, now = seen(profile);
  for (const k of Object.keys(now) as (keyof typeof now)[]) if (k !== 'map') assert.deepEqual(now[k], was[k], String(k));
  // The map as it was, without the pages of the diary on it (C166): everything else is there, with every tie it had to anything but a page, and nothing is left hanging in the air.
  type Row = [string, string, string, string[]]; const old = was.map as Row[], map = now.map as Row[], pages = new Set(old.filter((n) => n[1] === 'journal').map((n) => n[0])), left = old.filter((n) => !pages.has(n[0])); assert.ok(pages.size > 5);
  assert.deepEqual(map.map((n) => n.slice(0, 3)), left.map((n) => n.slice(0, 3)));
  for (const [i, n] of left.entries()) { const kept = n[3].filter((l) => !pages.has(l)); assert.deepEqual(map[i][3].filter((l) => l !== 'me' || kept.includes('me')).sort(), kept.sort(), n[2]); assert.ok(map[i][3].length || map.some((x) => x[3].includes(n[0])), n[2]); }
  assert.equal(profile.items.filter((n) => n.picks).length, 1); assert.equal(lean(profile, NOW).n, 0); assert.equal(plan(profile, NOW), null);
  assert.ok(was.map.length > 20 && was.heard.length > 0, 'the desk that was kept has something in it');
});
