"use client";

import type { ReactNode } from "react";
import { setLang, useLang } from "@/lib/lang";
import { PrintPage } from "./PrintNav";
import styles from "./SitePage.module.css";

/** Shared document frame for account permissions and village invitations.
 * Keep the friend's language switch available without loading the world. */
export default function SitePage({ children, note }: { children: ReactNode; note?: ReactNode }) {
  const lang = useLang();
  const other = lang === "tr" ? "en" : "tr";
  return (
    <PrintPage
      lang={lang}
      note={
        <>
          {note}
          <button type="button" className={styles.language} lang={other} onClick={() => setLang(other)}>
            {other === "en" ? "English" : "Türkçe"}
          </button>
        </>
      }
    >
      <div className={styles.body}>{children}</div>
    </PrintPage>
  );
}
