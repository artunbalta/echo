"use client";

/**
 * The twin audit, as a tool (DECISIONS C90): three files for a panel that answered twice, one or more
 * for the twins, and the audit of them, drawn as `/bench` draws the research record's.
 *
 * NOTHING LEAVES THE PAGE, and that is a property of this file, not a promise beside it: it makes no
 * request. A file is read with `File.text()`, parsed and audited in this tab (`lib/knowable`), and the
 * reports are built here and handed to the browser as downloads. The plainest check is the one the
 * page invites: load it, go offline, run it.
 *
 * WHAT IS WRONG IS SAID WHERE IT IS. A file that cannot be read says its row, person and column under
 * its own drop zone. Files that can each be read but do not fit each other (no person in common, an
 * item with no column) say so under the panel, with the counts, before anything runs.
 *
 * THE DEMO IS SYNTHETIC AND SAYS SO: in the file names it fills in, over the result, and inside both
 * reports it can download. So does every template file, and a template dropped back in is still
 * known by its people's ids and labelled the same way.
 */
import { useMemo, useRef, useState, type DragEvent, type ReactNode } from "react";

import styles from "./Research.module.css";
import IdentityPanel from "@/components/bench/IdentityPanel";
import { identityShuffle, type IdentityCheck } from "@/lib/knowable/identityShuffle";
import { Leaderboard, type ReferenceRow } from "@/components/bench/Leaderboard";
import {
  AuditError,
  auditAsync,
  panelOf,
  type AuditProgress,
  type AuditResult,
  type Items,
  type Panel,
  type Table,
} from "@/lib/knowable/audit";
import { CsvError, itemsFromCsv, itemsToCsv, tableFromCsv, tableToCsv } from "@/lib/knowable/csv";
import { count, fixed } from "@/lib/knowable/format";
import { reportHtml } from "@/lib/knowable/report";
import { SYNTH_TWINS, isSynthetic, synthPanel, type SynthOptions } from "@/lib/knowable/synth";

type Slot<T> = { file: string; data: T } | { file: string; error: string } | null;
interface TwinSlot {
  key: number;
  file: string;
  name: string;
  table?: Table;
  error?: string;
}
interface Done {
  checks: Record<string, IdentityCheck>;
  result: AuditResult;
  synthetic: boolean;
  seconds: number;
  when: string;
}

const LARGE: SynthOptions = { people: 2000, items: 120, groups: 12 };
const said = <T,>(slot: Slot<T>): slot is { file: string; data: T } => slot !== null && "data" in slot;
const few = (names: string[]) =>
  names.length > 3 ? `${names.slice(0, 3).join(", ")} and ${names.length - 3} more` : names.join(", ");
const plural = (n: number, one: string, many = `${one}s`) => `${count(n)} ${n === 1 ? one : many}`;

/** What the three files make together: the panel, or why they do not make one, and what was left out. */
function fit(items: Items, earlier: Table, truth: Table): { panel?: Panel; error?: string; notes: string[] } {
  let panel: Panel;
  try {
    panel = panelOf(truth, earlier, items);
  } catch (err) {
    return { error: (err as Error).message, notes: [] };
  }
  const notes: string[] = [];
  const kept = new Set(panel.ids);
  const onlyTruth = truth.ids.filter((id) => !kept.has(id)).length;
  const onlyEarlier = earlier.ids.filter((id) => !kept.has(id)).length;
  if (onlyTruth)
    notes.push(
      `${plural(onlyTruth, "person", "people")} in the truth file ${onlyTruth === 1 ? "is" : "are"} not in the earlier file, and ${onlyTruth === 1 ? "is" : "are"} left out.`,
    );
  if (onlyEarlier)
    notes.push(
      `${plural(onlyEarlier, "person", "people")} in the earlier file ${onlyEarlier === 1 ? "is" : "are"} not in the truth file, and ${onlyEarlier === 1 ? "is" : "are"} left out.`,
    );
  const columns = new Set(panel.columns);
  const unlisted = items.filter((it) => !columns.has(it.item)).map((it) => it.item);
  if (unlisted.length)
    notes.push(`Listed in the items file but not a column of both waves, and left out: ${few(unlisted)}.`);
  const listed = new Set(items.map((it) => it.item));
  const extra = truth.columns.filter((c) => !listed.has(c));
  if (extra.length) notes.push(`In the truth file but not in the items file, and left out: ${few(extra)}.`);
  const off = outside(items, [truth, earlier]);
  if (off)
    notes.push(
      `An answer lies outside its item's scale: "${off.item}" runs from ${off.lo} to ${off.hi}, and holds ${off.value}. Check lo and hi in the items file.`,
    );
  return { panel, notes };
}

