// A pass for "Who's human?" (docs/DECISIONS.md C140) given for nothing: for a first team, a school, a friend's evening.
//
//   npm run human:pass                     an evening for up to twelve, good for a day
//   npm run human:pass -- evening 72       the same, good for 72 hours
//   npm run human:pass -- team 336         a team's, good for two weeks
//
// It prints a link. Whoever opens it has the pass, on as many computers as they like, until it runs out: it cannot be taken
// back, so give it the hours it needs and no more. For the live site, give it the site's own ECHO_HUMAN_SECRET and APP_URL.
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { HUMAN, roomsOf, seatsOf, type HumanPass } from '@echo/shared';
import { signHumanPass } from '@echo/shared/standin';

const root = resolve(import.meta.dirname, '..');
if (existsSync(join(root, '.env.local'))) process.loadEnvFile(join(root, '.env.local'));
const app = (process.env.APP_URL || `http://localhost:${process.env.PORT || 4747}`).replace(/\/$/, '');
const kept = join(resolve(root, process.env.FORENOD_DATA || '.data'), 'village.key');
const secret =
  process.env.ECHO_HUMAN_SECRET ||
  process.env.ECHO_IDENTITY_SECRET ||
  (!process.env.APP_URL && existsSync(kept) ? readFileSync(kept, 'utf8').trim() : '');

const [kind = 'evening', hours = String(HUMAN.eveningH)] = process.argv.slice(2);
const h = Number(hours);
if ((kind !== 'evening' && kind !== 'team') || !(h > 0 && h <= 24 * 62)) {
  console.error('  npm run human:pass -- evening|team [hours, at most 1488]');
  process.exit(1);
}
if (!secret) {
  console.error(
    '  ECHO_HUMAN_SECRET is not set: a pass has to be signed with the key the site reads it with.',
  );
  process.exit(1);
}
const now = Date.now();
const pass: HumanPass = {
  id: `given-${randomBytes(12).toString('base64url')}`,
  kind,
  from: now,
  exp: now + h * 3_600_000,
  by: 'given',
};
console.log(`
  ${app}/api/human/pass?p=${encodeURIComponent(signHumanPass(pass, secret))}

  Up to ${seatsOf(pass)} in a game, ${roomsOf(pass)} at a time, until ${new Date(pass.exp).toLocaleString('en-GB')}.
`);
