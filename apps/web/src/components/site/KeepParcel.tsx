"use client";

/**
 * The parcel held for this person, and the email that keeps it (DECISIONS C115). One piece, shown wherever
 * somebody might leave an email: under the result, under the letters, when a look at the village ends, and
 * when the village will not open.
 *
 * The email box is there from the first frame and never waits for the parcel. If none could be held the
 * box says what it always said, and no parcel is mentioned.
 */
import { useEffect, useRef, useState } from "react";

import Join from "@/app/(village)/_landing/Join";
import { hoursLeft, heldParcel, holdParcel, HOLD_HOURS, markKept, shortId, type HeldParcel } from "@/lib/heldParcel";
import { tagged } from "@/lib/ref";
import s from "./KeepParcel.module.css";

type Props = {
  tr: boolean;
  /** The parcel they are standing on, if it could be theirs. */
  here?: string;
  /** Off where the page already leads to the village itself. */
  walk?: boolean;
  /** Where it has been said already: nothing at all once the parcel is kept. */
  once?: boolean;
  className?: string;
};

export default function KeepParcel({ tr, here, walk = true, once = false, className = "" }: Props) {
  /** Undefined while asking. */
  const [parcel, setParcel] = useState<HeldParcel | null | undefined>(undefined);
  const [listed, setListed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [said] = useState(() => once && !!heldParcel()?.kept);
  const link = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let on = true;
    setParcel(heldParcel() ?? undefined);
    void holdParcel(here).then((p) => {
      if (on) setParcel(p);
    });
    return () => {
      on = false;
    };
  }, [here]);

  const id = parcel ? shortId(parcel.cell) : "";
  const hours = parcel ? hoursLeft(parcel.until, Date.now()) : HOLD_HOURS;
  const address = parcel ? tagged(`${location.origin}/parcel/${parcel.cell}`, "parcel") : "";

  async function copy() {
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
    } catch {
      // Some app browsers refuse the clipboard: the address is put up to be copied by hand.
      setCopied(false);
      const el = link.current;
      if (!el) return;
      el.hidden = false;
      el.focus();
      el.select();
    }
  }

  if (said) return null;
  return (
    <div className={`${s.keep} ${className}`} data-keep-parcel={parcel ? parcel.cell : parcel === null ? "none" : "asking"}>
      <div className={s.place}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {parcel ? <img src={`/parcel/${parcel.cell}/globe.png`} width={88} height={88} alt="" /> : parcel === undefined ? <i aria-hidden="true" /> : null}
        <p aria-live="polite">
          {parcel?.kept ? (
            <b>{tr ? `${id} numaralı parsel artık senin için ayrıldı.` : `Parcel ${id} is kept for you.`}</b>
          ) : parcel ? (
            <>
              <b>
                {tr
                  ? hours === HOLD_HOURS
                    ? `${id} numaralı parsel 48 saat boyunca senin için ayrıldı.`
                    : `${id} numaralı parsel ${hours} saat daha senin için ayrılmış durumda.`
                  : hours === HOLD_HOURS
                    ? `Parcel ${id} is held for you for 48 hours.`
                    : `Parcel ${id} is held for you for ${hours} more ${hours === 1 ? "hour" : "hours"}.`}
              </b>{" "}
              {tr ? "Sende kalması için e-postanı bırak." : "Leave your email to keep it."}
            </>
          ) : parcel === null ? (
            <b>{tr ? "Köyde yer açıldığında sana e-posta göndereceğiz." : "We’ll email you when a place opens in the village."}</b>
          ) : null}
        </p>
      </div>
      {parcel?.kept ? (
        <>
          <p className={s.after}>{tr ? "Köyde yer açıldığında sana e-posta göndereceğiz." : "We’ll email you when a place opens in the village."}</p>
          <div className={s.links}>
            {walk && <a href={`/parcel/${parcel.cell}`}>{tr ? "Parselinde yürü" : "Walk on your parcel"}</a>}
            <button type="button" data-copy-parcel onClick={() => void copy()}>
              {copied ? (tr ? "Kopyalandı" : "Copied") : tr ? "Bağlantıyı kopyala" : "Copy its link"}
            </button>
          </div>
          <input ref={link} hidden readOnly value={address} aria-label={tr ? "Parselin bağlantısı" : "Your parcel’s link"} />
        </>
      ) : (
        <>
          <Join
            tr={tr}
            parcel={parcel}
            onJoined={(kept) => {
              setListed(true);
              // Not kept: somebody else has it by now, or this address keeps three already. They are on
              // the list all the same, and no parcel is spoken of.
              if (!kept || !parcel) return setParcel(null);
              markKept(parcel.cell);
              setParcel({ ...parcel, kept: true });
            }}
          />
          {parcel && !listed && (
            <p className={s.why}>
              {tr
                ? "İlk parseller en büyükleri. Gezegen doldukça kalanlar yediye bölünür."
                : "The first parcels are the largest. As the planet fills, the rest are cut into seven."}
            </p>
          )}
        </>
      )}
    </div>
  );
}
