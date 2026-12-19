"use client";

import { useCallback, useRef, useState, useEffect } from "react";
import {
  blank,
  studyConsent,
  consentVersion,
  retention,
  type Reading,
  type Kind,
  names,
} from "@/lib/live/protocol";
import s from "./Sharing.module.css";

const prefix = "echo.research.delete.";
type Receipt = { key: string; kind: Kind; time: number; ticket?: string };
function receipts(): Receipt[] {
  try {
    const list: Receipt[] = [];
    for (const k of Object.keys(localStorage).filter((k) => k.startsWith(prefix))) {
      try {
        const r = JSON.parse(localStorage.getItem(k) ?? "");
        if (!r || r.time + retention < Date.now()) {
          localStorage.removeItem(k);
          continue;
        }
        if (/^[a-f0-9]{64}$/.test(r.key) && k === prefix + r.key && Object.hasOwn(names, r.kind)) list.push(r);
      } catch {}
    }
    return list.sort((a, b) => b.time - a.time);
  } catch {
    return [];
  }
}
async function send(msg: object) {
  const res = await fetch("/api/playtest/share", {
    method: "POST",
    credentials: "omit",
    cache: "no-store",
    referrerPolicy: "no-referrer",
    keepalive: true,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(msg),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok && res.status !== 410) throw Error("offline");
  return res.status;
}
function forget(key: string) {
  try {
    localStorage.removeItem(prefix + key);
  } catch {}
  window.dispatchEvent(new CustomEvent("echo:withdraw", { detail: key }));
}
export async function removeShare(key: string) {
  await send({ secret: key, remove: true });
  forget(key);
}

type Run = { key: string; current: Reading; revision: number; busy: boolean; erase: boolean; from: number };
export function useLive(kind: Kind) {
  const [status, set] = useState<"off" | "sending" | "synced" | "deleting" | "failed" | "removed" | "eraseFailed">(
    "off",
  );
  const [localKey, saved] = useState(true);
  const [opted, opt] = useState(false);
  const ref = useRef<Run | null>(null);
  const clear = useCallback((r: Run) => {
    if (r !== ref.current) return;
    ref.current = null;
    set("removed");
    opt(false);
  }, []);
  useEffect(() => {
    const elsewhere = (e: StorageEvent) => {
      const r = ref.current;
      if (r && e.key === prefix + r.key && e.newValue === null) clear(r);
    };
    const here = (e: Event) => {
      const r = ref.current;
      if (r && (e as CustomEvent).detail === r.key) clear(r);
    };
    window.addEventListener("storage", elsewhere);
    window.addEventListener("echo:withdraw", here);
    return () => {
      window.removeEventListener("storage", elsewhere);
      window.removeEventListener("echo:withdraw", here);
    };
  }, [clear]);
  const pump = useCallback(
    async (r: Run) => {
      if (r.busy || ref.current !== r) return;
      r.busy = true;
      while (ref.current === r) {
        const v = r.revision;
        const deleting = r.erase;
        set(deleting ? "deleting" : "sending");
        try {
          if (deleting) {
            await removeShare(r.key);
            clear(r);
            break;
          }
          const code = await send({
            secret: r.key,
            consent: r.current.study ? studyConsent : consentVersion,
            v,
            data: r.current,
          });
          if (code === 410) {
            forget(r.key);
            clear(r);
            break;
          }
          if (r.revision !== v || r.erase) continue;
          if (ref.current === r) set("synced");
        } catch {
          if (v !== r.revision || (!deleting && r.erase)) continue;
          if (ref.current === r) set(deleting ? "eraseFailed" : "failed");
        }
        break;
      }
      r.busy = false;
    },
    [clear],
  );
  const publish = useCallback(
    (data: Reading) => {
      const r = ref.current;
      if (!r || r.erase || data.kind !== kind) return;
      r.current = data;
      r.revision = Math.max(Date.now(), r.revision + 1);
      void pump(r);
    },
    [kind, pump],
  );
  const start = useCallback(
    (data: Reading = blank(kind), ticket?: string, resume = false) => {
      if (ref.current) return;
      const old = ticket ? receipts().find((r) => r.kind === "ticket" && r.ticket === ticket) : null;
      if (resume && !old) return;
      const time = old?.time ?? Date.now();
      const key =
        old?.key ??
        Array.from(crypto.getRandomValues(new Uint8Array(32)), (n) => n.toString(16).padStart(2, "0")).join("");
      try {
        localStorage.setItem(prefix + key, JSON.stringify({ key, kind, time, ticket }));
        saved(true);
      } catch {
        saved(false);
      }
      ref.current = { key, current: data, revision: 0, busy: false, erase: false, from: time };
      publish(data);
    },
    [publish, kind],
  );
  const drop = useCallback(() => {
    if (!ref.current) return;
    set("deleting");
    ref.current.erase = true;
    void pump(ref.current);
  }, [pump]);
  const retry = useCallback(() => {
    if (ref.current) void pump(ref.current);
  }, [pump]);
  useEffect(() => {
    if (status !== "failed" && status !== "eraseFailed") return;
    const timer = setTimeout(retry, 8000);
    window.addEventListener("online", retry);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("online", retry);
    };
  }, [status, retry]);
  const detach = useCallback(() => {
    ref.current = null;
    set("off");
    opt(false);
  }, []);
  return {
    status,
    detach,
    active: status !== "off" && status !== "removed",
    localKey,
    start,
    drop,
    publish,
    retry,
    opted,
    opt,
    latest: () => ref.current?.current,
    seconds: () =>
      Math.max(0, Math.min(604800, Math.round((Date.now() - (ref.current?.from ?? Date.now())) / 1000))),
  };
}
type Live = ReturnType<typeof useLive>;

