#!/usr/bin/env node
import { hook } from './hook.ts';
import { complain } from './store.ts';

const [, , cmd, ...rest] = process.argv;
if (cmd === 'hook') {
  // an agent is waiting. Whatever happens, be gone in time and never with a code that means something to it
  const limit = setTimeout(() => process.exit(0), rest[1] === 'Stop' ? 4500 : 2600);
  const { stdin } = await import('./commands/index.ts');
  try {
    await hook(rest[0] ?? '', rest[1] ?? '', await stdin(1500), {
      env: process.env,
      now: Date.now(),
      out: (s) => {
        process.stdout.write(s);
      },
    });
  } catch (e) {
    complain(`hook ${rest.slice(0, 2).join(' ')}`, e);
  }
  clearTimeout(limit);
  if (process.stdout.writableLength) await new Promise((r) => process.stdout.once('drain', r));
  process.exit(0);
} else {
  const { command } = await import('./commands/index.ts');
  process.stdout.on('error', (e: NodeJS.ErrnoException) => {
    if (e.code === 'EPIPE') process.exit(0);
  });
  process.on('SIGINT', () => {
    process.stdout.write('\n');
    process.exit(130);
  });
  try {
    process.exit(await command(process.argv.slice(2)));
  } catch (e) {
    complain(cmd ?? '', e);
    console.error(`! ${e instanceof Error ? e.message : e}`);
    process.exit(1);
  }
}
