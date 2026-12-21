"use client";

/**
 * The host's page (DECISIONS C131): make a night and its twelve links (shown once), see who came and who is
 * inside, give a guest a new link, take one out, put the night off, go in as its host, and at the end the
 * night's numbers against the thresholds C131 set before any night. Nothing of who said what of whom.
 */
import { useCallback, useEffect, useState } from "react";

import { ensureIdentity, identityHeaders, peekUserId } from "@/lib/identity";
import { t, useLang, type Lang } from "@/lib/i18n";

import s from "../Night.module.css";

interface Numbers {
  invited: number;
  came: number;
  stayed: number;
  met: number;
  mutual: number;
  again: number;
  againNeeded: number;
  paidNeeded: number;
  counted: boolean;
  blocks: number;
}
interface NightItem {
  night: { id: string; code: string; start: number; end: number; reveal: number };
  phase: "before" | "door" | "on" | "over" | "shown";
  guests: { n: number; came: boolean; inside: boolean; removed: boolean }[];
  numbers: Numbers | null;
  told: { from: number; about: number; at: number }[];
}

const locale = (lang: Lang) => (lang === "tr" ? "tr-TR" : "en-GB");
const when = (lang: Lang, ms: number) => new Date(ms).toLocaleString(locale(lang), { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
/** Noon the day after `start`, on this computer's clock: when the answers are shown. */
const noonAfter = (start: number) => {
  const d = new Date(start);
  d.setDate(d.getDate() + 1);
  d.setHours(12, 0, 0, 0);
  return d.getTime();
};

async function ask(body: Record<string, unknown>): Promise<{ ok: boolean; status: number; data: any }> {
  await ensureIdentity();
  const r = await fetch("/api/night/host", { method: "POST", headers: identityHeaders({ "content-type": "application/json" }), body: JSON.stringify(body) });
  return { ok: r.ok, status: r.status, data: await r.json().catch(() => ({})) };
}

export default function NightHost() {
  const lang = useLang();
  const [nights, setNights] = useState<NightItem[] | null>(null);
  const [refused, setRefused] = useState(false);
  const [start, setStart] = useState("");
  const [links, setLinks] = useState<{ code: string; keys: { n: number; url: string }[] } | null>(null);
  const [fresh, setFresh] = useState<{ n: number; url: string } | null>(null);

  const load = useCallback(async () => {
    const r = await ask({ do: "list" });
    if (r.status === 403) return setRefused(true);
    if (r.ok) setNights(r.data.nights as NightItem[]);
  }, []);
  useEffect(() => {
    void load();
    const id = setInterval(() => void load(), 10_000);
    return () => clearInterval(id);
  }, [load]);

  if (refused)
    return (
      <main className={s.page} data-night-host="refused">
        <div className={s.inner}>
          <p className={s.when}>{t(lang, "night.host.only")}</p>
          <p className={`${s.small} ${s.key}`}>{peekUserId()}</p>
        </div>
      </main>
    );

  const make = async () => {
    const at = new Date(start).getTime();
    if (!Number.isFinite(at)) return;
    const r = await ask({ do: "make", start: at, reveal: noonAfter(at) });
    if (r.ok) setLinks({ code: r.data.night.code, keys: r.data.keys });
    await load();
  };
  const act = async (body: Record<string, unknown>) => {
    const r = await ask(body);
    if (body.do === "key" && r.ok) setFresh({ n: r.data.n, url: r.data.url });
    if (body.do === "enter" && r.ok && r.data.path) window.location.assign(r.data.path);
    await load();
  };

  return (
    <main className={s.page} data-night-host="on">
      <div className={s.wide}>
        <h1 className={s.title}>{t(lang, "night.host.title")}</h1>
        <div className={s.actions} style={{ marginTop: 0 }}>
          <label>
            <span className={s.sub}>{t(lang, "night.host.start")}</span>
            <br />
            <input type="datetime-local" className={s.field} data-night-host-start value={start} onChange={(e) => setStart(e.target.value)} />
          </label>
          <button type="button" className={s.button} data-night-host-make disabled={!start} onClick={() => void make()}>
            {t(lang, "night.host.make")}
          </button>
        </div>

        {links ? (
          <section className={s.night} data-night-host-links>
            <p className={s.text}>
              {t(lang, "night.host.room", { code: links.code })} · {t(lang, "night.host.once")}
            </p>
            <table className={s.table}>
              <tbody>
                {links.keys.map((k) => (
                  <tr key={k.n}>
                    <td>{k.n}</td>
                    <td className={s.key}>{k.url}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        ) : null}
        {fresh ? (
          <p className={`${s.small} ${s.key}`} data-night-host-fresh>
            {fresh.n} · {fresh.url}
          </p>
        ) : null}

        {(nights ?? []).map((item) => (
          <section key={item.night.id} className={s.night} data-night-host-night={item.night.code} data-night-host-phase={item.phase}>
            <p className={s.name}>{when(lang, item.night.start)}</p>
            <p className={s.sub}>
              {t(lang, "night.host.room", { code: item.night.code })}
            </p>
            <div className={s.actions} style={{ marginTop: 14 }}>
              {item.phase === "door" || item.phase === "on" ? (
                <button type="button" className={s.button} data-night-host-enter onClick={() => void act({ do: "enter", night: item.night.id })}>
                  {t(lang, "night.enter")}
                </button>
              ) : null}
              {item.phase === "before" || item.phase === "door" || item.phase === "on" ? (
                <button
                  type="button"
                  className={s.quiet}
                  data-night-host-postpone
                  disabled={!start}
                  onClick={() => {
                    const at = new Date(start).getTime();
                    if (Number.isFinite(at)) void act({ do: "postpone", night: item.night.id, start: at, reveal: noonAfter(at) });
                  }}
                >
                  {t(lang, "night.host.postpone")}
                </button>
              ) : null}
            </div>
            <table className={s.table}>
              <tbody>
                {item.guests.map((g) => (
                  <tr key={g.n} data-night-host-guest={g.n}>
                    <td>{g.n}</td>
                    <td>{g.removed ? t(lang, "night.host.removed") : g.inside ? t(lang, "night.host.inside") : g.came ? t(lang, "night.host.came") : ""}</td>
                    <td>
                      {item.phase === "over" || item.phase === "shown" ? null : (
                        <>
                          <button type="button" className={s.quiet} onClick={() => void act({ do: "key", night: item.night.id, n: g.n })}>
                            {t(lang, "night.host.newKey")}
                          </button>{" "}
                          {g.removed ? null : (
                            <button type="button" className={s.quiet} data-night-host-remove={g.n} onClick={() => void act({ do: "remove", night: item.night.id, n: g.n })}>
                              {t(lang, "night.host.remove")}
                            </button>
                          )}
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {item.told.length ? (
              <>
                <p className={s.question}>{t(lang, "night.host.told")}</p>
                <ul className={s.list}>
                  {item.told.map((m) => (
                    <li key={`${m.from}-${m.about}-${m.at}`} className={s.row}>
                      <span>{t(lang, "night.toldHost", { from: m.from, about: m.about })}</span>
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
            {item.numbers ? (
              <table className={s.table} data-night-host-numbers>
                <tbody>
                  <tr>
                    <th>{t(lang, "night.n.came")}</th>
                    <td>
                      {item.numbers.came} / {item.numbers.invited}
                    </td>
                  </tr>
                  <tr>
                    <th>{t(lang, "night.n.stayed")}</th>
                    <td>{item.numbers.stayed}</td>
                  </tr>
                  <tr>
                    <th>{t(lang, "night.n.met")}</th>
                    <td>{item.numbers.met}</td>
                  </tr>
                  <tr>
                    <th>{t(lang, "night.n.mutual")}</th>
                    <td>{item.numbers.mutual}</td>
                  </tr>
                  <tr>
                    <th>{t(lang, "night.n.again")}</th>
                    <td>{t(lang, "night.n.need", { n: item.numbers.again, need: item.numbers.againNeeded })}</td>
                  </tr>
                  <tr>
                    <th>{t(lang, "night.n.paid")}</th>
                    <td>{t(lang, "night.n.atLeast", { need: item.numbers.paidNeeded })}</td>
                  </tr>
                  <tr>
                    <th>{t(lang, "night.n.blocks")}</th>
                    <td>{item.numbers.blocks}</td>
                  </tr>
                  {item.numbers.counted ? null : (
                    <tr>
                      <td colSpan={2}>{t(lang, "night.n.notCounted")}</td>
                    </tr>
                  )}
                </tbody>
              </table>
            ) : null}
          </section>
        ))}
      </div>
    </main>
  );
}
