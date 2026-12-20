import Dashboard from "./Dashboard";
export const metadata = {
  title: "Research dashboard · ECHO",
  robots: { index: false, follow: false },
  referrer: "no-referrer" as const,
};
export default function Page() {
  return <Dashboard />;
}
