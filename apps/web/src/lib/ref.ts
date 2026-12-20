/**
 * Where a visitor came from (DECISIONS C115): the tag on the link they followed, `?ref=x`.
 *
 * The tag names a LINK and never a person: "x" for the one posted there, "friend" for an invitation,
 * "mail" for the confirmation. It rides along with the step counts (`lib/steps.ts`), so "how many of the
 * people who came from X left an email" has an answer, and nothing else is done with it.
 *
 * Kept for the tab (`sessionStorage`), because the first page opened carries the tag and the pages that
 * count do not: Play is a client navigation to `/echo/first#play`, and Turkish is a full one to `/echo/tr`. A
 * browser that refuses storage keeps it for the page.
 *
 * On a slow phone Play is pressed before any of this has run, and the browser simply follows the link. The
 * page it opens is then told by the browser where it came from, with the tag still on it.
 */
const KEY = "echo.ref";
const SHAPE = /^[a-z0-9_-]{1,16}$/;

/** A tag as it is counted, or null for anything that is not one. The server asks the same question. */
export function refFrom(value: unknown): string | null {
  const tag = typeof value === "string" ? value.trim().toLowerCase() : "";
  return SHAPE.test(tag) ? tag : null;
}

/** The tag on the page of ours that led here, if this one was opened before that one had woken up. */
function refBefore(): string | null {
  try {
    const before = new URL(document.referrer);
    return before.origin === window.location.origin ? refFrom(before.searchParams.get("ref")) : null;
  } catch {
    return null;
  }
}

function keep(tag: string): void {
  current = tag;
  try {
    window.sessionStorage.setItem(KEY, tag);
  } catch {
    // kept for this page only
  }
}

let current: string | null = null;

/** The tag this visit came with. A tag in the address wins over one kept earlier in the tab. */
export function visitRef(): string | null {
  if (typeof window === "undefined") return null;
  const said = refFrom(new URLSearchParams(window.location?.search ?? "").get("ref"));
  if (said && said !== current) keep(said);
  if (current) return current;
  try {
    current = refFrom(window.sessionStorage.getItem(KEY));
  } catch {
    // nothing kept
  }
  if (current) return current;
  const before = refBefore();
  if (before) keep(before);
  return current;
}

/** The same address with a tag on it, for a link this site hands out. The fragment stays last. */
export function tagged(url: string, ref: string): string {
  const [base, hash] = url.split("#", 2) as [string, string | undefined];
  return `${base}${base.includes("?") ? "&" : "?"}ref=${ref}${hash === undefined ? "" : `#${hash}`}`;
}
