// A ferry question as a poll on X, with Forenod's guess of the split sealed inside the post (LAUNCH.md).
//
//   npm run poll                                 the scenes that fit in a post
//   npm run poll -- storm.table                  seals a guess and prints the post
//   npm run poll -- open storm.table 41 59       after it closes: prints the line that opens the seal, and how far off it was
//
// The seal is the SHA-256 of one line of text. Anybody can check it: printf '%s' "the line" | shasum -a 256
import { createHash, randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { SCENES, byId, estimate, forecast } from '@forenod/game';

const root = resolve(import.meta.dirname, '..');
const dir = join(resolve(root, process.env.FORENOD_DATA || '.data'), 'polls');
interface Sealed {
  scene: string;
  at: string;
  line: string;
  hash: string;
  split: Record<string, number>;
  opened?: { split: Record<string, number>; off: number };
}
const sha = (s: string): string => createHash('sha256').update(s, 'utf8').digest('hex');
const file = (id: string): string => join(dir, `${id}.json`);
const read = (id: string): Sealed | null =>
  existsSync(file(id)) ? JSON.parse(readFileSync(file(id), 'utf8')) : null;
const keep = (s: Sealed): void => {
  mkdirSync(dir, { recursive: true });
  writeFileSync(file(s.scene), JSON.stringify(s, null, 2) + '\n', { mode: 0o600 });
};
const seal = (hash: string): string => `My guess of the split is sealed: ${hash}`;
/** X takes 280 characters in a post and 25 in each answer. */
const fits = (s: (typeof SCENES)[number]): boolean =>
  s.options.every((o) => o.label.en.length <= 25) &&
  s.text.en.length + 2 + seal('0'.repeat(64)).length <= 280;
const post = (s: Sealed): string => {
  const k = byId.get(s.scene)!;
  return `${k.text.en}\n\n${seal(s.hash)}\n\n${k.options.map((o, i) => `  Answer ${i + 1}: ${o.label.en}`).join('\n')}`;
};

const [a, b, ...rest] = process.argv.slice(2);
if (!a) {
  console.log(
    SCENES.filter(fits)
      .map(
        (s) =>
          `  ${s.id.padEnd(16)} ${s.options.map((o) => o.label.en).join(' / ')}${read(s.id) ? '   (sealed)' : ''}`,
      )
      .join('\n'),
  );
} else if (a === 'open') {
  const s = b ? read(b) : null;
  if (!s) {
    console.error('  Nothing is sealed for that scene.');
    process.exit(1);
  }
  const k = byId.get(s.scene)!;
  const got = rest.map(Number);
  if (
    got.length !== k.options.length ||
    got.some((x) => !(x >= 0 && x <= 100)) ||
    Math.abs(got.reduce((x, y) => x + y, 0) - 100) > 2
  ) {
    console.error(
      `  Give the final percentage of each answer, in order: npm run poll -- open ${s.scene} ${k.options.map(() => '50').join(' ')}`,
    );
    process.exit(1);
  }
  const split = Object.fromEntries(k.options.map((o, i) => [o.id, got[i]!]));
  const off = Math.max(...k.options.map((o, i) => Math.abs(s.split[o.id]! - got[i]!)));
  keep({ ...s, opened: { split, off } });
  console.log(
    `\n${k.options.map((o) => `${o.label.en}: I said ${s.split[o.id]}%, you said ${split[o.id]}%.`).join('\n')}\n\nThis is the line I sealed:\n${s.line}\n\nCheck it: printf '%s' "the line" | shasum -a 256\n\n  (off by ${Math.round(off * 10) / 10} points)\n`,
  );
} else {
  const k = byId.get(a);
  if (!k) {
    console.error(`  There is no scene called ${a}. Run npm run poll to see them.`);
    process.exit(1);
  }
  if (!fits(k)) {
    console.error('  This one is too long for a post.');
    process.exit(1);
  }
  // sealed once: a second try could be used to pick the luckier guess
  let s = read(a);
  if (s) console.log('\n  This one was sealed before. Here it is again.');
  else {
    const f = forecast(k, estimate([]));
    const split = Object.fromEntries(k.options.map((o) => [o.id, Math.round(f.probs[o.id]! * 100)]));
    const at = new Date().toISOString().slice(0, 10);
    const line = `Forenod, ${at}, ${k.id}: ${k.options.map((o) => `${o.label.en} ${split[o.id]}%`).join(', ')}. Salt ${randomBytes(16).toString('hex')}`;
    s = { scene: k.id, at, line, hash: sha(line), split };
    keep(s);
  }
  console.log(
    `\n${post(s)}\n\n  The guess and its salt are in ${file(a)}. Keep that file, and don’t show it before the poll closes.\n`,
  );
}