/** The first answer that lies outside its item's scale, if any: almost always a wrong lo or hi. */
function outside(items: Items, tables: Table[]): { item: string; lo: number; hi: number; value: number } | null {
  const scale = new Map(items.map((it) => [it.item, it]));
  for (const t of tables) {
    for (let j = 0; j < t.columns.length; j++) {
      const it = scale.get(t.columns[j]!);
      if (!it) continue;
      for (const row of t.values) {
        const v = row[j];
        if (typeof v === "number" && (v < it.lo || v > it.hi)) return { item: it.item, lo: it.lo, hi: it.hi, value: v };
      }
    }
  }
  return null;
}

function Drop({
  title,
  hint,
  multiple,
  state,
  onFiles,
  children,
}: {
  title: string;
  hint: string;
  multiple?: boolean;
  state: "empty" | "ok" | "bad";
  onFiles: (files: File[]) => void;
  children?: ReactNode;
}) {
  const [over, setOver] = useState(false);
  const drop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    const files = [...e.dataTransfer.files];
    if (files.length) onFiles(multiple ? files : files.slice(0, 1));
  };
  return (
    <label
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={drop}
      className={styles.drop}
      data-state={state}
      data-over={over}
    >
      <input
        type="file"
        aria-label={title}
        accept=".csv,.tsv,.txt,text/csv,text/plain"
        multiple={multiple}
        className="sr-only"
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          if (files.length) onFiles(files);
          e.target.value = "";
        }}
      />
      <span>{title}</span>
      <span>{hint}</span>
      {children ?? <span className={styles.choose}>{multiple ? "Choose files" : "Choose file"}</span>}
    </label>
  );
}

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const quiet = styles.link;
const primary = styles.button;

