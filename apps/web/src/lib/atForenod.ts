/**
 * What Forenod has of somebody's echo, as the village's page knows it: the last walks an agent sent it on (DECISIONS C125), and
 * the numbers of how it plays (`lib/signature.ts`). Both are under their account there and not in this browser, so an erasure
 * here has to ask for them to go as well.
 *
 * A MARK IN THIS BROWSER says that there may be something. Without it nothing is asked, which is nearly everybody; and it goes
 * only once what it stands for has gone, so an erasure that could not reach Forenod asks again the next time.
 */
export const THERE_KEY = "echo.at.forenod";
/** An erasure does not wait longer than this for a server that is not there, ms. */
const WAIT_MS = 3000;

export function markThere(): void {
  try {
    localStorage.setItem(THERE_KEY, "1");
  } catch {
    // a private window: the switch on their settings page in Forenod takes it all back too
  }
}

/** Take back what Forenod has of the echo. Whether there is nothing left there, as far as this browser knows. */
export async function eraseThere(): Promise<boolean> {
  try {
    if (!localStorage.getItem(THERE_KEY)) return true;
  } catch {
    return true;
  }
  const gone = (what: string) =>
    fetch(`/v1/${what}`, { method: "DELETE", credentials: "same-origin" })
      .then((r) => r.ok)
      .catch(() => false);
  const all = Promise.all([gone("walks"), gone("shadow")]).then((r) => r.every(Boolean));
  const ok = await Promise.race([all, new Promise<boolean>((no) => setTimeout(() => no(false), WAIT_MS))]);
  if (ok) localStorage.removeItem(THERE_KEY);
  return ok;
}
