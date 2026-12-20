"use client";
import Funnel from "./Funnel";
import Waitlist from "./Waitlist";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Evidence, Cohorts, groupOf } from "./Evidence";
import { names, average, type WindowPlan, type RecordRow, type Kind } from "@/lib/live/protocol";
import { score, median, metricNames, number, signed } from "@/lib/live/summary";
import { obstacles } from "@/lib/first/field";
import Plot from "./Plot";
import s from "./Dashboard.module.css";

const api = "/api/playtest/owner";
const form = (fields: object) => ({
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(fields),
});
const when = (value: string) =>
  new Date(value).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
const idLabel = (id: string) => id.slice(0, 8).toUpperCase();
const tracks: Kind[] = ["study", "ferry", "pair", "ticket", "village"];
const link: Record<Kind, string> = {
  study: "/playtest/study",
  ferry: "/playtest",
  pair: "/playtest/pair",
  ticket: "/echo/first",
  village: "/parcel/84dcee5ffffffff#learning",
};
const total: Record<Kind, number> = { study: 24, pair: 4, ferry: 4, ticket: 5, village: 0 };
const countLabel = (r: RecordRow) => r.data.count + (total[r.data.kind] ? " / " + total[r.data.kind] : "");
type Screen = "checking" | "private" | "ready" | "unavailable";
const stamp = (d: RecordRow, now: number) =>
  d.data.phase === "finished"
    ? "Finished"
    : d.data.phase === "stopped"
      ? "Stopped"
      : now - Date.parse(d.updated) < 90000
        ? "Recent"
        : "Incomplete";
