/**
 * AT THE TABLE THERE ARE NO KEYS (C127). Ten friends sit down at http://127.0.0.1 on the owner's own computer. They are told that
 * nothing of theirs goes anywhere, and the count holds only if everybody meets the same two villages. The owner's `.env.local` may
 * hold the keys of the live village: with them a friend would walk among what others left there, and what they say to a villager
 * would be sent to a paid model. So a request to that address is answered as if no key had ever been set.
 *
 * `infra/table.mjs` runs such a request inside a store of its own, and refuses every `fetch` made while it is answered. What asks
 * for a key or for the database asks here first, so that the village does what it does without one, instead of failing.
 */
const at = globalThis as unknown as { __forenodTable?: { getStore(): unknown } };

/** Whether what is being answered now was asked at the table. Never, where the site is served any other way. */
export const sealed = (): boolean => at.__forenodTable?.getStore() === true;

/** A key or an address outside, as it is now; nothing at the table. */
export const keyOf = (name: string): string => (sealed() ? "" : (process.env[name] ?? ""));
