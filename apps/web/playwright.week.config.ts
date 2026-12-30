import { defineConfig } from '@playwright/test';
import { randomInt } from 'node:crypto';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// The desktop development server has ONE on-disk account for all tabs.
// Never run these flows against an existing desk or reuse a running server.
const root = (process.env.WEEK_E2E_TEMP ??= mkdtempSync(join(tmpdir(), 'week-e2e-')));
const port = (process.env.WEEK_E2E_PORT ??= String(randomInt(21000, 45000)));
if (!/^\d{5}$/.test(port)) throw Error('Invalid local test port');
const baseURL = 'http://127.0.0.1:' + port;
export default defineConfig({
  testDir: './tests/e2e',
  testMatch: 'week.spec.ts',
  workers: 1,
  retries: 0,
  forbidOnly: true,
  timeout: 180000,
  expect: { timeout: 20000 },
  reporter: 'list',
  outputDir: join(root, 'results'),
  use: {
    baseURL,
    browserName: 'chromium',
    timezoneId: 'Europe/London',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: {
    // Use the same compiler as the desk's regular dev server and production build.
    command: '../../node_modules/.bin/next dev --hostname 127.0.0.1 --port ' + port,
    url: baseURL + '/dashboard',
    timeout: 240000,
    reuseExistingServer: false,
    env: {
      FORENOD_ACCOUNT: join(root, 'disposable.json'),
      FORENOD_DATA: join(root, 'data'),
      FORENOD_DESKS: 'memory',
      FORENOD_NO_CLOCK: '1',
      NEXT_DIST_DIR: '.next-week',
      NEXT_TELEMETRY_DISABLED: '1',
    },
  },
});
