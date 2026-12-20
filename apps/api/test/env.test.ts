import { describe, expect, it } from 'vitest';
import { createCtx, readEnv } from '../src/index.ts';

describe('where it runs', () => {
  it('sends no letters from somebody’s own computer, whatever keys lie around, unless it is told to', () => {
    expect(readEnv({ RESEND_API_KEY: 're_x' }).resend).toBeUndefined();
    expect(readEnv({ RESEND_API_KEY: 're_x', FORENOD_SEND: '1' }).resend).toBe('re_x');
    expect(readEnv({ RESEND_API_KEY: 're_x', APP_URL: 'https://forenod.com' }).resend).toBe('re_x');
  });
  it('a host that was not told its address is never taken for somebody’s own computer', async () => {
    const env = readEnv({ VERCEL_URL: 'echo-abc.vercel.app' });
    expect(env).toMatchObject({ app: 'https://echo-abc.vercel.app', local: false, inviteOnly: false });
    expect(readEnv({ VERCEL_URL: 'a.vercel.app', VERCEL_PROJECT_PRODUCTION_URL: 'forenod.com' }).app).toBe(
      'https://forenod.com',
    );
    await expect(createCtx({ env })).rejects.toMatchObject({ status: 503, code: 'not_set_up' });
    expect(readEnv({}).local).toBe(true);
  });
});