const secs = (n: number) => (Number.isFinite(n) ? n + " s" : "—");
function Details({ rows, kind, probe }: { rows: RecordRow[]; kind: Kind; probe: boolean }) {
  const metrics = score(rows, probe);
  const stats = rows.map((r) => r.data);
  const done = stats.filter((r) => r.phase === "finished");
  const lines: [string, string][] = [];
  const fraction = (title: string, yes: number, n: number) => lines.push([title, n ? yes + " / " + n : "—"]);
  if (kind === "ferry") {
    fraction(
      "Unaided within 90 s",
      done.filter((r) => r.assisted === false && r.seconds <= 90).length,
      stats.length,
    );
    fraction(
      "Understood timing",
      done.filter((r) => r.comprehension === "before").length,
      done.filter((r) => r.comprehension).length,
    );
    fraction("Tried inviting", stats.filter((r) => r.invited).length, stats.length);
    fraction("Checked a prediction", stats.filter((r) => r.reflected).length, stats.length);
    fraction("Predicted own choices", stats.filter((r) => r.predictedSelf).length, stats.length);
    const clarity = stats.flatMap((r) => (r.clarity ? [r.clarity] : []));
    lines.push(["Mean clarity", clarity.length ? average(clarity).toFixed(2) + " / 5" : "—"]);
  }
  if (kind === "pair") {
    fraction("Phone returned", stats.filter((r) => r.handoff !== undefined).length, stats.length);
    lines.push([
      "Median handoff",
      secs(median(stats.flatMap((r) => (r.handoff !== undefined ? [r.handoff] : [])))),
    ]);
    const matched = done.filter((r) => r.friend !== undefined && r.hits !== undefined);
    fraction("Friend wins", matched.filter((r) => r.friend! > r.hits!).length, matched.length);
    fraction("Ties", matched.filter((r) => r.friend === r.hits).length, matched.length);
  }
  if (kind === "ticket") fraction("Answered return ticket", stats.filter((r) => r.returned).length, stats.length);
  if (kind === "study") {
    fraction("Reached checkpoint 6", stats.filter((r) => r.count >= 6).length, stats.length);
    fraction("Reached checkpoint 18", stats.filter((r) => r.count >= 18).length, stats.length);
    fraction("All unseen replies", done.length, stats.length);
  }
  if (kind !== "village" && kind !== "ticket")
    lines.push(["Median completion", secs(median(done.map((r) => r.seconds)))]);
  for (const key of ["hits", "friend", "self"] as const) {
    const results = stats.flatMap((r) => (typeof r[key] === "number" ? [r[key]!] : []));
    if (results.length)
      lines.push([
        { hits: "Echo correct", friend: "Friend correct", self: "Player correct" }[key],
        average(results).toFixed(2) + (kind === "ticket" ? " calls" : " / 3"),
      ]);
  }
  const issues = stats.flatMap((r) => (r.problem ? [r.problem] : (r.friction ?? []).map((o) => obstacles[o])));
  for (const issue of new Set(issues))
    lines.push(["Friction · " + issue, String(issues.filter((i) => i === issue).length)]);
  if (rows.length === 1 && kind === "ferry") {
    const v = stats[0];
    lines.push(
      ["Help received", v.assisted === undefined ? "—" : v.assisted ? "Yes" : "No"],
      ["Prediction timing", v.comprehension ?? "—"],
    );
  }
  return (
    <div className={s.stats}>
      <div>
        <h3>{probe ? "Final comparison" : "Mean loss"}</h3>
        <p>
          {metrics.n} {metrics.n === 1 ? "run" : "runs"} ·{" "}
          {probe ? "All six probes required" : "Equal weight per run"}
        </p>
        <dl>
          <div>
            <dt>Echo</dt>
            <dd>{number(metrics.echo)}</dd>
          </div>
          <div>
            <dt>{probe ? "Frequency" : "Baseline"}</dt>
            <dd>{number(metrics.base)}</dd>
          </div>
          {probe && metrics.n > 0 && (
            <div>
              <dt>Even odds − Echo</dt>
              <dd>{signed(0.25 - metrics.echo)}</dd>
            </div>
          )}
          {metrics.pairs.map((c) => (
            <div key={c.a}>
              <dt>
                {probe && c.a === "base" ? "Frequency" : metricNames[c.a]} − {metricNames[c.b]}
                {c.n > 1 && (
                  <small>
                    {c.positive} of {c.n} positive · SD {number(c.sd)}
                  </small>
                )}
              </dt>
              <dd>{signed(c.gain)}</dd>
            </div>
          ))}
        </dl>
        <p>
          Positive differences favour the second model. Each run is self-reported. Small samples are exploratory.
        </p>
      </div>
      <div>
        <h3>Outcomes</h3>
        <p>
          {rows.length === 1 ? "Selected run" : "Selected group"} · {names[kind]}
        </p>
        <dl>
          {lines.map(([a, b]) => (
            <div key={a}>
              <dt>{a}</dt>
              <dd>{b}</dd>
            </div>
          ))}
          {!lines.length && (
            <div>
              <dt>Measured actions</dt>
              <dd>{stats.reduce((a, r) => a + r.count, 0)}</dd>
            </div>
          )}
        </dl>
        <p>
          {kind === "ticket"
            ? "Only players who shared their ticket are counted. This is not an overall retention rate."
            : kind === "village"
              ? "Up to 120 actions per visit. The first point is the oldest retained observation."
              : "Unfinished runs may still be in progress. Blank values were not reported."}
        </p>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const [copied, copy] = useState("");
  const [mode, screen] = useState<Screen>("checking");
  const [rows, setRows] = useState<RecordRow[]>([]);
  const [changed, time] = useState(0);
  const [problem, warn] = useState("");
  const [loading, busy] = useState(false);
  const [filter, choose] = useState<Kind | null>(null);
  const [selected, select] = useState("");
  const [probe, testing] = useState(false);
  const [search, find] = useState("");
  const [confirm, ask] = useState(false);
  const [requested, refresh] = useState(0);
  const [plans, storePlans] = useState<WindowPlan[]>([]);
  const [scope, chooseScope] = useState("open");
  const [age, period] = useState(30);
  const cache = useRef(new Map<string, { version: string; row: RecordRow }>());
  const main = useRef<HTMLDivElement>(null);
  const lock = useCallback(() => {
    cache.current.clear();
    storePlans([]);
    chooseScope("open");
    setRows([]);
    select("");
    choose(null);
    ask(false);
    screen("private");
  }, []);
  useEffect(() => {
    if (mode === "private") return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    let active = false;
    const controller = new AbortController();
    async function update() {
      if (!alive || active || document.hidden) return;
      active = true;
      busy(true);
      try {
        const get = async (fields?: object) => {
          const res = await fetch(api, {
            cache: "no-store",
            signal: AbortSignal.any([controller.signal, AbortSignal.timeout(20000)]),
            ...(fields ? form(fields) : {}),
          });
          if (res.status === 401) {
            if (alive) {
              lock();
              warn("");
            }
            throw Error("locked");
          }
          if (!res.ok) throw Error("offline");
          return res.json();
        };
        const {
          files,
          now,
          plans: windows = [],
        }: { plans?: WindowPlan[]; files: { id: string; version: string }[]; now: number } = await get();
        if (!alive) return;
        const ids = new Map(files.map((f) => [f.id, f.version]));
        for (const k of cache.current.keys()) if (!ids.has(k)) cache.current.delete(k);
        const delta = files.filter((f) => cache.current.get(f.id)?.version !== f.version);
        // Fetch at most two small batches in parallel on a cold dashboard.
        // Keep new rows out of view until this refresh is consistent.
        for (let i = 0; i < delta.length; i += 48) {
          const requests = [i, i + 24]
            .filter((j) => j < delta.length)
            .map((j) => get({ ids: delta.slice(j, j + 24).map((f) => f.id) }));
          const batches: { rows: RecordRow[] }[] = await Promise.all(requests);
          if (!alive) return;
          for (const item of delta.slice(i, i + 48)) cache.current.delete(item.id);
          for (const batch of batches)
            for (const row of batch.rows) cache.current.set(row.id, { version: ids.get(row.id)!, row });
        }
        if (!alive) return;
        time(now);
        storePlans(windows);
        setRows([...cache.current.values()].map((x) => x.row).sort((a, b) => b.updated.localeCompare(a.updated)));
        screen("ready");
        warn("");
      } catch (e) {
        if (alive && (e as Error).message !== "locked") {
          warn("Refresh failed. Check your connection. Retrying…");
          if (mode !== "ready") screen("unavailable");
        }
      } finally {
        active = false;
        if (alive) {
          busy(false);
          clearTimeout(timer);
          timer = setTimeout(update, 5000);
        }
      }
    }
    void update();
    document.addEventListener("visibilitychange", update);
    return () => {
      alive = false;
      clearTimeout(timer);
      controller.abort();
      document.removeEventListener("visibilitychange", update);
    };
  }, [mode, requested]);
  const visible = rows.filter((r) => Date.parse(r.start) > changed - age * 86400000);
  const kind = filter ?? visible[0]?.data.kind ?? "study";
  const plan = plans.find((p) => p.id === scope);
  const studyRows = (plan ? rows : visible).filter((r) => r.data.kind === "study");
  const group =
    kind === "study"
      ? studyRows.filter((r) => groupOf(r, plans) === scope)
      : visible.filter((r) => r.data.kind === kind);
  const src = kind === "study" && plan ? link.study + "?group=" + plan.id : link[kind];
  const showLink = kind !== "study" || scope === "open" || (!!plan && changed < plan.closes);
  const individual = group.find((r) => r.id === selected);
  const sample = individual ? [individual] : group;
  const pinned = kind === "study" && probe;
  const tally = score(sample, pinned);
  const active = visible.filter((r) => changed - Date.parse(r.updated) < 90000).length;
  const pick = (k: Kind, id = "") => {
    choose(k);
    select(id);
    ask(false);
    find("");
    testing(false);
  };
  const login = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = e.currentTarget;
    const key = String(new FormData(f).get("key")).trim();
    busy(true);
    warn("");
    try {
      const res = await fetch(api, form({ key }));
      f.reset();
      if (res.ok) screen("checking");
      else warn(res.status === 401 ? "Check the owner key." : "Sign-in unavailable. Try again shortly.");
    } catch {
      warn("Could not reach ECHO.");
    } finally {
      busy(false);
    }
  };
  async function action(remove?: string) {
    try {
      const r = await fetch(api, form(remove ? { remove } : { logout: true }));
      if (r.status === 401 || (!remove && r.ok)) {
        lock();
        warn("");
        return;
      }
      if (!r.ok) throw Error();
      select("");
      ask(false);
      refresh((n) => n + 1);
    } catch {
      warn("Action failed. Try again.");
    }
  }
  return (
    <main lang="en" className={s.root} data-dashboard={mode}>
      <div className={s.wrap}>
        <header>
          <strong>ECHO</strong>
          <span>Research</span>
          <div />
          {mode === "ready" && (
            <>
              <button disabled={loading} onClick={() => refresh((n) => n + 1)}>
                Refresh
              </button>
              <button data-owner-exit onClick={() => void action()}>
                Sign out
              </button>
            </>
          )}
        </header>
        {mode !== "ready" ? (
          <section className={s.auth}>
            <h1>{mode === "checking" ? "Opening…" : "Live results"}</h1>
            {mode === "private" ? (
              <form onSubmit={login}>
                <p>Private access for the study owner.</p>
                <label>
                  Owner key
                  <input name="key" type="password" autoComplete="current-password" required />
                </label>
                <button className={s.black} disabled={loading}>
                  Open dashboard →
                </button>
              </form>
            ) : null}
            {problem && <p role="alert">{problem}</p>}
          </section>
        ) : (
          <>
            <div className={s.head}>
              <h1>Live results</h1>
              <div>
                <strong data-refresh={problem ? "stale" : "ok"}>
                  {problem ? "Updates paused" : "Updated " + new Date(changed).toLocaleTimeString("en-GB")}
                </strong>
                <small>Every 5 seconds · {active} updated in the last 90 s</small>
              </div>
            </div>
            {problem && <p role="alert">{problem}</p>}
            <Funnel onLock={lock} />
            <Waitlist onLock={lock} />
            <nav className={s.nav}>
              {tracks.map((k) => (
                <button key={k} aria-pressed={k === kind} data-track={k} onClick={() => pick(k)}>
                  {names[k]} <b>{visible.filter((x) => x.data.kind === k).length}</b>
                </button>
              ))}
              <select
                aria-label="Started within"
                disabled={kind === "study" && !!plan}
                value={age}
                onChange={(e) => {
                  period(Number(e.target.value));
                  pick(kind);
                }}
              >
                <option value={30}>30 days</option>
                <option value={7}>7 days</option>
                <option value={1}>24 hours</option>
              </select>
            </nav>
            {kind === "study" && (
              <Cohorts
                rows={studyRows}
                now={changed}
                scope={scope}
                plans={plans}
                change={(v) => {
                  period(30);
                  pick("study");
                  chooseScope(v);
                }}
                created={(p) => {
                  storePlans((old) => [p, ...old.filter((v) => p.id !== v.id)]);
                  pick("study");
                  chooseScope(p.id);
                  period(30);
                  refresh((n) => n + 1);
                }}
              />
            )}
            <div className={s.grid}>
              <section className={s.focus} ref={main}>
                <div className={s.flex}>
                  <h2>{individual ? "Run " + idLabel(individual.id) : names[kind]}</h2>
                  {individual ? (
                    <button onClick={() => pick(kind)}>All runs</button>
                  ) : (
                    showLink && (
                      <div className={s.invite}>
                        <button
                          data-copy-test
                          onClick={async () => {
                            try {
                              await navigator.clipboard.writeText(new URL(src, location.origin).href);
                              copy(kind);
                              setTimeout(() => copy(""), 2400);
                            } catch {
                              copy("failed");
                            }
                          }}
                        >
                          {copied === kind ? "Copied" : copied === "failed" ? "Copy link manually" : "Copy link"}
                        </button>
                        <a href={src} target="_blank" rel="noreferrer">
                          Open ↗
                        </a>
                      </div>
                    )
                  )}
                </div>
                <div className={s.figures}>
                  {[
                    [individual ? "Decisions" : "Runs", individual ? countLabel(individual) : group.length],
                    [
                      individual ? "Elapsed" : "Finished",
                      individual
                        ? secs(individual.data.seconds)
                        : group.filter((r) => r.data.phase === "finished").length,
                    ],
                    [pinned ? "Brier loss" : "Mean log loss", number(tally.echo)],
                    [pinned ? "Frequency − Echo" : "Baseline − Echo", signed(tally.base - tally.echo)],
                  ].map(([name, value]) => (
                    <div key={name}>
                      <span>{name}</span>
                      <b>{value}</b>
                    </div>
                  ))}
                </div>
                {kind === "study" && !individual && group.length > 0 && !pinned && (scope === "open" || plan) && (
                  <button data-inspect-evidence onClick={() => testing(true)}>
                    Compare 6, 12 and 18 replies →
                  </button>
                )}
                {!group.length ? (
                  <div className={s.blank}>
                    <h3>No shared runs yet.</h3>
                    <p>
                      When someone agrees to share, their results appear here. Private play stays off this
                      dashboard.
                    </p>
                    {showLink && (
                      <a
                        style={{ overflowWrap: "anywhere", display: "block" }}
                        href={src}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {src}
                      </a>
                    )}
                  </div>
                ) : (
                  <>
                    {kind === "study" && (
                      <div className={s.probes}>
                        <button aria-pressed={!pinned} onClick={() => testing(false)}>
                          Learning · 1–18
                        </button>
                        <button aria-pressed={pinned} data-probes onClick={() => testing(true)}>
                          Unseen · 19–24
                        </button>
                      </div>
                    )}
                    {pinned && !individual && (scope === "open" || plan) && (
                      <Evidence rows={group} plan={plan} now={changed} />
                    )}
                    <Plot rows={sample} key={kind + selected + String(pinned)} probe={pinned} />
                    <Details rows={sample} kind={kind} probe={pinned} />
                    {individual && (
                      <div className={s.remove}>
                        <span>Started {when(individual.start)}</span>
                        {confirm ? (
                          <>
                            <button onClick={() => ask(false)}>Cancel</button>
                            <button data-confirm-remove onClick={() => void action(individual.id)}>
                              Permanently delete
                            </button>
                          </>
                        ) : (
                          <button onClick={() => ask(true)}>Delete run</button>
                        )}
                      </div>
                    )}
                  </>
                )}
              </section>
              <aside>
                <div className={s.flex}>
                  <h3>Sessions</h3>
                  <span>{group.length}</span>
                </div>
                <input
                  type="search"
                  placeholder="Find a run"
                  aria-label="Find a run"
                  value={search}
                  onChange={(e) => find(e.target.value)}
                />
                <div className={s.list}>
                  {group
                    .filter((row) => row.id.includes(search.trim().toLowerCase()))
                    .map((row) => (
                      <button
                        data-run={idLabel(row.id)}
                        key={row.id}
                        aria-pressed={row.id === selected}
                        onClick={() => {
                          select(row.id);
                          choose(kind);
                          ask(false);
                          if (innerWidth < 860) main.current?.scrollIntoView({ behavior: "instant" });
                        }}
                      >
                        <strong>{idLabel(row.id)}</strong>
                        <span>{countLabel(row)}</span>
                        <small>{when(row.updated)}</small>
                        <small>{stamp(row, changed)}</small>
                      </button>
                    ))}
                </div>
              </aside>
            </div>
            <footer>
              Only opted-in runs · 30-day retention · Local times <a href="/playtest/privacy">Sharing policy</a>{" "}
              <a href="/playtest/review">Review legacy files</a>
            </footer>
          </>
        )}
      </div>
    </main>
  );
}
