// Build an offline first-participant desk and an isolated browser QA page.
// Both import the exact same application components. Never copy any account files.
import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
const root = fileURLToPath(new URL('../../', import.meta.url));
const folder = join(root, 'apps/web/src/app/(village)/dashboard');
const style = await readFile(join(folder, 'desk.css'), 'utf8');
await mkdir(join(root, 'release'), { recursive: true });
for (const qa of [true, false]) {
  const filename = qa ? 'Forenod-UI-Check' : 'Forenod-Pilot';
  const starter =
    !qa && process.argv.includes('--private-first')
      ? JSON.parse(await readFile(join(root, '.data/weekly-01.json'), 'utf8'))
      : null;
  const source = await readFile(new URL(qa ? 'browser-test.jsx' : 'pilot.jsx', import.meta.url), 'utf8');
  const result = await build({
    stdin: { contents: source, resolveDir: folder, loader: 'jsx' },
    define: { __PRIVATE_START__: JSON.stringify(starter), 'process.env.NODE_ENV': '"production"' },
    platform: 'browser',
    bundle: true,
    write: false,
    minify: true,
    jsx: 'automatic',
    tsconfig: join(root, 'apps/web/tsconfig.json'),
  });
  const js = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  const html = `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'">
<title>${filename}</title><style>${style}
body{background:#111;color:#eee;font:15px/1.45 system-ui;margin:0}
#root{min-width:0;container-type:inline-size;}
.forenodDesk{overflow:auto;display:block;position:relative;min-height:100vh}
header.local,section.local{padding:18px 20px;max-width:765px;margin:auto;border-bottom:1px solid #333}
.local strong{color:#efac84}.local p{font-size:14px;color:#ccc}
.local button{background:#242424;color:#fff;padding:9px 14px;margin:3px;border-radius:8px;border:1px solid #444;cursor:pointer}
#checks{color:#bde0ca;white-space:pre-line}
</style></head><body><div id="mount"></div><script>${js}</script></body></html>`;
  await writeFile(join(root, 'release', filename + '.html'), html, { mode: 0o600 });
  console.log(filename, html.length);
}
