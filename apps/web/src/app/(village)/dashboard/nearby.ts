/**
 * The microphone, the diary's reading, the scenes and Granola go through programs on one's own computer
 * (`/api/dashboard`). At any other address that route refuses, but by then what was said, or a key, would have
 * been sent for nothing. So it is asked here first, and on the live site nothing leaves the browser.
 */
export const LOCAL_ONLY = 'Bu özellik yalnızca Forenod kendi bilgisayarında çalışırken açık.';
export const nearby = (): boolean =>
  ['localhost', '127.0.0.1'].includes(globalThis.location?.hostname);

export function askNearby(source: string, init: RequestInit): Promise<Response> {
  if (!nearby()) return Promise.reject(Error(LOCAL_ONLY));
  return fetch('/api/dashboard?source=' + source, { method: 'POST', ...init });
}
