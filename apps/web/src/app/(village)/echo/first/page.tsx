import type { Metadata } from "next";
import First from "@/components/first/First";

export const metadata: Metadata = {
  title: "The Last Ferry · ECHO",
  description: "One ferry. Four choices. Can your best friend predict you better than ECHO?",
  referrer: "no-referrer",
  openGraph: { title: "Who knows you best? · ECHO", images: ["/social/echo.png"] },
};

export default function Page() {
  return <First />;
}
