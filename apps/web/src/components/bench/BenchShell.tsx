import type { ReactNode } from "react";
import { PrintHeader, PrintFooter } from "@/components/site/PrintNav";
import s from "./Research.module.css";

export function BenchShell({ children }: { children: ReactNode }) {
  return (
    <div className={s.page} lang="en">
      <PrintHeader lang="en" />
      <main className={s.main}>
        {children}
        <p className="kn-printonly">ECHO · Twin audit · github.com/artunbalta/echo · research/deeds</p>
      </main>
      <PrintFooter lang="en" />
    </div>
  );
}

export function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className={s.section}>
      <h2>{title}</h2>
      {children}
    </section>
  );
}