export function OptIn({
  live,
  pair = false,
  tr = false,
  ticket = false,
  village = false,
}: {
  live: Live;
  pair?: boolean;
  tr?: boolean;
  ticket?: boolean;
  village?: boolean;
}) {
  const [other, allow] = useState(false);
  const [friend, vote] = useState(false);
  const label = tr
    ? "En az 18 yaşındayım. Sonuçlarımı canlı paylaşmak istiyorum."
    : village || ticket
      ? "I’m 18 or older. Share my results live."
      : pair
        ? "Player · I agree to live sharing."
        : "Share my results live with ECHO research.";
  return (
    <div className={s.opt}>
      <label>
        <input
          type="checkbox"
          data-live-consent
          checked={pair ? other : live.opted}
          onChange={(e) => {
            if (pair) {
              allow(e.target.checked);
              live.opt(e.target.checked && friend);
            } else live.opt(e.target.checked);
          }}
        />
        {label}
      </label>
      {pair && (
        <label>
          <input
            type="checkbox"
            data-live-friend
            checked={friend}
            onChange={(e) => {
              vote(e.target.checked);
              live.opt(other && e.target.checked);
            }}
          />
          Friend · I agree to live sharing too.
        </label>
      )}
      <p>
        {tr ? "İsteğe bağlı. " : "Optional. "}
        {pair ? "Both must agree. " : null}
        {tr
          ? ticket
            ? "Bu turun ve yarınki biletin süresi, puanları ve tahmin hataları"
            : "Bu ziyaretteki son 120 ölçümün ve oynarken oluşan yeni tahminlerin hata değerleri ve süre"
          : ticket
            ? "Timing, scores and loss curves for this round and your return ticket"
            : village
              ? "The latest 120 scored actions in this visit, including earlier history shown here, plus updates and timing"
              : "Progress, timing, scores, loss curves and any feedback you submit"}
        {tr
          ? " 30 gün boyunca ECHO araştırmacısına görünür. Hatalardan seçimlerin anlaşılabilir. Bu tarayıcıda bir silme anahtarı saklanır."
          : " go to ECHO’s private dashboard for 30 days. Scores can reveal choices. A deletion key stays in this browser."}{" "}
        <a href="/playtest/privacy" target="_blank" rel="noreferrer">
          {tr ? "Ayrıntılar" : "Details"}
        </a>
      </p>
    </div>
  );
}
export function Sync({ live, tr = false }: { live: Live; tr?: boolean }) {
  const { status } = live;
  if (status === "off") return null;
  const labels = {
    sending: ["Sharing…", "Gönderiliyor…"],
    synced: ["Shared with ECHO", "ECHO ile paylaşıldı"],
    failed: ["Update failed", "Güncelleme başarısız"],
    deleting: ["Deleting…", "Siliniyor…"],
    eraseFailed: ["Deletion failed", "Silinemedi"],
    removed: ["Sharing off · deleted", "Paylaşım kapalı · silindi"],
  };
  return (
    <div data-live-status={status} className={s.note}>
      <span role="status">{labels[status][tr ? 1 : 0]}</span>
      {(status === "failed" || status === "eraseFailed") && (
        <button type="button" onClick={live.retry} data-live-retry>
          {tr ? "Tekrar dene" : "Retry"}
        </button>
      )}
      {live.active && status !== "deleting" && status !== "eraseFailed" && (
        <button type="button" onClick={live.drop} data-live-erase>
          {tr ? "Paylaşımı sil" : "Delete shared run"}
        </button>
      )}
      {!live.localKey && live.active && (
        <small>
          {tr
            ? "Silme anahtarı saklanamadı. Silmek için bu sayfayı açık tut."
            : "Deletion key could not be saved. Delete here before leaving."}
        </small>
      )}
    </div>
  );
}
export function Receipts() {
  const [list, show] = useState<Receipt[]>([]);
  const [ready, loaded] = useState(false);
  const [message, say] = useState("");
  useEffect(() => {
    show(receipts());
    loaded(true);
  }, []);
  return (
    <section className={s.receipts}>
      <h2>Shared on this browser</h2>
      {ready && !list.length && <p>No saved deletion keys here.</p>}
      {list.map((r) => (
        <div key={r.key}>
          <span>
            {names[r.kind]} · {new Date(r.time).toLocaleString("en-GB")}
          </span>
          <button
            type="button"
            onClick={async () => {
              say("Deleting…");
              try {
                await removeShare(r.key);
                show(receipts());
                say("Deleted.");
              } catch {
                say("Could not delete. Please try again.");
              }
            }}
          >
            Delete shared run
          </button>
        </div>
      ))}
      <p role="status">{message}</p>
    </section>
  );
}
