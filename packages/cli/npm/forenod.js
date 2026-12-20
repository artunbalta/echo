#!/usr/bin/env node
// Only here until install.mjs has put the real program in this place (or when scripts were switched off while installing).
const { spawnSync } = require('node:child_process');
const { join } = require('node:path');
const file = join(__dirname, `forenod-${process.platform}-${process.arch}`);
const r = spawnSync(file, process.argv.slice(2), { stdio: 'inherit' });
if (r.error) {
  console.error(`Forenod has no program for ${process.platform}-${process.arch} yet.`);
  process.exit(1);
}
process.exit(r.status === null ? 1 : r.status);
