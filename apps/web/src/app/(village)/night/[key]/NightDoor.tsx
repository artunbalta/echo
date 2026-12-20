"use client";

/**
 * What a guest's page shows (DECISIONS C131): the door, the questions after, or the yeses that were mutual.
 * The least that works; the door's, the consent's and the result's sentences are the plan's, word for word.
 */
import { useEffect, useState } from "react";

import { identityToken } from "@/lib/identity";
import { t, useLang, type Lang } from "@/lib/i18n";

import s from "../Night.module.css";

interface Met {
  n: number;
  name: string;
  age: number;
  trade: string;
  first: number | null;
  yes: boolean | null;
}

export type DoorView =
  | { kind: "not_found" | "unavailable" | "removed" }
  | { kind: "door"; key: string; start: number; end: number; reveal: number; phase: "before" | "door" | "on" | "over" | "shown" }
  | { kind: "exit"; key: string; start: number; end: number; reveal: number; on: boolean; track: boolean; met: Met[]; again: boolean | null; contact: string; pay: string | null }
  | { kind: "shown"; shown: { n: number; name: string; age: number; trade: string; contact: string | null }[] };

const locale = (lang: Lang) => (lang === "tr" ? "tr-TR" : "en-GB");
const hour = (lang: Lang, ms: number) => new Date(ms).toLocaleTimeString(locale(lang), { hour: "2-digit", minute: "2-digit" });
const day = (lang: Lang, ms: number) => new Date(ms).toLocaleDateString(locale(lang), { weekday: "long", day: "numeric", month: "long" });

/** Times are the reader's own clock's: drawn once the page is in their browser. */
function useMounted(): boolean {
  const [m, setM] = useState(false);
  useEffect(() => setM(true), []);
  return m;
}

function Door({ view, lang }: { view: Extract<DoorView, { kind: "door" }>; lang: Lang }) {
  const mounted = useMounted();
  const [adult, setAdult] = useState(false);
  const [track, setTrack] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(id);
  }, []);
  const open = now >= view.start - 10 * 60_000 && now < view.end;
  const enter = async () => {
    setBusy(true);
    setError(null);
    try {
      const token = identityToken();
      const r = await fetch("/api/night/enter", {
        method: "POST",
        headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ key: view.key, adult, track }),
      });
      const d = (await r.json().catch(() => ({}))) as { path?: string; error?: string };
      if (r.ok && d.path) {
        window.location.assign(d.path);
        return;
      }
      if (d.error === "over" || d.error === "removed") window.location.reload();
      setError(t(lang, "night.unavailable"));
    } catch {
      setError(t(lang, "night.unavailable"));
    }
    setBusy(false);
  };
  return (
    <>
      <h1 className={s.title}>{t(lang, "night.title")}</h1>
      <p className={s.when} data-night-when>
        {mounted ? `${day(lang, view.start)}, ${hour(lang, view.start)}` : "\u00a0"}
      </p>
      <p className={s.text}>{t(lang, "night.what")}</p>
      <p className={s.door} data-night-door-sentence>
        {t(lang, "night.door")}
      </p>
      {open ? (
        <>
          <label className={s.check}>
            <input type="checkbox" data-night-adult checked={adult} onChange={(e) => setAdult(e.target.checked)} />
            <span>{t(lang, "night.adult")}</span>
          </label>
          <label className={s.check}>
            <input type="checkbox" data-night-track checked={track} onChange={(e) => setTrack(e.target.checked)} />
            <span>{t(lang, "night.consent")}</span>
          </label>
          <div className={s.actions}>
            <button type="button" data-night-enter className={s.button} disabled={!adult || busy} onClick={() => void enter()}>
              {t(lang, "night.enter")}
            </button>
          </div>
          <p className={s.small}>{t(lang, "night.computer")}</p>
          {error ? <p className={s.small}>{error}</p> : null}
        </>
      ) : (
        <p className={s.small} data-night-opens>
          {mounted ? t(lang, "night.opens", { time: hour(lang, view.start - 10 * 60_000) }) : "\u00a0"}
        </p>
      )}
    </>
  );
}

