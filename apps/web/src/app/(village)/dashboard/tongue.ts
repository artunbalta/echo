/**
 * The language the desk speaks to whoever sits at it (C186). It is one for a whole page: it is set before the desk is loaded, and changing it
 * loads the page again. What is written is understood in any language, that has nothing to do with this. A worker is told by its name. On the
 * server nothing is set, so what is said to a reader stays word for word what it was; what comes back in the desk's language is asked for by name.
 */
export type Tongue = 'en' | 'tr';
const here = globalThis as typeof globalThis & { deskTongue?: Tongue }, named = typeof self !== 'undefined' && /\.en$/.test((self as { name?: string }).name ?? '');
const set: Tongue = here.deskTongue ?? (named ? 'en' : 'tr');
export const tongue = (): Tongue => set;
/** One of the two, as the desk speaks. */
export const either = <T>(en: T, tr: T): T => (set === 'en' ? en : tr);
/** How days and numbers are written. */
export const locale = () => either('en-GB', 'tr-TR');
export const percent = (n: number | string) => either(n + '%', '%' + n);
/** What a worker is called, so that it speaks the same. */
export const spoken = (name: string) => name + '.' + set;
