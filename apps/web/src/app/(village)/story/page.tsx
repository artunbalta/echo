import type { Metadata } from "next";
import { PrintPage } from "@/components/site/PrintNav";
import LegendBook from "../_landing/LegendBook";

export const metadata: Metadata = {
  title: "The story · ECHO",
  description: "A country that does not exist. Read the story of ECHO in seven illustrated scenes.",
  alternates: { canonical: "/story" },
};

export default function Story() {
  return (
    <PrintPage>
      <LegendBook standalone />
    </PrintPage>
  );
}