function Exit({ view, lang }: { view: Extract<DoorView, { kind: "exit" }>; lang: Lang }) {
  const mounted = useMounted();
  const [votes, setVotes] = useState<Record<number, boolean | null>>(() => Object.fromEntries(view.met.map((m) => [m.n, m.yes])));
  const [again, setAgain] = useState<boolean | null>(view.again);
  const [contact, setContact] = useState(view.contact);
  const [saved, setSaved] = useState<boolean | null>(null);
  const [savedAgain, setSavedAgain] = useState<boolean | null>(view.again);
  const [erasing, setErasing] = useState(false);
  const [erased, setErased] = useState(false);
  const anyYes = Object.values(votes).some((v) => v === true);
  const back = async () => {
    try {
      const token = identityToken();
      const r = await fetch("/api/night/enter", {
        method: "POST",
        headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ key: view.key, adult: true, track: view.track }),
      });
      const d = (await r.json().catch(() => ({}))) as { path?: string };
      window.location.assign(r.ok && d.path ? d.path : `/night/${view.key}`);
    } catch {
      window.location.reload();
    }
  };
  const save = async () => {
    setSaved(null);
    try {
      const r = await fetch("/api/night/answers", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ key: view.key, votes, again, contact }) });
      setSaved(r.ok);
      if (r.ok) setSavedAgain(again);
    } catch {
      setSaved(false);
    }
  };
  const erase = async () => {
    if (!erasing) return setErasing(true);
    try {
      const r = await fetch("/api/night/erase", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ key: view.key }) });
      if (r.ok) setErased(true);
    } catch {
      // Pressed again, it is asked again.
    }
  };
  if (erased) return <p className={s.when} data-night-erased>{t(lang, "night.erased")}</p>;
  const pick = (n: number, yes: boolean) => setVotes((v) => ({ ...v, [n]: v[n] === yes ? null : yes }));
  return (
    <>
      {/* Left before the end: back in while the night is on; the same questions are here meanwhile. */}
      {view.on ? (
        <div className={s.actions} style={{ marginTop: 0, marginBottom: 40 }}>
          <button type="button" data-night-enter className={s.button} onClick={() => void back()}>
            {t(lang, "night.enter")}
          </button>
        </div>
      ) : (
        <h1 className={s.title}>{t(lang, "night.over")}</h1>
      )}
      {view.met.length ? (
        <ul className={s.list} data-night-met={view.met.length}>
          {view.met.map((m) => (
            <li key={m.n} className={s.row} data-night-person={m.n}>
              <div>
                <p className={s.name}>{m.name}</p>
                <p className={s.sub}>
                  {m.age} · {m.trade}
                  {mounted && m.first ? ` · ${t(lang, "night.metAt", { time: hour(lang, m.first) })}` : ""}
                </p>
              </div>
              <div className={s.pair}>
                <button type="button" className={s.choice} aria-pressed={votes[m.n] === true} data-night-yes={m.n} onClick={() => pick(m.n, true)}>
                  {t(lang, "night.yes")}
                </button>
                <button type="button" className={s.choice} aria-pressed={votes[m.n] === false} data-night-no={m.n} onClick={() => pick(m.n, false)}>
                  {t(lang, "night.no")}
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className={s.text} data-night-met={0}>
          {t(lang, "night.noneMet")}
        </p>
      )}
      <h2 className={s.question}>{t(lang, "night.again")}</h2>
      <div className={s.pair}>
        <button type="button" className={s.choice} aria-pressed={again === true} data-night-again="yes" onClick={() => setAgain(again === true ? null : true)}>
          {t(lang, "night.againYes")}
        </button>
        <button type="button" className={s.choice} aria-pressed={again === false} data-night-again="no" onClick={() => setAgain(again === false ? null : false)}>
          {t(lang, "night.againNo")}
        </button>
      </div>
      {anyYes ? (
        <>
          <h2 className={s.question}>{t(lang, "night.contactQ")}</h2>
          <input className={s.field} data-night-contact value={contact} maxLength={120} placeholder={t(lang, "night.contactHint")} onChange={(e) => setContact(e.target.value)} />
        </>
      ) : null}
      <div className={s.actions}>
        <button type="button" className={s.button} data-night-save onClick={() => void save()}>
          {t(lang, "night.save")}
        </button>
        {saved === true ? <span data-night-saved>{t(lang, "night.saved")}</span> : saved === false ? <span>{t(lang, "night.unavailable")}</span> : null}
        {view.pay && savedAgain === true ? (
          <a className={s.quiet} data-night-pay href={view.pay} target="_blank" rel="noopener noreferrer">
            {t(lang, "night.pay")}
          </a>
        ) : null}
      </div>
      <p className={s.small}>{t(lang, "night.until")}</p>
      <div className={s.actions}>
        <button type="button" className={s.quiet} data-night-erase onClick={() => void erase()}>
          {t(lang, erasing ? "night.eraseSure" : "night.erase")}
        </button>
      </div>
    </>
  );
}

function Shown({ view, lang }: { view: Extract<DoorView, { kind: "shown" }>; lang: Lang }) {
  return (
    <>
      <h1 className={s.title}>{t(lang, "night.title")}</h1>
      {view.shown.length ? (
        <ul className={s.list} data-night-shown={view.shown.length}>
          {view.shown.map((p) => (
            <li key={p.n} className={s.row}>
              <div>
                <p className={s.name}>{p.name}</p>
                <p className={s.sub}>
                  {p.age} · {p.trade}
                </p>
              </div>
              <p className={p.contact ? s.text : s.sub}>{p.contact ?? t(lang, "night.noContact")}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className={s.when} data-night-shown={0}>
          {t(lang, "night.shownNone")}
        </p>
      )}
      <p className={s.small}>{t(lang, "night.shownNote")}</p>
    </>
  );
}

export default function NightDoor({ view }: { view: DoorView }) {
  const lang = useLang();
  return (
    <main className={s.page} data-night-page={view.kind}>
      <div className={s.inner}>
        {view.kind === "door" ? (
          <Door view={view} lang={lang} />
        ) : view.kind === "exit" ? (
          <Exit view={view} lang={lang} />
        ) : view.kind === "shown" ? (
          <Shown view={view} lang={lang} />
        ) : (
          <p className={s.when}>{t(lang, view.kind === "removed" ? "night.removed" : view.kind === "unavailable" ? "night.unavailable" : "night.notFound")}</p>
        )}
      </div>
    </main>
  );
}
