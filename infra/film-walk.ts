/**
 * The short film for wherever a link is posted: somebody walks, the network guesses each step, they let go, and it goes
 * on as they would. Nothing in it is animated by hand. An invented walker lives some minutes in the village without a
 * screen (`@echo/sim`), the same network that runs on the site learns them, and their echo takes the body over; what is
 * drawn is that walk, with the pens of the front page (apps/web/src/components/street/draw.ts).
 *
 *   npm run film:walk                     wide and tall, English and Turkish, into film/
 *   npm run film:walk -- tall tr          only that one
 *   npm run film:walk -- --url forenod.com   puts an address under the name at the end
 *
 * Needs Google Chrome and ffmpeg on this computer.
 */
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, existsSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { join, resolve } from 'node:path';
import { Live, Net, PACKED, TICK, Ways, fnv, pack, rng, shadow, unpack } from '@echo/brain';
import { Lived, invent, openVillage } from '@echo/sim';

const root = resolve(import.meta.dirname, '..'),
  want = process.argv.slice(2),
  FPS = 60,
  HZ = 10;
// the map the front page draws (checked with the site, which has its own rules for types)
const { chartOf } = await import(join(root, 'apps/web/src/components/street/chart.ts'));
const opt = (k: string): string => {
  const i = want.indexOf(`--${k}`);
  return i < 0 ? '' : want[i + 1]!;
};

/**
 * Who walks and when they let go, in seconds of their life. Found by trying a dozen walkers: in this stretch somebody is
 * on their feet nearly all the time, and so is their echo. One second of film is three of the village.
 */
export interface Shot {
  walker: number;
  lets: number;
  own: number;
  after: number;
}
export const PACE = 3;
const SHOT: Shot = {
  walker: Number(opt('walker') || 10),
  lets: Number(opt('lets') || 286),
  own: 36,
  after: 27,
};

function lives(shot: Shot) {
  const weights = JSON.parse(readFileSync(join(root, 'apps/web/public/brain/v1.json'), 'utf8')),
    net = new Net(weights);
  const v = openVillage({
    cell: '84dcee5ffffffff',
    day: 12480,
    hour: 8.5 - 480 / 30 + 4,
    seed: 'film',
    weather: 'clear',
  });
  const b = v.body({ ref: 'body:me', seed: 'film', ...v.somewhere('film', 22) });
  const walker = invent(shot.walker).in(b, 'film'),
    live = new Live({ weights: net, rand: rng(fnv('film')) });
  const row = new Float32Array(TICK),
    bytes = new DataView(new ArrayBuffer(PACKED)),
    shade = shadow(Ways.of(net)!);
  const frames: object[] = [],
    fans: object[] = [],
    was: { x: number; y: number; heading: number }[] = [];
  const all = Math.round((shot.lets + shot.after) * HZ),
    begins = Math.round((shot.lets - shot.own) * HZ),
    lets = Math.round(shot.lets * HZ);
  let lived: Lived | null = null;
  const r = (n: number) => Math.round(n * 1000) / 1000;
  for (let i = 0; i < all; i++) {
    if (i === lets) {
      (b.stop(), b.want({ x: 0, y: 0 }), b.turn(0, 0));
      const { point } = live;
      lived = new Lived(b, {
        net,
        skill: null,
        rand: rng(fnv(`echo/${shot.lets}`)),
        lean: (z: Float32Array) => (point.ask(z), point.lean()),
      });
    }
    v.tick();
    if (lived) (lived.tick(), row.set(lived.row));
    else b.sense(row);
    (pack(row, bytes), unpack(bytes, 0, row), live.step(row));
    if (!lived) walker.tick(row);
    was.push({ x: b.x, y: b.y, heading: b.heading });
    if (was.length > HZ + 1) was.shift();
    const due = live.report().due;
    // once a second, what it had thought a second ago and where they are now; only of steps that were their own
    if (due && i >= begins && i % HZ === 0 && !lived && was.length > HZ)
      fans.push({
        t: r((i - begins) / HZ / PACE),
        ...was[0],
        p: Array.from(due.me, r),
        to: [r(b.x), r(b.y)],
      });
    if (i >= begins - 120 * HZ) {
      const [px, py] = shade(live.point.place!.c);
      frames.push({
        t: r((i - begins) / HZ / PACE),
        x: r(b.x),
        y: r(b.y),
        gaze: r(b.view),
        seated: b.seated,
        echo: !!lived,
        point: [r(px), r(py)],
        people:
          i >= begins - 2
            ? v.villagers.filter((p) => p.out && !p.atSea).map((p) => [r(p.x), r(p.y), r(p.heading)])
            : [],
        beasts:
          i >= begins - 2 ? v.beasts.filter((p) => p.out).map((p) => [r(p.x), r(p.y), r(p.heading)]) : [],
      });
    }
  }
  return { chart: chartOf(v), frames, fans, from: net.from };
}

