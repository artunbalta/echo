import type { Metadata } from "next";

import { ServedLang } from "@/lib/servedLang";
import Landing from "../../_landing/Landing";

const title = "ECHO · Seni en iyi kim tanıyor?";
const description = "Sen, en yakın arkadaşın, yoksa ECHO mu? Son Vapur’u oyna, mühürlü tahminleri karşılaştır ve 3B köye gir.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/echo/tr", languages: { en: "/echo", tr: "/echo/tr", "x-default": "/echo" } },
  openGraph: { title, description, type: "website", locale: "tr_TR", url: "/echo/tr" },
  twitter: { card: "summary_large_image", title, description },
};

/** Said before the page's own script runs, for a screen reader's voice: the root layout says `en`. */
const LANG = "document.documentElement.lang='tr'";

export default function Page() {
  return (
    <ServedLang lang="tr">
      <script dangerouslySetInnerHTML={{ __html: LANG }} />
      <Landing />
    </ServedLang>
  );
}
