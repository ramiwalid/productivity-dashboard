import type { Metadata } from "next";
import { Suspense } from "react";
import { PageLoading } from "@/components/page-loading";
import { getApplications } from "@/db/queries";
import { ApplicationsView } from "@/features/applications/applications-view";
import { todayLocal } from "@/lib/dates";

export const metadata: Metadata = { title: "Applications" };

export default function ApplicationsPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <Applications />
    </Suspense>
  );
}

async function Applications() {
  const applications = await getApplications();
  return <ApplicationsView applications={applications} today={todayLocal()} />;
}
