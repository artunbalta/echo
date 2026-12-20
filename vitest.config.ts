import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// Forenod's own tests. The village's run with Node's test runner: `npm run test:village`.
export default defineConfig({
  // the site's own `@/` paths, for the few tests that draw one of its parts
  resolve: { alias: { '@': fileURLToPath(new URL('./apps/web/src', import.meta.url)) } },
  test: {
    include: [
      'packages/{cli,db,game,model,record,taxonomy}/test/**/*.test.ts',
      'apps/{api,mcp,web}/test/**/*.test.ts',
      'infra/test/**/*.test.ts',
    ],
    // most of them start a database of their own, and on a computer with other work to do that can take more than the five seconds there are by default
    testTimeout: 30_000,
    // a test never asks anybody's own account: should GitHub's program be found after all, it has nowhere to go and no key to go with
    env: { GH_HOST: 'none.invalid', GH_TOKEN: 'none', GITHUB_TOKEN: '', GH_ENTERPRISE_TOKEN: '' },
  },
});
