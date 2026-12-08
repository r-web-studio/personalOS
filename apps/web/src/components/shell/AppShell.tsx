"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { Sidebar } from "./Sidebar";
import { ThemeToggle } from "@/components/theme/ThemeToggle";

const TITLES: Record<string, string> = {
  "/dashboard": "Dashboard",
  "/planner": "Planner",
  "/notes": "Notes",
  "/finance": "Finance",
  "/analytics": "Analytics",
  "/prayers": "Prayers",
  "/settings": "Settings",
};

export function AppShell({
  user,
  children,
}: {
  user: { name?: string | null; email: string };
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const title =
    TITLES[Object.keys(TITLES).find((k) => pathname.startsWith(k)) ?? ""] ??
    "Personal OS";

  return (
    <div className="flex min-h-screen">
      <Sidebar open={open} onClose={() => setOpen(false)} user={user} />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Desktop header */}
        <header
          className="sticky top-0 z-40 flex items-center justify-between gap-3 border-b border-border bg-bg/80 px-4 py-3 backdrop-blur-lg hidden lg:flex"
        >
          <span className="text-sm font-semibold">{title}</span>
          <div className="flex items-center gap-2">
            <ThemeToggle />
          </div>
        </header>

        {/* Mobile header */}
        <header className="sticky top-0 z-40 flex items-center justify-between gap-3 border-b border-border bg-bg/90 px-4 py-3 backdrop-blur lg:hidden">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setOpen(true)}
              className="rounded-md p-1.5 text-muted hover:text-ink"
              aria-label="Open menu"
            >
              <Menu size={18} />
            </button>
            <span className="text-sm font-semibold">{title}</span>
          </div>
          <ThemeToggle />
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
