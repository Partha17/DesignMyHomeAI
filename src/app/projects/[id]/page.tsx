"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/db";
import { SiteHeader } from "@/components/site-header";
import type { FloorPlan, Project } from "@/lib/types";

export default function ProjectPage() {
  const { id } = useParams<{ id: string }>();
  const project = useLiveQuery(
    () => db().projects.get(id) as Promise<Project | undefined>,
    [id],
    undefined as Project | undefined,
  );
  const floorPlan = useLiveQuery(
    () =>
      (project?.floorPlanId
        ? db().floorPlans.get(project.floorPlanId)
        : Promise.resolve(undefined)) as Promise<FloorPlan | undefined>,
    [project?.floorPlanId],
    undefined as FloorPlan | undefined,
  );

  if (!project) {
    return (
      <div className="flex min-h-screen flex-col">
        <SiteHeader />
        <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-10">
          Loading…
        </main>
      </div>
    );
  }

  const steps = [
    {
      key: "questionnaire",
      title: "1. Apartment questionnaire",
      desc: "Tell us about your apartment, lifestyle and style preferences.",
      href: `/projects/${id}/questionnaire`,
      done: !!project.questionnaire,
    },
    {
      key: "floorplan",
      title: "2. Floor plan",
      desc: "Upload and trace your floor plan, or draw from scratch.",
      href: `/projects/${id}/floorplan`,
      done: (floorPlan?.rooms?.length ?? 0) > 0,
    },
    {
      key: "design",
      title: "3. Design in 3D",
      desc: "Pick a style pack, see the auto-layout, then move and recolor.",
      href: `/projects/${id}/design`,
      done: false,
    },
  ];

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader subtitle={project.name} />
      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-10">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold">{project.name}</h1>
            <div className="mt-1 text-sm text-muted">
              {project.city} · created{" "}
              {new Date(project.createdAt).toLocaleDateString()}
            </div>
          </div>
          <Link href="/" className="btn-ghost">
            ← All projects
          </Link>
        </div>

        <ul className="grid grid-cols-1 gap-3">
          {steps.map((s) => (
            <li key={s.key}>
              <Link
                href={s.href}
                className="card flex items-center justify-between transition hover:border-accent"
              >
                <div>
                  <div className="font-medium">{s.title}</div>
                  <div className="mt-1 text-sm text-muted">{s.desc}</div>
                </div>
                <div className="flex items-center gap-2">
                  {s.done ? (
                    <span className="pill border-success/40 text-success">
                      done
                    </span>
                  ) : (
                    <span className="pill">to do</span>
                  )}
                  <span className="text-muted">→</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
