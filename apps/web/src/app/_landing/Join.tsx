"use client";

import { useRef, useState, type FormEvent } from "react";
import s from "./Landing.module.css";

export default function Join({ tr }: { tr: boolean }) {
  const lock = useRef(false);
  const [state, setState] = useState<"idle" | "busy" | "joined" | "full" | "limit" | "invalid" | "offline">(
    "idle",
  );
  const busy = state === "busy";
  const message = {
    idle: "",
    busy: "",
    joined: "",
    full: tr ? "Liste doldu." : "The waitlist is full.",
    limit: tr ? "Lütfen daha sonra tekrar dene." : "Too many attempts. Please try again later.",
    invalid: tr ? "E-posta adresini kontrol et." : "Check the email address.",
    offline: tr ? "Kaydedemedik. Lütfen tekrar dene." : "Couldn’t save your email. Please try again.",
  }[state];
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (lock.current) return;
    lock.current = true;
    const data = new FormData(e.currentTarget);
    setState("busy");
    try {
      const res = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entry: "landing",
          lang: tr ? "tr" : "en",
          email: data.get("email"),
          website: data.get("website"),
        }),
        signal: AbortSignal.timeout(20000),
      });
      if (res.ok && (await res.json()).ok === true) setState("joined");
      else
        setState(
          res.status === 400
            ? "invalid"
            : res.status === 409
              ? "full"
              : res.status === 429
                ? "limit"
                : "offline",
        );
    } catch {
      setState("offline");
    } finally {
      lock.current = false;
    }
  }
  return (
    <div className={s.join}>
      {state === "joined" ? (
        <p role="status">
          {tr
            ? "Listedeysin. Davetini e-postayla göndereceğiz."
            : "You’re on the list. Watch your inbox for an invite."}
        </p>
      ) : (
        <form aria-label={tr ? "Bekleme listesi" : "Waitlist"} onSubmit={submit} aria-busy={busy}>
          <input type="text" hidden aria-hidden="true" tabIndex={-1} name="website" autoComplete="off" />
          <input
            name="email"
            aria-label={tr ? "E-posta adresi" : "Email address"}
            placeholder={tr ? "E-posta adresin" : "Your email"}
            type="email"
            autoComplete="email"
            autoCapitalize="none"
            maxLength={254}
            required
            readOnly={busy}
            onChange={() => {
              if (message) setState("idle");
            }}
          />
          <button type="submit" disabled={busy}>
            {busy ? (tr ? "Ekleniyor…" : "Joining…") : tr ? "Listeye katıl" : "Join the waitlist"}
          </button>
        </form>
      )}
      {message && <p role="alert">{message}</p>}
    </div>
  );
}
