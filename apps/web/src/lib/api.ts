'use client';

export class Refused extends Error {
  readonly code: string;
  readonly status: number;
  readonly more: any;
  constructor(status: number, code: string, message: string, more: any) {
    super(message);
    this.code = code;
    this.status = status;
    this.more = more;
  }
}
/** Ask our own API from the page. The hour of the day is the visitor's own. */
export async function ask<T = any>(path: string, body?: unknown, method?: string): Promise<T> {
  let r: Response;
  try {
    r = await fetch(`/v1${path}`, {
      method: method ?? (body === undefined ? 'GET' : 'POST'),
      headers: {
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
        'x-tz': Intl.DateTimeFormat().resolvedOptions().timeZone,
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      credentials: 'same-origin',
    });
  } catch {
    throw new Refused(0, 'offline', 'No answer. Are you online?', null);
  }
  const v = await r.json().catch(() => null);
  if (!r.ok) throw new Refused(r.status, v?.error ?? 'server', v?.message ?? 'Something went wrong here.', v);
  return v as T;
}
