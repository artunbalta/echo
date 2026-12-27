/**
 * A desk from before the hours were heard (C155) opens as it did. The desk is an invented one, kept in `fixtures/eski_masa.json` together with what
 * the code of 27 December 2026 (1d0f8a0) made of it: what is on the map and between what, what it hears in the pages, the twenty lives, and a
 * game that was played in one of them. Written again with `YAZ=1`, which is only for the code that desk was kept by.
 */
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import test from 'node:test';
import { listen } from '../src/app/(village)/dashboard/ahead';
import { ahead as agenda } from '../src/app/(village)/dashboard/agenda';
import { example, graphItems, neighbors, type Profile } from '../src/app/(village)/dashboard/memory';
import { envelopes } from '../src/app/(village)/dashboard/seal';
import type { Bundle } from '../src/app/(village)/dashboard/weigh';
import { Deal, lean, picksOf, Walk } from '../src/app/(village)/dashboard/worlds';

const FILE = new URL('./fixtures/eski_masa.json', import.meta.url), NOW = Date.parse('2026-12-27T12:00:00Z'), book = JSON.parse(readFileSync(new URL('../public/life/yol.json', import.meta.url), 'utf8')) as Bundle;
function seen(p: Profile) {
  const l = listen(p, NOW), k = lean(p, l, NOW), d = new Deal(book, l, k, NOW); for (let i = 1; i <= 6; i++) d.pour(2000, i); const top = d.top(), g = graphItems(p);
  return JSON.parse(JSON.stringify({
    items: p.items.length, map: g.map((n) => [n.id, n.kind, n.title, [...n.links].sort()]), near: p.items.map((n) => [n.id, neighbors(p, n).map((x) => x.id).sort()]), heard: l.thoughts.map((t) => [t.wish, t.stand, t.times]), agenda: agenda(p, NOW, 60).map((n) => n.id), seals: envelopes(p, NOW).map((e) => [e.id, e.p, e.did ?? null]),
    games: picksOf(p).map((n) => [n.id, n.picks!.length]), lean: Object.fromEntries(Object.entries(k.p).map(([a, b]) => [a, Number(b!.toFixed(9))])), worlds: top.worlds.map((w) => [w.id, w.name, Number(w.p.toFixed(9)), w.events.length, w.events.map((e) => e.text).join(' ')]), rest: Number(top.rest.toFixed(9)),
  }));
}
if (process.env.YAZ) {
  const p = example(), l = listen(p, NOW), g = new Walk(book, l, lean(p, l, NOW), null, 0, 7, NOW); while (!g.over) g.choose(g.next(), true, NOW); const at = new Date(NOW - 864e5).toISOString();
  const old = JSON.parse(JSON.stringify({ ...p, name: 'Kerem', updated: NOW, deaf: { doktora: NOW - 9 * 864e5 }, items: [{ id: 'o1', kind: 'plays', src: 'Oyun', title: 'Kendi dünyanda oynadın', text: 'On yıl.', at, links: ['me'], picks: g.picks }, { id: 'g9', kind: 'journal', src: 'Ses', title: 'Günlük', text: 'Bugün kendimi yorgun hissettim. Yarın annemi arayacağım.', at, links: ['me'], analysis: 'done', read: 7, seals: [{ id: 'g9.0', text: 'Annemi arayacağım', at: Date.parse(at), due: NOW + 6 * 864e5, p: 0.7, base: 0.5, verb: 'ara', words: ['anne'] }] }, ...p.items] })) as Profile;
  writeFileSync(FILE, JSON.stringify({ kept: '1d0f8a0', profile: old, seen: seen(old) }) + '\n');
}
test('an old desk opens as it did, with every link, every life and the game that was played', () => {
  const { profile, seen: was } = JSON.parse(readFileSync(FILE, 'utf8')) as { profile: Profile; seen: ReturnType<typeof seen> }, now = seen(profile);
  for (const k of Object.keys(was)) if (k !== 'map') assert.deepEqual(now[k], was[k], k);
  // The map as it was, without the pages of the diary on it (C166): everything else is there, with every tie it had to anything but a page, and nothing is left hanging in the air.
  type Row = [string, string, string, string[]]; const old = was.map as Row[], map = now.map as Row[], pages = new Set(old.filter((n) => n[1] === 'journal').map((n) => n[0])), left = old.filter((n) => !pages.has(n[0])); assert.ok(pages.size > 5);
  assert.deepEqual(map.map((n) => n.slice(0, 3)), left.map((n) => n.slice(0, 3)));
  for (const [i, n] of left.entries()) { const kept = n[3].filter((l) => !pages.has(l)); assert.deepEqual(map[i][3].filter((l) => l !== 'me' || kept.includes('me')).sort(), kept.sort(), n[2]); assert.ok(map[i][3].length || map.some((x) => x[3].includes(n[0])), n[2]); }
  assert.ok(was.worlds.length === 20 && was.games.length === 1 && was.map.length > 20, 'the desk that was kept has something in it');
});
