import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

/** Fills a panel that has nothing in it yet. */
export function EmptyState({
  icon: Icon,
  title,
  children,
}: {
  icon: LucideIcon;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-2 px-6 py-10 text-center">
      <span className="mb-1 flex size-14 items-center justify-center rounded-2xl bg-hover text-muted">
        <Icon className="size-7" aria-hidden />
      </span>
      <p className="text-lg font-semibold">{title}</p>
      {children && <div className="max-w-sm text-muted">{children}</div>}
    </div>
  );
}
