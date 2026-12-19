"use client";

import { useState, useEffect, useRef } from "react";
import { useLang, t, type Key } from "@/lib/i18n";
import { openPanel } from "@/lib/panels";
import { progress, readiness, scopes, type Evidence, type Scope } from "@/lib/knowable/readiness";
import { familyOf, known } from "@/lib/knowable/calls";
import type { Standing } from "@/lib/knowable/standing";
import type { Visit } from "@/lib/knowable/visit";
import type { useVisitEcho } from "./VisitEcho";
import css from "./Readiness.module.css";

type Session = ReturnType<typeof useVisitEcho>;
function Track({ stats, title }: { stats: Evidence; title: string }) {
  const { score, required, ready } = progress(stats);
  const tr = useLang() === "tr";
  const target = tr ? "eşik" : "target";
  return (
    <div
      className={css.track}
      data-earned={ready}
      role="meter"
      aria-label={title}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={score}
      aria-valuetext={score + "% · " + target + " " + required + "%"}
    >
      <i style={{ width: score + "%" }} />
      <b style={{ left: required + "%" }} />
    </div>
  );
}
function Summary({ stats, title, children }: { stats: Evidence; title: string; children?: React.ReactNode }) {
  const tr = useLang() === "tr";
  const { score, required, ready } = progress(stats);
  return (
    <>
      <span className={css.line}>
        <span className={css.name}>{title}</span>
        <span className={css.numbers}>
          <strong>{score}%</strong>
          <span>{ready ? (tr ? "Hazır" : "Ready") : (tr ? "Eşik " : "Target ") + required + "%"}</span>
        </span>
      </span>
      <Track stats={stats} title={title} />
      {children}
    </>
  );
}

export function EchoBar({ session, talking = false }: { session: Session; talking?: boolean }) {
  const tr = useLang() === "tr";
  const focus = talking ? "conversation" : session.focus;
  const r = readiness(session.state, focus);
  const label = scopes[r.scope][tr ? 1 : 0];
  const off = !session.enabled && !session.state.log.length;
  const title = off ? (tr ? "Yankını eğit" : "Teach your Echo") : "Echo · " + label;
  return (
    <button
      type="button"
      data-readiness={r.scope}
      data-readiness-score={r.score}
      data-target={r.required}
      className={css.hud}
      onMouseDown={(e) => e.preventDefault()}
      onClick={() => {
        session.openSkills.current = true;
        openPanel("visit");
      }}
    >
      <Summary stats={r} title={title}>
        <span className={css.hint}>
          {off
            ? tr
              ? "Eylemlerden öğrenmek için hafızayı aç"
              : "Turn on memory to learn from actions"
            : !r.looks
              ? tr
                ? r.seen + " seçim · İlk tahmin bekleniyor"
                : r.seen + (r.seen === 1 ? " choice" : " choices") + " · Waiting for a prediction"
              : (tr ? r.right + "/" + r.looks + " doğru" : r.right + "/" + r.looks + " right") +
                " · " +
                (r.ready
                  ? tr
                    ? "Eşik " + r.required + "%"
                    : "Target " + r.required + "%"
                  : r.looks < r.needs.looks
                    ? tr
                      ? r.needs.looks + " tahmin gerekli"
                      : "Minimum " + r.needs.looks + " predictions"
                    : r.overconfident
                      ? tr
                        ? "Fazla emin"
                        : "Overconfident"
                      : r.recent < r.needs.sure - 0.1
                        ? tr
                          ? "Sonuçlar değişti"
                          : "Recent misses"
                        : tr
                          ? "Öğreniyor"
                          : "Learning")}
        </span>
      </Summary>
    </button>
  );
}

export function RoomReadiness({
  records,
  talking,
  words,
  moment,
}: {
  records: Standing[];
  talking: boolean;
  words: boolean;
  moment?: string;
}) {
  const lang = useLang();
  const family = moment && known(moment) ? familyOf(moment) : null;
  const stats = talking
    ? words
      ? records.find((s) => s.bucket === "talk")
      : undefined
    : family
      ? records.find((s) => s.bucket === family)
      : records.filter((s) => s.bucket !== "talk").sort((a, b) => b.looks - a.looks)[0];
  return stats ? <RoomBar stats={stats} label={t(lang, `bucket.${stats.bucket}` as Key)} /> : null;
}

function RoomBar({ stats, label }: { stats: Standing; label: string }) {
  return (
    <div className={css.hud} data-room-readiness={stats.bucket}>
      <Summary title={"Echo · " + label} stats={stats} />
    </div>
  );
}

export function NoteBar({ state, scope }: { state: Visit; scope: Scope }) {
  const tr = useLang() === "tr";
  const r = readiness(state, scope);
  return (
    <div className={css.note} data-note-readiness={scope}>
      <Summary title={"Echo · " + scopes[scope][tr ? 1 : 0]} stats={r} />
    </div>
  );
}

export function Skills({ session }: { session: Session }) {
  const tr = useLang() === "tr";
  const [open, toggle] = useState(session.openSkills.current);
  const container = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!session.openSkills.current) return;
    session.openSkills.current = false;
    const node = session.enabled ? container.current : container.current?.previousElementSibling;
    requestAnimationFrame(() => node?.scrollIntoView({ block: "start" }));
  }, []);
  const state = session.state;
  const current = readiness(state, session.focus);
  const list = (Object.keys(scopes) as Scope[])
    .map((k) => readiness(state, k))
    .sort((a, b) => Number(b.scope === current.scope) - Number(a.scope === current.scope) || b.seen - a.seen);
  return (
    <div ref={container} className={css.skills}>
      <button type="button" data-open-skills aria-expanded={open} onClick={() => toggle(!open)}>
        <span>{tr ? "Yankım ne zaman devralabilir?" : "When can Echo step in?"}</span>
        <span>{open ? "−" : "+"}</span>
      </button>
      {open && (
        <>
          <p>
            {tr
              ? "Çizgi bu işin eşiği. Yüzde, doğru tahmin sayısı ve son sonuçlarla sınırlanan bir hazırlık puanı. Bir kişilik ölçüsü değil. Hatalar puanı düşürebilir."
              : "The mark shows the threshold for this task. Readiness depends on how many predictions Echo made, how often it was right and its recent mistakes. It can fall."}
          </p>
          <p>
            {tr
              ? "Eşit tahminler, tek seçenekler ve Yankının yaptıkları puan kazandırmaz. Önemli kararlarda eşik yükselir. Bir görevi devretmek için yine de senin onayın gerekir."
              : "Ties, forced actions and Echo’s own choices earn no credit. Bigger decisions require more evidence. You still choose when to hand over an eligible action."}
          </p>
          {list.map((r) => (
            <div key={r.scope} className={css.note} data-skill={r.scope}>
              <Summary title={scopes[r.scope][tr ? 1 : 0]} stats={r} />
              <span className={css.hint}>
                {r.right}/{r.looks} {tr ? "doğru" : "right"} · {tr ? "En az " : "Minimum "}
                {r.needs.looks} {tr ? "tahmin" : "calls"} · {tr ? "Eşik" : "Target"} {r.required}%
              </span>
            </div>
          ))}
          <p>
            {tr
              ? "Konuşma puanı köydeki konu seçeneklerini ölçer. Serbest metinle konuşma ve odalarda senin yerine geçme izinleri ayrıdır."
              : "Conversation measures topic choices. Speaking in a room uses separate permission and separate evidence. Valuables always stay under your control."}
          </p>
        </>
      )}
    </div>
  );
}
