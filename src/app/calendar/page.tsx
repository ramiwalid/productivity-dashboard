import type { Metadata } from "next";
import { Suspense } from "react";
import { PageLoading } from "@/components/page-loading";
import { getAgenda } from "@/db/queries";
import { CalendarView } from "@/features/agenda/calendar-view";

export const metadata: Metadata = { title: "Calendar" };

export default function CalendarPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <Calendar />
    </Suspense>
  );
}

async function Calendar() {
  const { today, items } = await getAgenda();
  return <CalendarView items={items} today={today} />;
}
