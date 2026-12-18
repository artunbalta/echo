import type { Metadata } from "next";
import Field from "@/components/first/Field";

export const metadata: Metadata = {
  title: "Playtest — ECHO",
  description: "Try a short story on your own device. Voluntary, 18 and over.",
  robots: { index: false },
  referrer: "no-referrer",
};

export default function Playtest() {
  return <Field />;
}
