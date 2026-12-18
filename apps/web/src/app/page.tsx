import type { Metadata } from "next";

import Landing from "./_landing/Landing";

export const metadata: Metadata = {
  alternates: { canonical: "/", languages: { en: "/", tr: "/tr", "x-default": "/" } },
};

export default function Page() {
  return <Landing />;
}
