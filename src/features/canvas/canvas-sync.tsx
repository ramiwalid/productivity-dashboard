"use client";

import {
  type ReactNode,
  createContext,
  use,
  useCallback,
  useEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { RefreshCw, TriangleAlert } from "lucide-react";
import { type SyncResult, syncCanvas } from "./actions";

const CHECK_EVERY_MS = 15 * 60_000;
const SHOW_RESULT_MS = 5_000;

type Canvas = {
  result: SyncResult | null;
  pending: boolean;
  sync: (force: boolean) => Promise<SyncResult>;
};
const CanvasContext = createContext<Canvas | null>(null);

/** Keeps tasks in step with Canvas: on opening the app, then while it's in view. */
export function CanvasProvider({ children }: { children: ReactNode }) {
  const [result, setResult] = useState<SyncResult | null>(null);
  const [pending, startTransition] = useTransition();

  const sync = useCallback(
    (force: boolean) =>
      new Promise<SyncResult>((resolve) =>
        startTransition(async () => {
          let next: SyncResult;
          try {
            next = await syncCanvas(force);
          } catch {
            next = { kind: "failed", message: "The app isn't running.", needsFixing: false };
          }
          setResult(next);
          resolve(next);
        }),
      ),
    [],
  );

  const lastCheck = useRef(0);
  useEffect(() => {
    function check() {
      if (document.hidden || Date.now() - lastCheck.current < CHECK_EVERY_MS) return;
      lastCheck.current = Date.now();
      sync(false);
    }
    check();
    const timer = setInterval(check, 60_000);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [sync]);

  return <CanvasContext value={{ result, pending, sync }}>{children}</CanvasContext>;
}

export function useCanvas(): Canvas {
  const canvas = use(CanvasContext);
  if (!canvas) throw new Error("useCanvas must be used inside CanvasProvider");
  return canvas;
}

/** Shown on every page when syncing has stopped and needs something from you. */
export function CanvasNotice() {
  const { result } = useCanvas();
  const pathname = usePathname();
  if (result?.kind !== "failed" || !result.needsFixing) return null;
  return (
    <p role="alert" className="flex items-start gap-3 rounded-2xl bg-danger-soft px-5 py-3.5">
      <TriangleAlert className="mt-0.5 size-5 shrink-0 text-danger" aria-hidden />
      <span>
        {result.message}{" "}
        {pathname !== "/profile" && (
          <Link href="/profile" className="font-semibold underline">
            Fix it in your profile
          </Link>
        )}
      </span>
    </p>
  );
}

export function CanvasSyncButton() {
  const { result, pending, sync } = useCanvas();
  const [outcome, setOutcome] = useState<string | null>(null);

  useEffect(() => {
    if (!outcome) return;
    const timer = setTimeout(setOutcome, SHOW_RESULT_MS, null);
    return () => clearTimeout(timer);
  }, [outcome]);

  if (!result || result.kind === "off") return null;
  const syncedAt =
    result.kind === "synced" &&
    new Date(result.at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

  return (
    <button
      type="button"
      className="btn h-11"
      disabled={pending}
      title={syncedAt ? `Last synced at ${syncedAt}` : undefined}
      onClick={async () => setOutcome(describe(await sync(true)))}
    >
      <RefreshCw
        className={`size-5 ${pending ? "motion-safe:animate-spin" : ""}`}
        aria-hidden
      />
      <span aria-live="polite">{pending ? "Syncing…" : (outcome ?? "Sync Canvas")}</span>
    </button>
  );
}

function describe(result: SyncResult): string {
  if (result.kind !== "synced") {
    return result.kind === "failed" && !result.needsFixing ? result.message : "Not synced";
  }
  const parts = [
    result.added && `${result.added} new`,
    result.updated && `${result.updated} changed`,
    result.removed && `${result.removed} removed`,
  ].filter(Boolean);
  return parts.join(", ") || "Up to date";
}
