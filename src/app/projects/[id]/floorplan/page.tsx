"use client";

import dynamic from "next/dynamic";
import { useParams } from "next/navigation";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";

const FloorplanEditor = dynamic(
  () =>
    import("@/components/floorplan-editor").then((m) => m.FloorplanEditor),
  { ssr: false, loading: () => <div className="p-6 text-muted">Loading editor…</div> },
);

export default function FloorplanPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader subtitle="Floor plan" />
      <div className="flex items-center justify-between border-b border-border px-6 py-2 text-sm">
        <div className="text-muted">
          Trace your apartment: <span className="text-text">click to add wall corners</span>,
          press <kbd className="rounded bg-panel2 px-1">Enter</kbd> to close a room,
          <kbd className="ml-1 rounded bg-panel2 px-1">Esc</kbd> to cancel.
        </div>
        <Link href={`/projects/${id}`} className="btn-ghost">
          ← Project
        </Link>
      </div>
      <FloorplanEditor projectId={id} />
    </div>
  );
}
