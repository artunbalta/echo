// `npm run key`: a new signing key for the live server. It signs the permissions and the daily line of the transparency log.
// It is shown once and written nowhere. Put it in the secret store of wherever the server runs.
import { keyPair } from '../packages/record/src/index.ts';

const k = keyPair();
console.log(`
  SIGNING_KEY=${k.secret}

  Keep that line secret. The public half, which may be shown to anybody:
  ${k.public}

  Build the program people install with it, so that it trusts nothing else:
  FORENOD_RELEASE_KEYS=${k.public} npm run build:cli -- --all

  Changing keys later: put the old public half in OLD_PUBLIC_KEYS, so that old records still check out.
`);
