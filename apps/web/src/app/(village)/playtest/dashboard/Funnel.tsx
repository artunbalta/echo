"use client";
import { useEffect, useState } from "react";
import type { FunnelRow } from "@/lib/launchFunnel";
import s from "./Dashboard.module.css";

const heads = ["Started", "Choice 4", "Village", "Email"];
const names: Record<string, string> = { all: "Everyone", none: "No tag" };

/** The launch's four numbers, by link. A link is tagged by adding `?ref=x` to it. */
export default function Funnel({ onLock }: { onLock: () => void }) {
  const [days, setDays] = useState(7);
  const [data, set] = useState<{ counting: boolean; rows: FunnelRow[] } | null>(null);
  const [failed, fail] = useState(false);
  useEffect(() => {
    const ctl = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function load() {
      try {
        if (document.hidden) return;
        const r = await fetch("/api/playtest/owner/funnel?days=" + days, { cache: "no-store", signal: ctl.signal });
        if (r.status === 401) return onLock();
        if (!r.ok) throw Error();
        set(await r.json());
        fail(false);
      } catch {
        if (!ctl.signal.aborted) fail(true);
      } finally {
        if (!ctl.signal.aborted) timer = setTimeout(load, 30000);
      }
    }
    void load();
    return () => {
      ctl.abort();
      clearTimeout(timer);
    };
  }, [days, onLock]);
  return (
    <section className={s.wait} aria-label="Funnel">
      <div className={s.flex}>
        <strong>From link to email</strong>
        <select aria-label="Counted over" value={days} onChange={(e) => setDays(Number(e.target.value))}>
          <option value={1}>Today</option>
          <option value={7}>7 days</option>
          <option value={30}>30 days</option>
        </select>
      </div>
      {failed && <p role="alert">Counts unavailable. Trying again.</p>}
      {data && !data.counting && <p>Nothing is counted yet. The database needs update 0044.</p>}
      {data?.counting && (
        <div className={s.funnel}>
          <table>
            <thead>
              <tr>
                <th scope="col">Link</th>
                {heads.map((h) => (
                  <th scope="col" key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.rows.map((row) => (
                <tr key={row.source} data-source={row.source}>
                  <th scope="row">{names[row.source] ?? row.source}</th>
                  {row.counts.map((n, i) => (
                    <td key={i}>
                      {n.toLocaleString("en-US")}
                      {i > 0 && row.counts[0]! > 0 && <small>{Math.round((100 * n) / row.counts[0]!)}%</small>}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <small>Page loads, by UTC day. Percentages are of games started. Tag a link by adding ?ref=x to it.</small>
        </div>
      )}
    </section>
  );
}
