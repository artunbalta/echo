// Puts the .sql files into a module, so the server needs no files beside it. Run by `npm run migrations`.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const all = readdirSync(here)
  .filter((f) => f.endsWith('.sql'))
  .sort()
  .map((f) => ({ id: f.replace('.sql', ''), sql: readFileSync(join(here, f), 'utf8') }));
writeFileSync(
  join(here, '../src/migrations.gen.ts'),
  `// Made by migrations/build.mjs. Do not edit by hand.\nexport const MIGRATIONS: { id: string; sql: string }[] = ${JSON.stringify(all)};\n`,
);
console.log(all.map((m) => m.id).join(', '));
