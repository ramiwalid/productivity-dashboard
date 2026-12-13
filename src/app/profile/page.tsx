import type { Metadata } from "next";
import { Suspense } from "react";
import { UserRound } from "lucide-react";
import { PageLoading } from "@/components/page-loading";
import { getProfile } from "@/db/queries";
import { canvasStatus } from "@/features/canvas/account";
import { ConnectCanvas } from "@/features/canvas/connect-canvas";
import { ProfileForm } from "@/features/profile/profile-form";

export const metadata: Metadata = { title: "Profile" };

export default function ProfilePage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <Profile />
    </Suspense>
  );
}

async function Profile() {
  const profile = await getProfile();
  const canvas = await canvasStatus();
  const initials = profile?.name
    ?.split(/\s+/)
    .map((word) => [...word][0])
    .filter((_, i, all) => i === 0 || i === all.length - 1)
    .join("")
    .toUpperCase();
  const summary = [profile?.major, profile?.school, profile?.graduation].filter(Boolean);

  return (
    <>
      <div className="flex items-center gap-5 rounded-2xl bg-brand px-6 py-5 text-white">
        <span
          aria-hidden
          className="flex size-16 shrink-0 items-center justify-center rounded-full bg-white/20 text-2xl font-semibold"
        >
          {initials || <UserRound className="size-8" />}
        </span>
        <div className="min-w-0">
          <h1 className="text-3xl font-semibold tracking-tight break-words">
            {profile?.name ?? "Your profile"}
          </h1>
          {summary.length > 0 && (
            <p className="break-words text-white/85">{summary.join(" · ")}</p>
          )}
        </div>
      </div>
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
        <ProfileForm profile={profile} />
        <ConnectCanvas status={canvas} />
      </div>
    </>
  );
}