export default function AuditTool() {
  const [items, setItems] = useState<Slot<Items>>(null);
  const [earlier, setEarlier] = useState<Slot<Table>>(null);
  const [truth, setTruth] = useState<Slot<Table>>(null);
  const [twins, setTwins] = useState<TwinSlot[]>([]);
  const [synthetic, setSynthetic] = useState(false);
  const [progress, setProgress] = useState<AuditProgress | null>(null);
  const [running, setRunning] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [done, setDone] = useState<Done | null>(null);
  const nextKey = useRef(1);
  const stop = useRef<AbortController | null>(null);
  const results = useRef<HTMLDivElement>(null);

  const together = useMemo(
    () => (said(items) && said(earlier) && said(truth) ? fit(items.data, earlier.data, truth.data) : null),
    [items, earlier, truth],
  );
  const names = twins.map((t) => t.name.trim());
  const repeated = names.find((n, i) => n && names.indexOf(n) !== i);
  const readyTwins = twins.filter((t) => t.table);
  const blocked = !together?.panel
    ? "Add the three panel files."
    : !readyTwins.length
      ? "Add at least one twin's predictions."
      : twins.some((t) => t.error)
        ? "One of the twin files cannot be read."
        : names.some((n) => !n)
          ? "Give every twin a name."
          : repeated
            ? `Two twins are both named "${repeated}". Give each its own name.`
            : null;

  const invalidate = () => {
    stop.current?.abort();
    setDone(null);
  };
  const touched = () => {
    invalidate();
    setSynthetic(false);
    setFailure(null);
  };
  const readTable = async (file: File, set: (s: Slot<Table>) => void) => {
    touched();
    try {
      set({ file: file.name, data: tableFromCsv(await file.text(), file.name) });
    } catch (err) {
      set({ file: file.name, error: err instanceof CsvError ? err.message : `${file.name} could not be read.` });
    }
  };
  const readItems = async (file: File) => {
    touched();
    try {
      setItems({ file: file.name, data: itemsFromCsv(await file.text(), file.name) });
    } catch (err) {
      setItems({ file: file.name, error: err instanceof CsvError ? err.message : `${file.name} could not be read.` });
    }
  };
  const addTwins = async (files: File[]) => {
    touched();
    const read = await Promise.all(
      files.map(async (file): Promise<TwinSlot> => {
        const base = { key: nextKey.current++, file: file.name, name: file.name.replace(/\.(csv|tsv|txt)$/i, "") };
        try {
          return { ...base, table: tableFromCsv(await file.text(), file.name) };
        } catch (err) {
          return { ...base, error: err instanceof CsvError ? err.message : `${file.name} could not be read.` };
        }
      }),
    );
    setTwins((now) => [...now, ...read]);
  };

  async function run(panel: Panel, given: Record<string, Table>, isSynthetic: boolean) {
    stop.current?.abort();
    const mine = new AbortController();
    stop.current = mine;
    setRunning(true);
    setFailure(null);
    setDone(null);
    setProgress({ done: 0, total: 1, label: "the ceiling" });
    // one turn of the loop, so the bar is on screen before the first slice of work
    await new Promise((resolve) => setTimeout(resolve, 0));
    const began = performance.now();
    try {
      const result = await auditAsync(panel, given, { onProgress: setProgress, signal: mine.signal });
      const checks: [string, IdentityCheck][] = [];
      const names = Object.keys(given);
      const review = said(items) && said(earlier) && said(truth) && panel === together?.panel ? items.data : null;
      const badScale = review && said(earlier) && said(truth) && !!outside(review, [earlier.data, truth.data]);
      for (const name of names) {
        setProgress({ done: checks.length, total: names.length, label: "the identity shuffle" });
        const table = given[name]!;
        const warn = !!badScale || (!!review && !!outside(review, [table]));
        checks.push([name, await identityShuffle(panel, table, warn, mine.signal)]);
      }
      if (mine.signal.aborted) return;
      setDone({
        result,
        checks: Object.fromEntries(checks),
        synthetic: isSynthetic,
        seconds: (performance.now() - began) / 1000,
        when: new Date().toISOString().slice(0, 16).replace("T", " ") + " UTC",
      });
      requestAnimationFrame(() => {
        results.current?.focus({ preventScroll: true });
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        results.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
      });
    } catch (err) {
      if (mine.signal.aborted || (err as Error).name === "AbortError") return;
      setFailure(
        err instanceof AuditError
          ? err.message
          : "The audit stopped on something it did not expect in these files. Nothing was sent anywhere.",
      );
    } finally {
      if (stop.current === mine) {
        setRunning(false);
        setProgress(null);
      }
    }
  }

  const runMine = () => {
    if (blocked || !together?.panel) return;
    // a template file dropped back in is still the synthetic panel, whatever its twin is now called
    void run(
      together.panel,
      Object.fromEntries(readyTwins.map((t) => [t.name.trim(), t.table!])),
      synthetic || isSynthetic(together.panel.ids),
    );
  };
  const trySynthetic = (opts: SynthOptions, tag: string) => {
    const s = synthPanel(opts);
    const made = (name: string) => `synthetic-${name}.csv (made on this page${tag})`;
    setItems({ file: made("items"), data: s.items });
    setEarlier({ file: made("earlier"), data: s.earlier });
    setTruth({ file: made("truth"), data: s.truth });
    setTwins(
      Object.entries(s.twins).map(([name, table]) => ({ key: nextKey.current++, file: "made on this page", name, table })),
    );
    setSynthetic(true);
    void run(panelOf(s.truth, s.earlier, s.items), s.twins, true);
  };
  const clear = () => {
    stop.current?.abort();
    setItems(null);
    setEarlier(null);
    setTruth(null);
    setTwins([]);
    setSynthetic(false);
    setDone(null);
    setFailure(null);
    setRunning(false);
    setProgress(null);
  };
  const template = (which: "items" | "earlier" | "truth" | "twin") => {
    const s = synthPanel();
    const text =
      which === "items" ? itemsToCsv(s.items) : tableToCsv(which === "twin" ? s.twins[SYNTH_TWINS.persona]! : s[which]);
    download(`synthetic-${which}.csv`, text, "text/csv");
  };

  const status = <T,>(slot: Slot<T>, describe: (data: T) => string) =>
    slot === null ? undefined : "error" in slot ? (
      <span role="alert" className="block text-sm leading-snug font-semibold">
        {slot.error}
      </span>
    ) : (
      <span className="block text-sm leading-snug">
        <span className="break-all">{slot.file}</span>
        <br />
        {describe(slot.data)}
      </span>
    );
  const state = <T,>(slot: Slot<T>) => (slot === null ? "empty" : "error" in slot ? "bad" : "ok");
  const tableSays = (t: Table) => `${plural(t.ids.length, "person", "people")}, ${plural(t.columns.length, "column")}`;
  const percent = progress ? Math.round((100 * progress.done) / progress.total) : 0;

  return (
    <div data-audit-phase={running ? "running" : done ? "done" : "idle"}>
      <section className={styles.auditHead}>
        <h1>Audit your AI twin.</h1>
        <p className={styles.lead}>
          Does your model predict a person’s answers better than the crowd? Test it on two rounds of answers, shuffle the
          identities and download a one-page report.
        </p>
        <div className={styles.actions + " kn-noprint"}>
          <button type="button" data-audit-demo onClick={() => trySynthetic({}, "")} disabled={running} className={primary}>
            {running && synthetic ? (
              `Running · ${percent}%`
            ) : (
              <>
                Try a sample <span aria-hidden>→</span>
              </>
            )}
          </button>
          <a className={quiet} href="/bench">
            Read the research
          </a>
        </div>
        <p className={styles.caption + " mt-4"}>
          The sample uses synthetic data. Your files stay on your device. The audit works offline.
        </p>
      </section>

      <div className={styles.auditForm + " kn-noprint"} id="files">
        <div className="min-w-0 space-y-9">
          <div>
            <h2>Use your own data</h2>
            <p className={styles.prose}>
              Drop a CSV on each row or choose a file. Use the same IDs and questions across both rounds.{" "}
              <a href="#templates">Get templates</a>
            </p>
            <div className="mt-5">
              <Drop
                title="items.csv"
                hint="Each question, its group and its scale"
                state={state(items)}
                onFiles={(f) => void readItems(f[0]!)}
              >
                {status(
                  items,
                  (d) => `${plural(d.length, "item")} in ${plural(new Set(d.map((it) => it.group)).size, "group")}`,
                )}
              </Drop>
              <Drop
                title="earlier.csv"
                hint="First round of answers"
                state={state(earlier)}
                onFiles={(f) => void readTable(f[0]!, setEarlier)}
              >
                {status(earlier, tableSays)}
              </Drop>
              <Drop
                title="truth.csv"
                hint="Second round of answers"
                state={state(truth)}
                onFiles={(f) => void readTable(f[0]!, setTruth)}
              >
                {status(truth, tableSays)}
              </Drop>
            </div>
            {together?.error ? (
              <p role="alert" className="mt-3 text-[13.5px] leading-snug font-semibold">
                {together.error}
              </p>
            ) : together?.panel ? (
              <div className="mt-3 text-[13.5px] leading-snug">
                <p>
                  Matched {plural(together.panel.ids.length, "person", "people")} across both rounds,{" "}
                  {plural(together.panel.columns.length, "item")} in {plural(together.panel.groups.length, "group")}.
                </p>
                {together.notes.map((note) => (
                  <p key={note} className="mt-1 font-semibold">
                    {note}
                  </p>
                ))}
              </div>
            ) : null}
          </div>

          <div>
            <h3>Model predictions</h3>
            <div className="mt-4">
              <Drop
                title="twin.csv"
                hint="Predictions for round two. Use the truth.csv layout, one file per twin."
                multiple
                state="empty"
                onFiles={(f) => void addTwins(f)}
              />
            </div>
            {twins.length ? (
              <ul className="mt-3 space-y-2">
                {twins.map((t) => {
                  const covers = t.table && together?.panel ? cover(together.panel, t.table) : null;
                  return (
                    <li key={t.key} className="border-b border-black/20 py-3">
                      <div className="flex items-center gap-3">
                        <label className="min-w-0 flex-1">
                          <span className="sr-only">Name of the twin from {t.file}</span>
                          <input
                            value={t.name}
                            onChange={(e) => {
                              invalidate();
                              const name = e.target.value;
                              setTwins((now) => now.map((x) => (x.key === t.key ? { ...x, name } : x)));
                            }}
                            className="w-full"
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            invalidate();
                            setTwins((now) => now.filter((x) => x.key !== t.key));
                          }}
                          className="shrink-0 text-[14px]"
                          aria-label={`Remove ${t.name}`}
                        >
                          Remove
                        </button>
                      </div>
                      {t.error ? (
                        <p role="alert" className="mt-2 text-[14px] leading-snug font-semibold">
                          {t.error}
                        </p>
                      ) : (
                        <p className="mt-2 text-[14px] leading-snug">
                          <span className="break-all">{t.file}</span>: {tableSays(t.table!)}
                          {covers ? (
                            <span className={covers.people && covers.items ? "" : "font-semibold"}>. {covers.says}</span>
                          ) : null}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </div>

          <div>
            <div className={styles.actions}>
              <button type="button" data-audit-run onClick={runMine} disabled={!!blocked || running} className={primary}>
                Run the audit
              </button>

              {items || earlier || truth || twins.length ? (
                <button type="button" onClick={clear} className={quiet}>
                  Clear
                </button>
              ) : null}
            </div>
            <p className="mt-1 text-sm">
              {blocked && (items || earlier || truth || twins.length) ? `${blocked} ` : ""}

              <button
                type="button"
                data-audit-demo-large
                onClick={() => trySynthetic(LARGE, `, ${count(LARGE.people!)} people`)}
                disabled={running}
                className="underline disabled:opacity-40"
              >
                Try a larger synthetic sample ({count(LARGE.people!)} people, {count(LARGE.items!)} items)
              </button>
            </p>
            {running && progress ? (
              <div className="mt-5" role="status" aria-live="polite">
                <div className="h-1.5 overflow-hidden bg-black/10">
                  <div className="h-full bg-black transition-[width] duration-150" style={{ width: `${percent}%` }} />
                </div>
                <p className="mt-2 text-[13px]">
                  Working on {progress.label} · {percent}%
                </p>
              </div>
            ) : null}
            {failure ? (
              <p role="alert" data-audit-failure className="mt-4 text-[13.5px] leading-snug font-semibold">
                {failure}
              </p>
            ) : null}
          </div>
        </div>

        <section id="templates" className={styles.template}>
          <h3>CSV templates</h3>
          <p className="mt-3">
            Download these four synthetic files to see the required format. You can run them here as a test.
          </p>
          <div className="mt-2 flex flex-wrap">
            {(["items", "earlier", "truth", "twin"] as const).map((which) => (
              <button
                key={which}
                type="button"
                data-audit-template={which}
                onClick={() => template(which)}
                className={quiet}
              >
                synthetic-{which}.csv
              </button>
            ))}
          </div>
          <details className="mt-5">
            <summary>File layout and missing answers</summary>
            <p className={styles.prose}>
              In the answer and prediction files, put the person’s ID first and each question in a separate column. Leave
              missing answers blank.
            </p>
            <pre>
              <code>
                {
                  "items.csv\nitem,group,lo,hi\nq1,risk,1,5\nq2,risk,1,5\nq3,trust,1,7\n\nearlier.csv, truth.csv and each twin\nid,q1,q2,q3\np001,4,2,6\np002,,5,3"
                }
              </code>
            </pre>
            <ul className={styles.notes}>
              <li>
                <b>group</b> names the task or scale for each question. We average scores within each group first so longer
                tasks count once.
              </li>
              <li>
                <b>lo</b> and <b>hi</b> set the range for each question. Accuracy equals 1 − |guess − answer| / (hi − lo).
              </li>
              <li>We score a twin only where it gave an answer. We count and exclude anyone missing from either round.</li>
            </ul>
          </details>
        </section>
      </div>

      {done ? <Results done={done} anchor={results} /> : null}
    </div>
  );
}

/** How much of the panel a twin's file speaks to. */
function cover(panel: Panel, table: Table): { people: number; items: number; says: string } {
  const ids = new Set(table.ids);
  const columns = new Set(table.columns);
  const people = panel.ids.filter((id) => ids.has(id)).length;
  const items = panel.columns.filter((c) => columns.has(c)).length;
  const says = !people
    ? "None of its ids is a person of the panel"
    : !items
      ? "None of its columns is an item of the panel"
      : `Covers ${count(people)} of ${plural(panel.ids.length, "person", "people")} and ${count(items)} of ${plural(panel.columns.length, "item")}`;
  return { people, items, says };
}

/** The finding in a sentence, said as a person would say it for one twin, none, some or all. */
function verdict(below: number, total: number): string {
  if (total === 1)
    return below
      ? "This twin is reliably less accurate than the crowd."
      : "This twin is not reliably less accurate than the crowd.";
  if (!below) return `None of the ${total} twins is reliably less accurate than the crowd.`;
  if (below === total) return `All ${total} twins are reliably less accurate than the crowd.`;
  return `${below} of ${total} twins ${below === 1 ? "is" : "are"} reliably less accurate than the crowd.`;
}

function Results({ done, anchor }: { done: Done; anchor: React.RefObject<HTMLDivElement | null> }) {
  const { result, synthetic, seconds, when } = done;
  const twins = Object.entries(result.twins);
  const below = twins.filter(([, v]) => v.vs_crowd_ci95[1] < 0).length;
  const lifted = twins.filter(([, v]) => v.one_look_gain_ci95[0] > 0).length;
  // the retest's place, from the twin that speaks for the most people
  const widest = twins.reduce((a, b) => (b[1].people > a[1].people ? b : a))[1];
  const references: ReferenceRow[] = [
    {
      label: "The person's own retest",
      note: "their earlier answer as the guess",
      share: widest.knows_retest,
      accuracy: widest.retest,
      r: widest.r_retest,
    },
    { label: "The crowd", note: "everyone else's median answer", share: 0, accuracy: widest.crowd, r: widest.r_crowd },
  ];
  const title = synthetic ? "Twin audit: a synthetic panel" : "Twin audit";
  const stamp = when.slice(0, 10);
  return (
    <div
      ref={anchor}
      tabIndex={-1}
      data-audit-results
      data-audit-seconds={seconds.toFixed(2)}
      className="mt-14 scroll-mt-6 border-t border-black pt-10"
    >
      <h2 className="text-[1.7rem] leading-tight sm:text-[2.1rem]">{verdict(below, twins.length)}</h2>
      {synthetic ? (
        <p data-audit-synthetic className="mt-5 max-w-3xl">
          <b>Synthetic sample.</b> These simulated people and twins illustrate how the audit works. They provide no evidence
          about a real product.
        </p>
      ) : null}
      <p className={styles.prose + " mt-5"}>
        {count(result.people)} people answered {count(result.items)} questions in {count(result.groups)} groups. Adding one
        earlier answer improved {lifted} of {twins.length} twins with a 95% interval above zero. The estimated ceiling is{" "}
        {fixed(result.ceiling.overall.ceiling)}. The crowd’s best single answer scores {fixed(result.ceiling.overall.base)}.
      </p>
      <p className="mt-2 text-[13px]">
        Audited in {seconds < 10 ? seconds.toFixed(1) : Math.round(seconds)} s, in this browser. {when}.
      </p>

      <IdentityPanel checks={done.checks} result={result} synthetic={synthetic} when={when} download={download} />

      <div className="mt-14">
        <h3 className="mb-5">Compare predictions</h3>
        <Leaderboard result={result} references={references} />
      </div>
      <p className="mt-4 max-w-3xl text-[13px] leading-relaxed">
        A bar to the left of zero means the crowd scored higher. The dot shows the same twin with one earlier answer from
        that person. The modelled ceiling is 100%. Read how we calculated these scores on{" "}
        <a href="/bench#method">the results page</a>.
      </p>

      <h3 className="mt-10 text-[1.3rem]">The ceiling, by group</h3>
      <p className="mt-2 max-w-3xl text-[13.5px] leading-relaxed">
        The reliability estimate ρ measures how much of the variation in answers stays consistent over time. A low value
        leaves little room to improve on one answer for everyone.
      </p>
      <div className="mt-4 max-w-3xl overflow-x-auto">
        <table className="w-full border-collapse text-left text-[13.5px] tabular-nums">
          <thead>
            <tr className="border-b border-black/20 text-[12px]">
              <th className="py-1.5 pr-3 font-medium">Group</th>
              <th className="py-1.5 pr-3 text-right font-medium">ρ</th>
              <th className="py-1.5 pr-3 text-right font-medium">Crowd&rsquo;s best</th>
              <th className="py-1.5 text-right font-medium">Ceiling</th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(result.ceiling.by_group).map(([g, c]) => (
              <tr key={g} className="border-b border-black/20">
                <td className="py-1.5 pr-3">{g}</td>
                <td className="py-1.5 pr-3 text-right">{fixed(c.rho, 2)}</td>
                <td className="py-1.5 pr-3 text-right">{fixed(c.base)}</td>
                <td className="py-1.5 text-right">{fixed(c.ceiling)}</td>
              </tr>
            ))}
            <tr className="font-medium">
              <td className="py-1.5 pr-3">All groups</td>
              <td className="py-1.5 pr-3 text-right">{fixed(result.ceiling.overall.rho, 2)}</td>
              <td className="py-1.5 pr-3 text-right">{fixed(result.ceiling.overall.base)}</td>
              <td className="py-1.5 text-right">{fixed(result.ceiling.overall.ceiling)}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="kn-noprint mt-10 flex flex-wrap gap-x-7 gap-y-2">
        <button
          type="button"
          data-audit-json
          onClick={() =>
            download(
              `twin-audit-${stamp}.json`,
              JSON.stringify(
                synthetic ? { synthetic: true, note: "Synthetic demo panel. Nobody's data.", ...result } : result,
                null,
                1,
              ),
              "application/json",
            )
          }
          className={quiet}
        >
          Download report (JSON)
        </button>
        <button
          type="button"
          data-audit-html
          onClick={() => download(`twin-audit-${stamp}.html`, reportHtml(result, { title, synthetic, when }), "text/html")}
          className={quiet}
        >
          Download report (HTML)
        </button>
        <button type="button" onClick={() => window.print()} className={quiet}>
          Print
        </button>
      </div>
    </div>
  );
}
