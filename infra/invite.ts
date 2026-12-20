// Lets the next people on the list in, in the order they came.
//
//   npm run invite                    how the groups stand
//   npm run invite -- 50              a code and a letter for the next fifty; it asks before it writes to anybody
//   npm run invite -- --by-hand 3     three codes to give by hand, without a letter
//
// For the live site, give it the site's own DATABASE_URL, APP_URL and RESEND_API_KEY.
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { cohorts, createCtx, readEnv } from '@forenod/api';
import { keyPair } from '@forenod/record';

const root = resolve(import.meta.dirname, '..');
if (existsSync(join(root, '.env.local'))) process.loadEnvFile(join(root, '.env.local'));
process.env.FORENOD_DATA = resolve(root, process.env.FORENOD_DATA || '.data');
const args = process.argv.slice(2);
const n = Number(args.find((x) => /^\d+$/.test(x)) ?? 0);
const env = readEnv();
const say = (s = ''): void => console.log(s && `  ${s}`);
const people = (x: number): string => `${x} ${x === 1 ? 'person' : 'people'}`;

// The folder database belongs to one program at a time.
if (
  !env.databaseUrl &&
  (await fetch(`http://localhost:${process.env.PORT || 4747}/v1/health`, {
    signal: AbortSignal.timeout(1500),
  }).then(
    (r) => r.ok,
    () => false,
  ))
) {
  say(
    `Forenod is running and is using the database. Open ${env.app}/app/health and let people in there, or stop it first.`,
  );
  process.exit(1);
}
const c = await createCtx({ env, key: keyPair() }); // nothing here is signed, so this key is thrown away
const done = async (code = 0): Promise<never> => {
  await c.idle();
  await c.db.close();
  process.exit(code);
};

const waiting = await cohorts.waiting(c);
if (args.includes('--by-hand')) {
  for (const k of await cohorts.byHand(c, Math.max(1, Math.min(n || 1, 50))))
    say(`${cohorts.spaced(k)}   ${env.app}/signin?code=${cohorts.spaced(k)}`);
  say();
  say('Each makes one account.');
  await done();
}
if (!n) {
  say(
    `${people(waiting)} waiting on the list.${env.inviteOnly ? '' : ' The doors are open to everybody; FORENOD_INVITE_ONLY=1 on the live site closes them.'}`,
  );
  say();
  for (const g of await cohorts.groups(c))
    say(
      `${(g.cohort === null ? 'Open doors' : g.cohort === 0 ? 'By hand' : `Group ${g.cohort}`).padEnd(12)}${g.at?.slice(0, 10) ?? ''.padEnd(10)}   ${g.cohort ? `${g.sent} of ${g.made} letters, ` : ''}${g.came} came, ${g.active} really started, ${g.paying} pay`,
    );
  say();
  say('npm run invite -- 50 lets the next fifty in.');
  await done();
}
if (!waiting) {
  say('Nobody is waiting.');
  await done();
}
const next = Math.min(n, waiting);
const post = env.local || !!env.resend;
say(
  env.resend
    ? `This writes to ${people(next)} now, from ${env.emailFrom}.`
    : env.local
      ? `This makes ${next} letters. Nothing leaves this computer; they are at ${env.app}/outbox.`
      : `This makes ${next} codes. There is no RESEND_API_KEY here, so the live site writes the letters itself, within five minutes.`,
);
if (!args.includes('--yes')) {
  if (!process.stdin.isTTY) {
    say('Add --yes to go on without being asked.');
    await done(1);
  }
  const ask = createInterface({ input: process.stdin, output: process.stdout });
  const a = (await ask.question('  Go on? (y/N) ')).trim().toLowerCase();
  ask.close();
  if (!['y', 'yes', 'e', 'evet'].includes(a)) {
    say('Nothing was done.');
    await done();
  }
}
const r = await cohorts.nextTurn(c, n, 'command');
let sent = 0;
if (post)
  for (;;) {
    const k = await cohorts.sendTurns(c, 40);
    if (!k) break;
    sent += k;
    if (env.resend) say(`${sent} of ${r.made} letters sent`);
  }
say(
  `Group ${r.cohort}: ${r.made} codes${post ? `, ${sent} letters` : ''}. ${people(r.waiting)} still waiting.`,
);
if (post && sent < r.made) say('The rest are tried again by the site, twice more.');
await done();
