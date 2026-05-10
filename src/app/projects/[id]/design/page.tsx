"use client";

import dynamic from "next/dynamic";
import { useParams } from "next/navigation";
import Link from "next/link";
import { SiteHeader } from "@/components/site-header";

const DesignWorkspace = dynamic(
  () =>
    import("@/components/design-workspace").then((m) => m.DesignWorkspace),
  {
    ssr: false,
    loading: () => <div className="p-6 text-muted">Loading 3D scene…</div>,
  },
);

export default function DesignPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader subtitle="Design" />
      <div className="flex items-center justify-between border-b border-border px-6 py-2 text-sm">
        <div className="text-muted">
          Pick a room and a style pack, then drag items in the 3D scene.
        </div>
        <Link href={`/projects/${id}`} className="btn-ghost">
          ← Project
        </Link>
      </div>
      <DesignWorkspace projectId={id} />
    </div>
  );
}