const plain = (o: unknown): string =>
  JSON.stringify(o, (_, x) =>
    ArrayBuffer.isView(x) ? { f32: Array.from(x as Float32Array, (n) => Math.round(n * 100) / 100) } : x,
  );
const kept = join(root, 'film/walk.json');
mkdirSync(join(root, 'film'), { recursive: true });
if (!existsSync(kept) || want.includes('--again')) writeFileSync(kept, plain(lives(SHOT)));
if (want.includes('--only-walk')) process.exit(0);

const SHAPES: Record<string, [number, number]> = { wide: [1920, 1080], tall: [1080, 1920] };
const jobs = Object.keys(SHAPES)
  .filter((s) => !want.some((w) => w in SHAPES) || want.includes(s))
  .flatMap((shape) =>
    ['en', 'tr']
      .filter((l) => !want.some((w) => w === 'en' || w === 'tr') || want.includes(l))
      .map((lang) => ({ shape, lang })),
  );
const strip = (file: string) =>
  stripTypeScriptTypes(readFileSync(join(root, file), 'utf8'))
    .replace(/^import .*$/gm, '')
    .replace(/^export /gm, '')
    .replace(/^void .*$/gm, '');
const code = `const WAYS = 16;\n${strip('apps/web/src/components/street/draw.ts')}\n${strip('infra/film-walk-frames.ts')}\nwindow.frame = frame; window.LENGTH = LENGTH;`;
const { chromium } = await import('playwright-core');
const browser = await chromium.launch({ channel: 'chrome' }).catch(() => {
  console.error('This needs Google Chrome on this computer.');
  process.exit(1);
});
const only = opt('at');
await Promise.all(
  jobs.map(async ({ shape, lang }) => {
    const [w, h] = SHAPES[shape]!,
      page = await browser.newPage();
    page.on('pageerror', (e) => console.error(String(e)));
    await page.setContent(`<canvas width="${w}" height="${h}"></canvas>`);
    await page.addScriptTag({ content: code });
    await page.evaluate(
      (s) => {
        (window as unknown as { walk: unknown }).walk = JSON.parse(s, (_, x) =>
          x && x.f32 ? Float32Array.from(x.f32) : x,
        );
      },
      readFileSync(kept, 'utf8'),
    );
    const shot = (t: number) =>
      page.evaluate(
        ([t, lang, url]) => {
          const el = document.querySelector('canvas')!,
            w = window as unknown as { frame: Function; walk: unknown };
          w.frame(el, w.walk, lang, t, url);
          return el.toDataURL('image/png').slice(22);
        },
        [t, lang, opt('url')] as const,
      );
    if (only) {
      for (const t of only.split(','))
        writeFileSync(
          join(root, `film/walk-${shape}-${lang}-${t}.png`),
          Buffer.from(await shot(Number(t)), 'base64'),
        );
      return;
    }
    const to = join(root, `film/walk-${shape}-${lang}.mp4`),
      seconds = await page.evaluate(() => (window as unknown as { LENGTH: number }).LENGTH);
    const film = spawn(
      'ffmpeg',
      [
        '-y',
        '-loglevel',
        'error',
        '-f',
        'image2pipe',
        '-framerate',
        String(FPS),
        '-c:v',
        'png',
        '-i',
        '-',
        '-c:v',
        'libx264',
        '-preset',
        'slow',
        '-crf',
        '17',
        '-pix_fmt',
        'yuv420p',
        '-movflags',
        '+faststart',
        to,
      ],
      { stdio: ['pipe', 'inherit', 'inherit'] },
    );
    for (let i = 0; i < seconds * FPS; i++)
      if (!film.stdin.write(Buffer.from(await shot(i / FPS), 'base64')))
        await new Promise((ok) => film.stdin.once('drain', ok));
    film.stdin.end();
    await new Promise((ok) => film.once('close', ok));
    console.log(to);
  }),
);
await browser.close();
