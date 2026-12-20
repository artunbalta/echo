import type { Metadata } from "next";

import Landing from "../_landing/Landing";

export const metadata: Metadata = {
  alternates: { canonical: "/echo", languages: { en: "/echo", tr: "/echo/tr", "x-default": "/echo" } },
};

export default function Page() {
  return <Landing />;
}
