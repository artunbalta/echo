/**
 * The parcel held for this browser (DECISIONS C115), and the one place that asks for it.
 *
 * Kept in the browser as the cell, its key and when it lapses, so someone who comes back inside the two
 * days finds the same parcel with the hours it has left, rather than a new one and a fresh 48. Once an
 * email is left it is marked kept. A browser that refuses storage holds it for the page.
 */
export const PARCEL_KEY = "echo.parcel";
/** How long a parcel waits for an email. The page says it, and the database is told it. */
export const HOLD_HOURS = 48;

export interface HeldParcel {
  cell: string;
  key: string;
  until: number;
  kept?: boolean;
}

/** A parcel's short name: the first seven of its cell, which no other founding parcel shares. */
export const shortId = (cell: string) => cell.slice(0, 7);

/** Whole hours left, as the page says them: 48 when it has just been held, never less than 1. */
export const hoursLeft = (until: number, now: number) => Math.min(HOLD_HOURS, Math.max(1, Math.ceil((until - now) / 3_600_000)));

function parse(raw: string | null): HeldParcel | null {
  try {
    const p = JSON.parse(raw ?? "null") as HeldParcel | null;
    return p && /^[0-9a-f]{15}$/.test(p.cell) && /^[0-9a-f]{32}$/.test(p.key) && Number.isFinite(p.until) ? p : null;
  } catch {
    return null;
  }
}

let current: HeldParcel | null = null;
let asking: Promise<HeldParcel | null> | null = null;

function remember(parcel: HeldParcel): HeldParcel {
  current = parcel;
  try {
    localStorage.setItem(PARCEL_KEY, JSON.stringify(parcel));
  } catch {
    // held for this page only
  }
  return parcel;
}

/** The parcel this browser was last given, lapsed or not. */
function last(): HeldParcel | null {
  try {
    return parse(localStorage.getItem(PARCEL_KEY)) ?? current;
  } catch {
    return current;
  }
}

/** The parcel that is this browser's now: kept, or still held. */
export function heldParcel(): HeldParcel | null {
  const p = last();
  return p && (p.kept || p.until > Date.now()) ? p : null;
}

/**
 * This browser's parcel, asking for one if it has none. `here` is the parcel they are looking at: theirs
 * if it is free. Null means nothing could be held, and the page promises nothing.
 */
export function holdParcel(here?: string): Promise<HeldParcel | null> {
  const have = heldParcel();
  if (have) return Promise.resolve(have);
  return (asking ??= (async () => {
    try {
      const res = await fetch("/api/parcel/hold", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ cell: here ?? last()?.cell }),
      });
      const given = res.ok ? parse(JSON.stringify(await res.json())) : null;
      return given && remember({ cell: given.cell, key: given.key, until: given.until });
    } catch {
      return null;
    } finally {
      asking = null;
    }
  })());
}

/** An email was left for it. */
export function markKept(cell: string): void {
  const p = last();
  if (p?.cell === cell) remember({ ...p, kept: true });
}

/** Forget it here. One that was kept stays with the address it was kept for. */
export function forgetParcel(): void {
  current = null;
  try {
    localStorage.removeItem(PARCEL_KEY);
  } catch {
    // nothing was kept to remove
  }
}
