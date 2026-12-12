"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { todayLocal } from "@/lib/dates";

/** Keeps "Today" and "Overdue" correct in a tab left open past midnight. */
export function RefreshOnNewDay() {
  const router = useRouter();

  useEffect(() => {
    let day = todayLocal();
    function check() {
      const now = todayLocal();
      if (now === day) return;
      day = now;
      router.refresh();
    }
    const timer = setInterval(check, 60_000);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [router]);

  return null;
}
