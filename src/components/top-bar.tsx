"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Briefcase, CalendarDays, LayoutDashboard, Plus, UserRound } from "lucide-react";
import { useEditor } from "./editor-provider";

// Add a feature: create its page under src/app, then list it here.
const LINKS = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/applications", label: "Applications", icon: Briefcase },
  { href: "/profile", label: "Profile", icon: UserRound },
];

/** Tabs and the two add buttons. On phones and tablets the tabs move to the bottom edge. */
export function TopBar() {
  const pathname = usePathname();
  const { openTask, openApplication } = useEditor();

  return (
    <header className="sticky top-0 z-20 flex items-center gap-2 bg-bar px-4 py-3 text-white md:px-8">
      <nav
        aria-label="Main"
        className="flex gap-1 bg-bar max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:p-2 lg:-ml-3"
      >
        {LINKS.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            aria-current={pathname === href ? "page" : undefined}
            className="flex flex-1 items-center gap-2.5 rounded-xl px-4 py-2 font-medium text-white/75 transition-colors hover:text-white aria-[current=page]:bg-white/15 aria-[current=page]:text-white max-lg:flex-col max-lg:gap-1 max-lg:px-2 max-lg:text-sm lg:text-lg"
          >
            <Icon className="size-5" aria-hidden />
            {label}
          </Link>
        ))}
      </nav>
      <div className="flex flex-1 justify-end gap-2">
        <button
          className="btn border-transparent bg-white/15 hover:bg-white/25 max-lg:flex-1"
          onClick={() => openApplication()}
        >
          <Plus className="size-5" aria-hidden />
          Add application
        </button>
        <button
          className="btn border-transparent bg-white text-[#12203f] hover:bg-white/85 max-lg:flex-1"
          onClick={() => openTask()}
        >
          <Plus className="size-5" aria-hidden />
          Add task
        </button>
      </div>
    </header>
  );
}
