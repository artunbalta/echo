// `npm run film`: the film of the landing page as video files, for places that want a file.
// It draws the same frames as the site does, one by one, so nothing is recorded from a screen.
//   npm run film                     all four: wide and tall, English and Turkish
//   npm run film -- tall tr          only that one
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..'),
  want = process.argv.slice(2),
  fps = 60;
const SHAPES = { wide: [1920, 1080], tall: [1080, 1920] };
const jobs = Object.keys(SHAPES)
  .filter((s) => !want.some((w) => w in SHAPES) || want.includes(s))
  .flatMap((shape) =>
    ['en', 'tr']
      .filter((l) => !want.some((w) => w === 'en' || w === 'tr') || want.includes(l))
      .map((lang) => ({ shape, lang })),
  );

process.removeAllListeners('warning');
const { chromium } = await import('playwright-core');
const browser = await chromium.launch({ channel: 'chrome' }).catch(() => {
  console.error('This needs Google Chrome on this computer.');
  process.exit(1);
});
const strip = (file) =>
  stripTypeScriptTypes(readFileSync(join(root, 'apps/web/src/components', file), 'utf8'))
    .replace(/^import .*$/gm, '')
    .replace(/^export /gm, '');
const profile = readFileSync(join(root, 'apps/web/src/components/ink/Head.tsx'), 'utf8').match(
  /const PROFILE = '[^']+';/,
)[0];
const code = `${profile}\n${strip('film/frames.ts')}\nwindow.frame = frame; window.LENGTH = LENGTH;`;
mkdirSync(join(root, 'film'), { recursive: true });

await Promise.all(
  jobs.map(async ({ shape, lang }) => {
    const [w, h] = SHAPES[shape],
      to = join(root, 'film', `it-nods-before-you-do-${shape}-${lang}.mp4`);
    const page = await browser.newPage();
    await page.setContent(`<canvas width="${w}" height="${h}"></canvas>`);
    await page.addScriptTag({ content: code });
    const film = spawn(
      'ffmpeg',
      [
        '-y',
        '-loglevel',
        'error',
        '-f',
        'image2pipe',
        '-framerate',
        String(fps),
        '-c:v',
        'png',
        '-i',
        '-',
        '-i',
        join(root, 'apps/web/public/film/nod.m4a'),
        '-vf',
        'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
        '-colorspace',
        'bt709',
        '-color_primaries',
        'bt709',
        '-color_trc',
        'bt709',
        '-color_range',
        'tv',
        '-c:v',
        'libx264',
        '-preset',
        'medium',
        '-crf',
        '14',
        '-c:a',
        'aac',
        '-b:a',
        '192k',
        '-shortest',
        '-movflags',
        '+faststart',
        to,
      ],
      { stdio: ['pipe', 'inherit', 'inherit'] },
    );
    const done = new Promise((ok, no) =>
      film.on('close', (c) => (c === 0 ? ok() : no(new Error(`ffmpeg ended with ${c}`)))),
    );
    const last = (await page.evaluate(() => window.LENGTH)) * fps;
    for (let i = 0; i < last; i += 10) {
      const shots = await page.evaluate(
        ([from, n, fps, lang]) => {
          const c = document.querySelector('canvas');
          return Array.from({ length: n }, (_, k) => {
            window.frame(c, lang, (from + k) / fps, false, false);
            return c.toDataURL('image/png').slice(22);
          });
        },
        [i, Math.min(10, last - i), fps, lang],
      );
      for (const s of shots)
        if (!film.stdin.write(Buffer.from(s, 'base64')))
          await new Promise((ok) => film.stdin.once('drain', ok));
    }
    film.stdin.end();
    await done;
    await page.close();
    console.log(to.replace(`${root}/`, ''));
  }),
);
await browser.close();
