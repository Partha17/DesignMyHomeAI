"use client";

import Link from "next/link";
import { useUi } from "@/lib/store";

export function SiteHeader({ subtitle }: { subtitle?: string }) {
  const unit = useUi((s) => s.unit);
  const setUnit = useUi((s) => s.setUnit);

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between border-b border-border bg-bg/85 px-6 py-3 backdrop-blur">
      <div className="flex items-center gap-3">
        <Link href="/" className="flex items-center gap-2">
          <span className="grid h-7 w-7 place-items-center rounded-md bg-accent text-bg font-bold">
            D
          </span>
          <span className="text-sm font-semibold tracking-tight">
            DesignMyHomeAI
          </span>
        </Link>
        {subtitle ? (
          <span className="ml-2 text-xs text-muted">/ {subtitle}</span>
        ) : null}
      </div>
      <div className="flex items-center gap-2">
        <div className="flex overflow-hidden rounded-md border border-border text-xs">
          <button
            onClick={() => setUnit("metric")}
            className={`px-2 py-1 ${unit === "metric" ? "bg-panel2 text-text" : "text-muted hover:bg-panel"}`}
          >
            metric
          </button>
          <button
            onClick={() => setUnit("imperial")}
            className={`px-2 py-1 ${unit === "imperial" ? "bg-panel2 text-text" : "text-muted hover:bg-panel"}`}
          >
            ft / in
          </button>
        </div>
      </div>
    </header>
  );
}
