// The table ten friends sit at (/ten, docs/paper/ANALYSIS-PLAN.md) says that nothing of theirs leaves this computer, and
// that everybody meets the same two villages. The village's own .env.local may hold the keys of a live one, with what other
// people left there. So whatever is asked at the table's address, http://127.0.0.1, is answered as if there were no keys
// (apps/web/src/lib/sealed.ts), and while it is being answered this program reaches nobody. The browser is told the same of
// the page (apps/web/next.config.mjs). At http://localhost, where the owner plays, nothing changes.
import { AsyncLocalStorage } from 'node:async_hooks';

const inside = (globalThis.__forenodTable ??= new AsyncLocalStorage());

/** Whether a request came to the table. Forenod's own API is not part of it: agents ask there by either name. */
export const toTheTable = (q) =>
  /^127\.0\.0\.1(:\d+)?$/.test(q.headers?.host ?? '') && !/^\/(v1|mcp)(?=[/?]|$)/.test(q.url ?? '/');

/** Called before Next starts, which puts its own layer over `fetch`. */
export function closeTheTable() {
  const reach = globalThis.fetch;
  globalThis.fetch = (...a) =>
    inside.getStore() ? Promise.reject(new TypeError('nothing leaves the table')) : reach(...a);
}

/** Answers as `handle` does, and whoever asks from the table is answered inside it. */
export const withTheTable = (handle) => (q, a) =>
  toTheTable(q) ? inside.run(true, () => handle(q, a)) : handle(q, a);
