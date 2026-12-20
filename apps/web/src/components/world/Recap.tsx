"use client";

/**
 * The short story of what your echo did in a room while you were away (DECISIONS C119): where it went, whom it was with, what it did,
 * and what it left alone because it may not do it. Shown on coming back, and at the door for the last time it kept your place.
 *
 * "NOT ME" IS BESIDE EVERY LINE, and one press goes wherever it can. Where the line is of a moment or a line said for you, the echo has
 * to show more before it does such a thing again (C105, `/api/echo/veto`, as before). And the point that is learned of you moves away
 * from what was chosen, in this browser (`brain.notMe`), from the very moment it was chosen at. When neither can be done, because
 * nothing is learned on this page now, it says so.
 *
 * NEVER A SCORE. It says what happened. How often the echo is right is not a question for somebody reading what it did with them.
 *
 * WHOEVER IT WAS WITH has the name they go by here, and nothing says whether that was a person, a villager or an echo (C107).
 */
import { useState } from "react";
import type { AwayEntry, Recap, RecapLine } from "@echo/shared";
import { thingName, verbOf, type ThingKind } from "@echo/planet";

import { thing } from "@/components/live/things";
import { brain } from "@/lib/brain/client";
import { familyOf, known } from "@/lib/knowable/calls";
import { momentWords, outcomeWords } from "@/lib/knowable/say";
import { t, verbLabel, type Key, type Lang } from "@/lib/i18n";

import { AwayList, isTalk, shown, vetoKey } from "./AwayList";

export interface Away {
  since: number;
  until: number;
  log: AwayEntry[];
  recap?: Recap;
}

const capital = (s: string, lang: Lang) => s.charAt(0).toLocaleUpperCase(lang === "tr" ? "tr-TR" : "en-US") + s.slice(1);
/** A thing as a heading: "The well", "Kuyu". */
function named(lang: Lang, id: string): string {
  if (lang === "tr") return capital(thing(id, lang), lang);
  const name = thingName(id as ThingKind);
  return capital(name.startsWith("your ") ? name : t(lang, "recap.the", { thing: name }), lang);
}
const lasting = (lang: Lang, s: number) => (s < 60 ? t(lang, "recap.s", { n: s }) : t(lang, "recap.min", { n: Math.round(s / 60) }));
const far = (lang: Lang, m: number) => (m < 1000 ? `${m} m` : `${(m / 1000).toLocaleString(lang === "tr" ? "tr-TR" : "en", { maximumFractionDigits: 1 })} km`);

/** One line in words: what it is about, and what of it. */
export function recapWords(lang: Lang, l: RecapLine): { head: string; more: string } {
  const s = l.s ? lasting(lang, l.s) : "";
  if (l.what === "went") return { head: named(lang, l.thing ?? ""), more: s };
  if (l.what === "with") return { head: l.who ?? "", more: [l.spoke ? t(lang, l.spoke === "both" ? "recap.both" : "recap.them") : "", s ? t(lang, "recap.near", { s }) : ""].filter(Boolean).join(" · ") };
  if (l.e && isTalk(l.e)) return { head: t(lang, "standin.away.talk"), more: `“${l.e.said}”` };
  if (l.e && known(l.e.kind)) {
    const what = outcomeWords(lang, l.e.kind, l.e.call);
    return { head: momentWords(lang, l.e.kind, null).name, more: l.what === "did" ? what : t(lang, "recap.would", { what }) };
  }
  // an act of its own: at somebody, or at a thing
  const verb = l.act ? verbOf((l.thing ?? "villager") as ThingKind, l.act) : null, what = verb ? verbLabel(lang, verb.label) : (l.act ?? "");
  return { head: l.who ?? named(lang, l.thing ?? ""), more: l.what === "did" ? [what, s].filter(Boolean).join(" · ") : t(lang, "recap.would", { what }) };
}

/** Whether "not me" of this line raises what the echo has to show: a moment in a family, or a line said for them. */
const raises = (l: RecapLine): boolean => !!l.e && (isTalk(l.e) || (known(l.e.kind) && !!familyOf(l.e.kind)));
const key = (l: RecapLine): string => `${l.what}|${l.at}|${l.thing ?? ""}|${l.who ?? ""}|${l.act ?? ""}`;

