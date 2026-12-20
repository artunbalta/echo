"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { loadFirst } from "@/lib/first/store";
import { opensAt, ticketTime } from "@/lib/first/return";
import type { Voyage } from "@/lib/first/voyage";
import type { Lang } from "@/lib/first/story";
import t from "./Return.module.css";

export function ReturnEntry({ lang }: { lang: Lang }) {
  const [v, set] = useState<Voyage | null>(null);
  const tr = lang === "tr";
  useEffect(() => {
    let gone = false;
    const check = async () => {
      try {
        if (!localStorage.getItem("echo.first.ferry.1")) {
          set(null);
          return;
        }
        const { v } = await loadFirst();
        if (!gone) set(v?.opened ? v : null);
      } catch {}
    };
    void check();
    window.addEventListener("focus", check);
    window.addEventListener("storage", check);
    const id = setInterval(check, 60000);
    return () => {
      gone = true;
      clearInterval(id);
      window.removeEventListener("focus", check);
      window.removeEventListener("storage", check);
    };
  }, []);
  if (!v) return null;
  const ready = Date.now() >= opensAt(v);
  return (
    <Link data-next-crossing prefetch={false} className={t.entry} href="/echo/first#ticket">
      {v.revisit !== undefined
        ? tr
          ? "Dönüş yolculuğunu hatırla"
          : "Revisit the morning ferry"
        : ready
          ? tr
            ? "Dönüş biletin hazır"
            : "Your return ticket is ready"
          : (tr ? "Dönüş biletin" : "Your return ticket") + " · " + ticketTime(v, lang)}{" "}
      →
    </Link>
  );
}
