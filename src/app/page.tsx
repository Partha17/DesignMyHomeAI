"use client";

import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { db, newId } from "@/lib/db";
import { SiteHeader } from "@/components/site-header";
import { useRouter } from "next/navigation";
import type { Project } from "@/lib/types";

export default function HomePage() {
  const router = useRouter();
  const projects = useLiveQuery(
    () => db().projects.orderBy("updatedAt").reverse().toArray() as Promise<Project[]>,
    [],
    [] as Project[],
  );

  async function createProject() {
    const id = newId("prj");
    const now = Date.now();
    await db().projects.put({
      id,
      name: "Untitled Apartment",
      city: "Bangalore",
      createdAt: now,
      updatedAt: now,
    });
    router.push(`/projects/${id}`);
  }

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-10">
        <div className="mb-8 flex items-end justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              Your projects
            </h1>
            <p className="mt-1 text-sm text-muted">
              Each project is one apartment. Trace the floor plan, answer
              a few questions, then explore 3D designs.
            </p>
          </div>
          <button onClick={createProject} className="btn-primary">
            + New project
          </button>
        </div>

        {!projects?.length ? (
          <div className="card flex flex-col items-center gap-3 py-16 text-center">
            <div className="text-lg font-medium">No projects yet</div>
            <div className="text-sm text-muted">
              Create one to start designing your Bangalore apartment.
            </div>
            <button onClick={createProject} className="btn-primary mt-3">
              + Create your first project
            </button>
          </div>
        ) : (
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {projects.map((p) => (
              <li key={p.id}>
                <Link
                  href={`/projects/${p.id}`}
                  className="card flex flex-col gap-2 transition hover:border-accent"
                >
                  <div className="flex items-center justify-between">
                    <div className="font-medium">{p.name}</div>
                    <span className="pill">{p.city}</span>
                  </div>
                  <div className="text-xs text-muted">
                    Updated {new Date(p.updatedAt).toLocaleString()}
                  </div>
                  <div className="mt-1 flex gap-2">
                    {p.questionnaire?.bhk ? (
                      <span className="pill">{p.questionnaire.bhk} BHK</span>
                    ) : (
                      <span className="pill">Setup pending</span>
                    )}
                    {p.questionnaire?.style ? (
                      <span className="pill">{p.questionnaire.style}</span>
                    ) : null}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
      <footer className="border-t border-border px-6 py-4 text-xs text-muted">
        MVP build. Data is stored locally in your browser (IndexedDB).
      </footer>
    </div>
  );
}
