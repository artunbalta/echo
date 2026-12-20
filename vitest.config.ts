import { defineConfig } from 'vitest/config';

// Forenod's own tests. The village's run with Node's test runner: `npm run test:village`.
export default defineConfig({
  test: {
    include: [
      'packages/{cli,db,game,model,record,taxonomy}/test/**/*.test.ts',
      'apps/{api,mcp,web}/test/**/*.test.ts',
      'infra/test/**/*.test.ts',
    ],
  },
});
