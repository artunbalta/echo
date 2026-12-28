/**
 * WHAT READING REALLY COSTS (C158). A credit says how much somebody may tell; this says what it cost us, from the bill's own figures: every answer
 * comes with how much was read and written for it. It is kept by the month (`keep.ts`), as a number and nothing else.
 *
 * The prices are the reader's public ones on the day written beside them, in dollars for a million pieces of a word. `wrote` is what was laid
 * by for five minutes, `kept` what was read from there. A piece at a dollar a million is a millionth of a dollar, so the sum is in millionths.
 */
export const RATE = { model: 'claude-haiku-5-5', since: '2026-12-27', fresh: 0.1, wrote: 0.125, kept: 0.01, out: 0.5 } as const;
export type Use = { fresh: number; wrote: number; kept: number; out: number };
export const none = (): Use => ({ fresh: 0, wrote: 0, kept: 0, out: 0 });
export const plus = (a: Use, b: Use): Use => ({ fresh: a.fresh + b.fresh, wrote: a.wrote + b.wrote, kept: a.kept + b.kept, out: a.out + b.out });
export const useOf = (u: { input_tokens: number; output_tokens: number; cache_creation_input_tokens?: number | null; cache_read_input_tokens?: number | null }, /** How many times dearer the one who answered is. */ dearer = 1): Use => ({ fresh: u.input_tokens * dearer, wrote: (u.cache_creation_input_tokens ?? 0) * dearer, kept: (u.cache_read_input_tokens ?? 0) * dearer, out: u.output_tokens * dearer });
export const microsOf = (u: Use): number => Math.ceil(u.fresh * RATE.fresh + u.wrote * RATE.wrote + u.kept * RATE.kept + u.out * RATE.out - 1e-6);

/**
 * The counter there is adds one at a time, so it counts tenths of a cent. What is left over is counted as a whole one just as often as it is worth: one
 * reading may be off by a tenth of a cent, a month of them comes out right.
 */
const TENTH = 1000;
export const tenths = (micros: number, chance: number): number => Math.floor(micros / TENTH) + Number(chance < (micros % TENTH) / TENTH);
