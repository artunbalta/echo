// Puts the real program where the small script was, so a hook starts in a few milliseconds and not in a hundred.
import { chmodSync, existsSync, renameSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';
const bin = join(import.meta.dirname ?? new URL('.', import.meta.url).pathname, 'bin');
const mine = join(bin, `forenod-${process.platform}-${process.arch}`);
if (process.platform === 'win32' || !existsSync(mine)) process.exit(0);
try {
  const t = join(bin, '.forenod.tmp');
  copyFileSync(mine, t);
  chmodSync(t, 0o755);
  renameSync(t, join(bin, 'forenod'));
} catch {
  /* the small script still works */
}
