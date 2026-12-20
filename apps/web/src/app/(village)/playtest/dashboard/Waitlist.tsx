"use client";
import { useEffect, useState } from "react";
import s from "./Dashboard.module.css";

type Row = { name: string; email: string; created_at: string; seat: number | null };
type Page = { total: number; rows?: Row[]; more?: boolean };
const goal = 1000;
export default function Waitlist({ onLock }: { onLock: () => void }) {
  const [page, show] = useState<number | null>(null);
  const [data, set] = useState<Page | null>(null);
  const [failed, fail] = useState(false);
  const [reload, request] = useState(0);
  const move = (p: number | null) => {
    set((prev) => prev && { total: prev.total });
    show(p);
  };
  useEffect(() => {
    const ctl = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function load() {
      try {
        if (document.hidden) return;
        const r = await fetch("/api/playtest/owner/waitlist" + (page === null ? "" : "?page=" + page), {
          cache: "no-store",
          signal: ctl.signal,
        });
        if (r.status === 401) {
          onLock();
          return;
        }
        if (!r.ok) throw Error();
        const result: Page = await r.json();
        if (!Number.isSafeInteger(result.total) || (page !== null && !Array.isArray(result.rows)))
          throw Error();
        if (ctl.signal.aborted) return;
        set(result);
        fail(false);
      } catch {
        if (!ctl.signal.aborted) {
          fail(true);
          set(null);
        }
      } finally {
        if (!ctl.signal.aborted) timer = setTimeout(load, 30000);
      }
    }
    void load();
    return () => {
      ctl.abort();
      clearTimeout(timer);
    };
  }, [page, reload, onLock]);
  return (
    <section className={s.wait} aria-label="Waitlist">
      <div className={s.flex}>
        <strong>Waitlist {data && <span>{data.total.toLocaleString("en-US")} / 1,000</span>}</strong>
        <button aria-expanded={page !== null} onClick={() => move(page === null ? 0 : null)}>
          {page === null ? "View signups" : "Hide signups"}
        </button>
      </div>
      {data && <progress aria-label="Signups toward 1,000" value={Math.min(goal, data.total)} max={goal} />}
      {failed && (
        <p role="alert">
          Waitlist unavailable. <button onClick={() => request((n) => n + 1)}>Retry</button>
        </p>
      )}
      {page !== null && (
        <>
          <div className={s.flex}>
            <small>Invitation list only. Updated every 30 seconds.</small>
            <button onClick={() => request((n) => n + 1)}>Update list</button>
          </div>
          {!failed && !data?.rows && <p role="status">Loading signups…</p>}
          {data?.rows && (
            <>
              {data.rows.length === 0 ? (
                <p>No signups on this page.</p>
              ) : (
                <ol className={s.contacts}>
                  {data.rows.map((row) => (
                    <li key={row.email}>
                      <span>{row.seat !== null ? "#" + row.seat : ""}</span>
                      <div>
                        {row.email}
                        {row.name && <small>{row.name}</small>}
                      </div>
                      <small>{new Date(row.created_at).toLocaleDateString("en-GB")}</small>
                    </li>
                  ))}
                </ol>
              )}
              <div className={s.flex}>
                <button disabled={page === 0} onClick={() => move(page - 1)}>
                  Newer
                </button>
                <small>Page {page + 1}</small>
                <button disabled={!data.more} onClick={() => move(page + 1)}>
                  Older
                </button>
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}
