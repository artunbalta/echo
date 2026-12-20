"use client";
import Link from "next/link";
import { opensAt, appointment, ticketTime, returnStory, recalled } from "@/lib/first/return";
import type { Voyage } from "@/lib/first/voyage";
import type { Lang } from "@/lib/first/story";
import { step } from "@/lib/steps";
import { OPEN_VILLAGE_PATH } from "@/lib/openVillage";
import { OptIn, Sync, type useLive } from "@/components/live/Sharing";
import { ferryReading } from "@/lib/live/readings";
import FerryInk from "./FerryInk";
import { Mark } from "./Objects";
import s from "./First.module.css";
import t from "./Return.module.css";

export function Slip({
  v,
  lang,
  saved,
  ready,
  open,
}: {
  v: Voyage;
  lang: Lang;
  saved: boolean;
  ready: boolean;
  open?: () => void;
}) {
  const tr = lang === "tr";
  const content = (
    <>
      <div>
        <small>{tr ? "Son Vapur · II" : "The Last Ferry · II"}</small>
        <strong>
          {v.revisit !== undefined
            ? tr
              ? "Sabah seferi"
              : "The morning after"
            : ready
              ? tr
                ? "Biletini aç"
                : "Open your ticket"
              : saved
                ? tr
                  ? "Dönüş bileti"
                  : "The return ticket"
                : tr
                  ? "Yarın için bir bilet"
                  : "A ticket for tomorrow"}
        </strong>
        <small>
          {saved
            ? ready
              ? v.revisit === undefined
                ? tr
                  ? "Yeni kararın hazır"
                  : "One decision waiting"
                : tr
                  ? "Seferi hatırla"
                  : "Revisit this crossing"
              : ticketTime(v, lang)
            : tr
              ? "Yağmurdaki yolcuyla yeniden karşılaşacaksın."
              : "You’ll meet the passenger from the rain again."}
        </small>
      </div>
      <aside aria-hidden>
        <b />
        <code>{v.tomorrow!.hash.slice(0, 8)}</code>
      </aside>
    </>
  );
  return open ? (
    <button type="button" className={t.slip} data-return onClick={open}>
      {content}
    </button>
  ) : (
    <div className={t.slip}>{content}</div>
  );
}

export default function ReturnTicket({
  v,
  lang,
  ready,
  update,
  live,
  close,
  enter,
}: {
  v: Voyage;
  lang: Lang;
  ready: boolean;
  update: (next: Voyage) => void;
  live: ReturnType<typeof useLive>;
  close: () => void;
  enter: () => void;
}) {
  const tr = lang === "tr",
    f = v.tomorrow!;
  const options = tr ? ["Biletimi veririm", "Vapura binerim"] : ["Give up my ticket", "Board the ferry"];
  const done = v.revisit !== undefined;
  const cal = appointment(v, tr);
  const result = f.call === v.revisit;
  const pct = (f.p / 100).toLocaleString(tr ? "tr-TR" : "en-GB", { maximumFractionDigits: 2 });
  return (
    <div data-ticket={done ? "answered" : ready ? "ready" : "waiting"}>
      <div className={t.art}>
        <FerryInk scene={v.choices[2] === 0 ? 2 : 4} />
      </div>
      <div className={s.time}>
        {tr ? "Sabah seferi" : "Morning crossing"} <Mark name="lock" />
        <code>{f.hash.slice(0, 8)}</code>
      </div>
      <h1>
        {!ready
          ? tr
            ? "Yarın görüşürüz."
            : "See you tomorrow."
          : !done
            ? tr
              ? "Son bilet sende."
              : "You have the last ticket."
            : result
              ? tr
                ? "Bu kez bildim."
                : "I called it."
              : tr
                ? "Beni şaşırttın."
                : "You surprised me."}
      </h1>
      <p className={t.memory}>{recalled(v, tr)}</p>
      {!ready ? (
        <>
          <p className={t.body}>
            {tr
              ? "Sabah seferinde tekrar karşılaşacaksınız. Ne yapacağını şimdiden tahmin ettim."
              : "Tomorrow you’ll meet again at the morning ferry. I’ve already sealed my guess."}
          </p>
          <Slip v={v} lang={lang} ready={false} saved />
          <p className={t.hint}>
            {tr
              ? "Yukarıdaki saatte aynı cihaz ve tarayıcıyla dön. Kayıt ilk oyundan yedi gün sonra silinir."
              : "Reopen this page at the time above in the same browser on this device. Your save lasts seven days from the start."}
          </p>
          <div className={t.links}>
            {cal && (
              <a
                data-reminder
                download="echo-return.ics"
                href={"data:text/calendar;charset=utf-8," + encodeURIComponent(cal)}
              >
                {tr ? "Takvime ekle" : "Add to calendar"}
              </a>
            )}
            <button onClick={close}>{tr ? "Kapat" : "Close"}</button>
          </div>
        </>
      ) : !done ? (
        <>
          <p className={t.body}>
            {tr
              ? "Yolcu koşarak iskeleye geliyor. Görevli kapıyı kapatmak üzere. Bir sonraki vapur iki saat sonra."
              : "The passenger runs down the pier. The conductor reaches for the gate. The next boat leaves in two hours."}
          </p>
          <div className={s.choices}>
            {([0, 1] as const).map((p) => (
              <button
                type="button"
                key={p}
                data-ticket-pick={p}
                onClick={() => {
                  if (Date.now() < opensAt(v)) return;
                  const next = { ...v, revisit: p };
                  update(next);
                  if (live.active) live.publish(ferryReading(next, "ticket", live.seconds()));
                  step("ferry_returned");
                }}
              >
                {options[p]} <Mark />
              </button>
            ))}
          </div>
        </>
      ) : (
        <>
          <p className={t.body}>{returnStory(v, tr)}</p>
          <div className={t.pair}>
            <div>
              Echo<strong>{options[f.call]}</strong>
            </div>
            <div>
              {tr ? "Sen" : "You"}
              <strong>{options[v.revisit!]}</strong>
            </div>
          </div>
          <p className={t.hint}>
            {tr
              ? "Dünkü dört kararından sonra biletini verme olasılığını %" + pct + " olarak tahmin etmiştim."
              : "After your first four choices, I gave you a " + pct + "% chance of giving up your ticket."}
          </p>
          <div className={t.links}>
            <button onClick={close}>{tr ? "Dünkü kararlar" : "Yesterday’s choices"}</button>
            <Link href={OPEN_VILLAGE_PATH} prefetch={false} onClick={enter}>
              {tr ? "Köye gir" : "Enter the village"} →
            </Link>
          </div>
        </>
      )}
      {!live.active && v.model === 2 && (
        <details>
          <summary className={t.entry} style={{ cursor: "pointer" }}>
            {tr ? "Araştırmaya katıl" : "Share with ECHO research"}
          </summary>
          <OptIn live={live} tr={tr} ticket />
          <button
            className={s.primary}
            disabled={!live.opted}
            data-share-ticket
            onClick={() => live.start(ferryReading(v, "ticket", 0), v.id)}
          >
            {tr ? "Paylaş" : "Share results"}
          </button>
        </details>
      )}
      <Sync live={live} tr={tr} />
    </div>
  );
}
