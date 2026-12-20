"use client";

/**
 * Everything the live network can show of itself, on one page: the network at this instant, what it had thought and
 * what then happened, the loss, the moments it holds, and who it beats at what. Numbers here are the worker's own
 * (`LiveReport`); the words are `reading.ts`'s. Questions are never added up (8.2).
 */
import { ASKED, type LiveReport } from "@echo/brain";
import type { ReactNode } from "react";

import type { Cast } from "@/lib/brain/cast";
import type { Networks } from "@/lib/brain/store";
import { sayIn, type Lang } from "@/lib/say";
import Brain from "./Brain";
import Held from "./Held";
import Loss, { clock } from "./Loss";
import { askedWords, read, say, type Said } from "./reading";
import Rose from "./Rose";
import Shadow from "./Shadow";
import s from "./live.module.css";

const num = (v: number, lang: Lang, d = 2) => (Number.isFinite(v) ? v.toLocaleString(lang === "tr" ? "tr-TR" : "en", { minimumFractionDigits: d, maximumFractionDigits: d }) : "–");

export default function LivePanel({ report: r, cast = null, networks: n = null, lang, dark = false, said, children }: { report: LiveReport | null; /** The shadow of the point, where there is one to draw. */ cast?: Cast | null; /** What became here of a new shared network, when there has been one. */ networks?: Networks | null; lang: Lang; dark?: boolean; /** Said in place of the report, when it is not learning now (`sayIdle`). */ said?: Said; /** The buttons, which belong to whoever shows this. */ children?: ReactNode }) {
  const t = sayIn(lang), words: Said = said ?? say(read(r), lang);
  if (!r || !r.ticks)
    return (
      <div className={s.live} data-dark={dark || undefined}>
        <div className={s.panel}>
          <h2>{words.long}</h2>
          {words.more && <p className={s.quiet}>{words.more}</p>}
          {children && <div className={s.foot}>{children}</div>}
        </div>
      </div>
    );
  const from = r.net.from.replace(/\.$/, "");
  return (
    <div className={s.live} data-dark={dark || undefined}>
      <div className={s.panel} data-live-panel>
        <h2>{words.long}</h2>
        {words.more && <p className={s.quiet}>{words.more}</p>}
        <div className={s.machine}>
          <div>
            <h3>{t("The shared network, this instant", "Ortak ağ, şu an")}</h3>
            <Brain picture={r.picture} lang={lang} dark={dark} />
          </div>
          <div className={s.side}>
            <div>
              <h3>{t("Your point", "Senin noktan")}</h3>
              <Held like={r.now.like} dark={dark} label={t(`${r.moments} moment${r.moments === 1 ? "" : "s"}, the fuller the more like now.`, `${r.moments} an; doluysa şu ana daha çok benziyor.`)} />
              <p className={s.small}>
                {t(
                  `${r.moments} moment${r.moments === 1 ? "" : "s"}${r.ways >= 1 ? `, evidence in about ${Math.round(r.ways)} directions` : ""}. Full ones are like now.`,
                  `${r.moments} an${r.ways >= 1 ? `, yaklaşık ${Math.round(r.ways)} yönde kanıt` : ""}. Dolu olanlar şu ana benziyor.`,
                )}
              </p>
            </div>
            <div>
              <h3>{t("A second ago", "Bir saniye önce")}</h3>
              <div className={s.now}>
                <Rose due={r.due} size={92} label={t("Where it thought you would be, and where you were.", "Nerede olacağını sandığı ve nerede olduğun.")} />
                <p className={s.small}>{t("Full: where it thought you would go. Broken: where anybody would. Ring: where you went.", "Dolu: gideceğini sandığı yer. Kesikli: herhangi birinin gideceği yer. Halka: gittiğin yer.")}</p>
              </div>
            </div>
          </div>
        </div>
        <div className={s.two}>
          <div>
            <h3>{t("Loss, live", "Loss, canlı")}</h3>
            <Loss curve={r.curve} lang={lang} />
          </div>
          <div>
            <h3>{t("Against whom", "Kime karşı")}</h3>
            <div className={s.scroll}>
              <table className={s.table}>
                <thead>
                  <tr>
                    <th scope="col">{t("Surprise, in bits", "Şaşkınlık, bit")}</th>
                    <th scope="col">{t("your point", "senin noktan")}</th>
                    <th scope="col">{t("people in general", "genel olarak insanlar")}</th>
                    <th scope="col">{t("a copycat", "kopyacı")}</th>
                    <th scope="col">{t("another's point", "başkasının noktası")}</th>
                  </tr>
                </thead>
                <tbody>
                  {ASKED.map((q) => {
                    const a = r.asked[q], o = a.overAll, no = !a.all.n, alone = a.all.other === a.all.general;
                    return (
                      <tr key={q} data-none={no || undefined}>
                        <th scope="row">{askedWords(q, lang)}</th>
                        <td><b>{no ? "–" : num(a.all.me, lang)}</b></td>
                        <td data-won={(o && o.general > 0) || undefined}>{no ? "–" : num(a.all.general, lang)}</td>
                        <td data-won={(o && q !== "people" && o.copy > 0) || undefined}>{no || q === "people" ? "–" : num(a.all.copy, lang)}</td>
                        <td data-won={(o && !alone && o.other > 0) || undefined}>{no || alone ? "–" : num(a.all.other, lang)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className={s.small} style={{ marginTop: 8 }}>{t("Lower is better. ✓ means your point beats them there by more than luck.", "Düşük iyidir. ✓, noktanın orada onları şanstan fazla farkla geçtiği demek.")}</p>
          </div>
        </div>
        {cast && (
          <div className={s.two}>
            <div>
              <h3>{t("Where your point is", "Noktan nerede")}</h3>
              <Shadow cast={cast} name={t("you", "sen")} lang={lang} />
            </div>
            {r.apart && (
              <div>
                <h3>{t("What stays, and what is today", "Kalan ve bugünkü")}</h3>
                <dl className={s.apart}>
                  <div>
                    <dt>{Math.round(r.apart.who)}</dt>
                    <dd>{t("directions with evidence of who you are", "yönde kim olduğuna dair kanıt var")}</dd>
                  </div>
                  <div>
                    <dt>{Math.round(r.apart.today)}</dt>
                    <dd>{t("directions with evidence of how you are today", "yönde bugün nasıl olduğuna dair kanıt var")}</dd>
                  </div>
                </dl>
                <p className={s.small}>
                  {t(
                    "Nobody is quite the same from one day to the next. When you have been gone for four hours, it keeps for good only the part of today that tells people apart, and lets go of the part that anybody’s day brings.",
                    "Kimse bir günden ötekine tam aynı değildir. Dört saat ortalıkta olmazsan, bugünden yalnız insanları birbirinden ayıran kısmı kalıcı tutar; herkesin gününün getirdiği kısmı bırakır.",
                  )}
                </p>
              </div>
            )}
          </div>
        )}
        <p className={s.small}>
          {t(
            `"People in general" is the shared network (${r.net.version}), trained on: ${from}. Learned here in ${clock(r.curve.me.length)} of play. The raw record stays in this browser.`,
            `"Genel olarak insanlar" ortak ağın kendisi (${r.net.version}). Eğitildiği şey: ${from}. Burada ${clock(r.curve.me.length)} oyunla öğrendi. Ham kayıt bu tarayıcıda kalır.`,
          )}
        </p>
        {n && (
          <p className={s.small} data-networks={n.taken ? "taken" : "stays"}>
            {n.taken
              ? t(
                  `There is a newer shared network (${n.to}). It was tried on your last visit here and guessed it no worse than ${n.from}, so your point was built again for it, from the record in this browser.`,
                  `Daha yeni bir ortak ağ var (${n.to}). Buradaki son ziyaretinle denendi ve onu ${n.from} ağından daha kötü tahmin etmedi; noktan, bu tarayıcıdaki kayıttan onun için yeniden kuruldu.`,
                )
              : t(
                  `There is a newer shared network (${n.to}). It was tried on your last visit here and guessed it worse than ${n.from}, so this browser goes on with ${n.from}.`,
                  `Daha yeni bir ortak ağ var (${n.to}). Buradaki son ziyaretinle denendi ve onu ${n.from} ağından daha kötü tahmin etti; bu yüzden bu tarayıcı ${n.from} ile devam ediyor.`,
                )}
          </p>
        )}
        {children && <div className={s.foot}>{children}</div>}
      </div>
    </div>
  );
}