/** "Not me" of one line, said to both: whether either heard it. */
export async function notMe(l: RecapLine, veto: (e: AwayEntry) => Promise<boolean>, point: Pick<typeof brain, "notMe"> = brain): Promise<boolean> {
  const heard = await Promise.all([raises(l) ? veto(l.e!) : false, l.m && l.chose ? point.notMe(l.m, l.chose) : false]);
  return heard.includes(true);
}

// A line said no to is not asked about again on this page, whichever card shows it.
const told = new Map<string, "noted" | "unheard">();

const PARTS: readonly { what: RecapLine["what"]; title: Key }[] = [
  { what: "went", title: "recap.went" },
  { what: "with", title: "recap.with" },
  { what: "did", title: "recap.did" },
  { what: "left", title: "recap.left" },
];

export default function RecapCard({ lang, away, recap, title, vetoed, onVeto, onOk }: { lang: Lang; away: Away; recap: Recap; title: string; vetoed: ReadonlySet<string>; onVeto: (e: AwayEntry) => Promise<boolean>; onOk?: () => void }) {
  const [, again] = useState(0);
  const say = async (l: RecapLine) => {
    told.set(key(l), (await notMe(l, onVeto)) ? "noted" : "unheard");
    again((n) => n + 1);
  };
  const met = away.log.filter(shown), minutes = Math.max(1, Math.round((away.until - away.since) / 60000));
  return (
    <div className="mt-4 border border-parchment/20 p-4" data-standin-away={met.length} data-recap={recap.lines.length}>
      <p className="font-serif text-[18px] leading-tight">{title}</p>
      <p className="mt-1 text-[13px] text-parchment/75">{t(lang, "recap.kept", { m: minutes, d: far(lang, recap.metres) })}</p>
      {recap.lines.length ? <p className="mt-1 text-[12px] text-parchment/55">{t(lang, "recap.help")}</p> : <p className="mt-2 text-[12px] text-parchment/55">{t(lang, "standin.away.none")}</p>}
      {PARTS.map(({ what, title: head }) => {
        const lines = recap.lines.filter((l) => l.what === what);
        return lines.length ? (
          <section key={what} className="mt-4" data-recap-part={what}>
            <h3 className="text-[12px] text-parchment/55">{t(lang, head)}</h3>
            <ul className="mt-1 border-t border-parchment/15">
              {lines.map((l) => {
                const w = recapWords(lang, l), said = l.e && vetoed.has(vetoKey(l.e)) ? "noted" : told.get(key(l));
                return (
                  <li key={key(l)} data-recap-line={what} className="flex items-baseline justify-between gap-4 border-b border-parchment/15 py-2 text-[13px] leading-snug">
                    <span className="min-w-0">
                      <span className="text-parchment">{w.head}</span>
                      {w.more ? <span className="text-parchment/60"> · {w.more}</span> : null}
                      {said === "unheard" ? (
                        <span data-recap-unheard className="mt-0.5 block text-[11px] text-parchment/55">
                          {t(lang, "recap.unheard")}
                        </span>
                      ) : null}
                    </span>
                    {said === "noted" ? (
                      <span data-veto-said className="shrink-0 text-[12px] text-parchment/50">
                        {t(lang, "veto.said")}
                      </span>
                    ) : (
                      <button type="button" data-not-me onClick={() => void say(l)} className="shrink-0 text-[12px] text-parchment/75 underline decoration-parchment/35 underline-offset-2 hover:text-parchment">
                        {t(lang, "veto.notMe")}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null;
      })}
      {met.length ? (
        <details className="mt-4 text-[12px] text-parchment/60">
          <summary className="cursor-pointer">{t(lang, "recap.every")}</summary>
          <AwayList lang={lang} entries={met} vetoed={vetoed} onVeto={(e) => void onVeto(e)} max={60} />
        </details>
      ) : null}
      {onOk ? (
        <button type="button" data-standin-away-ok onClick={onOk} className="btn btn-sm btn-primary mt-4">
          {t(lang, "standin.away.ok")}
        </button>
      ) : null}
    </div>
  );
}
