/**
 * `/audit` (DECISIONS C90): the twin audit as a tool anyone can use on their own panel, today.
 *
 * The page is a frame and a title; the tool is `components/bench/AuditTool.tsx`, which reads the
 * visitor's CSVs and audits them in their browser. Nothing they bring is sent anywhere, so there is
 * no account, no upload and no server work behind this route.
 */
import type { Metadata } from "next";

import AuditTool from "@/components/bench/AuditTool";
import { BenchShell } from "@/components/bench/BenchShell";
import StepBeacon from "@/components/StepBeacon";

const description =
  "Compare your AI twin’s predictions with the crowd and with shuffled people. Audit two rounds of answers in your browser and download a one-page report.";

export const metadata: Metadata = {
  title: "Audit your AI twin · ECHO",
  description,
  alternates: { canonical: "/audit" },
  openGraph: {
    title: "Audit your AI twin",
    description,
    type: "website",
    url: "/audit",
  },
  twitter: { card: "summary_large_image", title: "Audit your AI twin", description },
};

export default function Audit() {
  return (
    <BenchShell>
      {/* Counted as the page opens, before any panel is in it; nothing is sent after that (C92). */}
      <StepBeacon name="audit" />
      <noscript>
        <p>
          Enable JavaScript to process your files on this device. You can read <a href="/bench">the research</a> without
          JavaScript.
        </p>
      </noscript>
      <AuditTool />
    </BenchShell>
  );
}
