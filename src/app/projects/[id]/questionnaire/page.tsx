"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/db";
import { ApartmentQuestionnaire } from "@/lib/types";
import type { Project } from "@/lib/types";
import { SiteHeader } from "@/components/site-header";

const initial: ApartmentQuestionnaire = {
  bhk: "2",
  carpetAreaSqft: 950,
  facing: "E",
  vastuPreference: "soft",
  ceilingHeightMm: 3000,
  occupants: 2,
  hasPets: false,
  workFromHome: true,
  storagePriority: "medium",
  budgetTier: "5to10L",
  timeline: "2mo",
  ownership: "owned",
  style: "modern",
  brandPrefs: [],
  needPoojaRoom: false,
  needMosquitoMesh: true,
  existingFalseCeiling: false,
  existingModularKitchen: false,
  wallConstruction: "AAC",
};

export default function QuestionnairePage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const project = useLiveQuery(
    () => db().projects.get(id) as Promise<Project | undefined>,
    [id],
    undefined as Project | undefined,
  );
  const [form, setForm] = useState<ApartmentQuestionnaire>(initial);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (project?.questionnaire) setForm(project.questionnaire);
  }, [project?.questionnaire]);

  function update<K extends keyof ApartmentQuestionnaire>(
    key: K,
    value: ApartmentQuestionnaire[K],
  ) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function save(next?: boolean) {
    const parsed = ApartmentQuestionnaire.safeParse(form);
    if (!parsed.success) {
      alert(parsed.error.issues[0]?.message ?? "Invalid form");
      return;
    }
    if (!project) return;
    await db().projects.put({
      ...project,
      questionnaire: parsed.data,
      updatedAt: Date.now(),
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
    if (next) router.push(`/projects/${id}/floorplan`);
  }

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader subtitle={project?.name ?? "Project"} />
      <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-10">
        <div className="mb-6 flex items-center justify-between">
          <h1 className="text-xl font-semibold">Apartment questionnaire</h1>
          <Link href={`/projects/${id}`} className="btn-ghost">
            ← Project
          </Link>
        </div>

        <Section title="Apartment basics">
          <Field label="BHK">
            <Select
              value={form.bhk}
              onChange={(v) => update("bhk", v as ApartmentQuestionnaire["bhk"])}
              options={["1", "1.5", "2", "2.5", "3", "3.5", "4", "4+"]}
            />
          </Field>
          <Field label="Carpet area (sqft)">
            <input
              type="number"
              className="input"
              value={form.carpetAreaSqft}
              onChange={(e) =>
                update("carpetAreaSqft", Number(e.target.value))
              }
            />
          </Field>
          <Field label="Built-up area (sqft) — optional">
            <input
              type="number"
              className="input"
              value={form.builtUpAreaSqft ?? ""}
              onChange={(e) =>
                update(
                  "builtUpAreaSqft",
                  e.target.value === "" ? undefined : Number(e.target.value),
                )
              }
            />
          </Field>
          <Field label="Apartment facing">
            <Select
              value={form.facing}
              onChange={(v) =>
                update("facing", v as ApartmentQuestionnaire["facing"])
              }
              options={["N", "NE", "E", "SE", "S", "SW", "W", "NW"]}
            />
          </Field>
          <Field label="Vastu preference">
            <Select
              value={form.vastuPreference}
              onChange={(v) =>
                update(
                  "vastuPreference",
                  v as ApartmentQuestionnaire["vastuPreference"],
                )
              }
              options={["none", "soft", "strict"]}
            />
          </Field>
          <Field label="Floor number — optional">
            <input
              type="number"
              className="input"
              value={form.floorNumber ?? ""}
              onChange={(e) =>
                update(
                  "floorNumber",
                  e.target.value === "" ? undefined : Number(e.target.value),
                )
              }
            />
          </Field>
          <Field label="Ceiling height (mm)">
            <input
              type="number"
              className="input"
              value={form.ceilingHeightMm}
              onChange={(e) =>
                update("ceilingHeightMm", Number(e.target.value))
              }
            />
          </Field>
          <Field label="Wall construction">
            <Select
              value={form.wallConstruction}
              onChange={(v) =>
                update(
                  "wallConstruction",
                  v as ApartmentQuestionnaire["wallConstruction"],
                )
              }
              options={["AAC", "RCC", "red_brick", "unknown"]}
            />
          </Field>
        </Section>

        <Section title="Lifestyle">
          <Field label="Occupants">
            <input
              type="number"
              className="input"
              value={form.occupants}
              onChange={(e) => update("occupants", Number(e.target.value))}
            />
          </Field>
          <Field label="Has pets">
            <Toggle
              value={form.hasPets}
              onChange={(v) => update("hasPets", v)}
            />
          </Field>
          <Field label="Work from home">
            <Toggle
              value={form.workFromHome}
              onChange={(v) => update("workFromHome", v)}
            />
          </Field>
          <Field label="Storage priority">
            <Select
              value={form.storagePriority}
              onChange={(v) =>
                update(
                  "storagePriority",
                  v as ApartmentQuestionnaire["storagePriority"],
                )
              }
              options={["low", "medium", "high"]}
            />
          </Field>
        </Section>

        <Section title="Style and budget">
          <Field label="Style">
            <Select
              value={form.style}
              onChange={(v) =>
                update("style", v as ApartmentQuestionnaire["style"])
              }
              options={[
                "modern",
                "contemporary",
                "minimalist",
                "scandinavian",
                "indian_contemporary",
                "traditional_south_indian",
                "industrial",
                "boho",
                "midcentury",
              ]}
            />
          </Field>
          <Field label="Budget tier (INR)">
            <Select
              value={form.budgetTier}
              onChange={(v) =>
                update(
                  "budgetTier",
                  v as ApartmentQuestionnaire["budgetTier"],
                )
              }
              options={["under5L", "5to10L", "10to20L", "20Lplus"]}
            />
          </Field>
          <Field label="Timeline">
            <Select
              value={form.timeline}
              onChange={(v) =>
                update("timeline", v as ApartmentQuestionnaire["timeline"])
              }
              options={["1mo", "2mo", "3moPlus"]}
            />
          </Field>
          <Field label="Ownership">
            <Select
              value={form.ownership}
              onChange={(v) =>
                update("ownership", v as ApartmentQuestionnaire["ownership"])
              }
              options={["owned", "rented"]}
            />
          </Field>
        </Section>

        <Section title="Bangalore-specific">
          <Field label="Need Pooja room / unit">
            <Toggle
              value={form.needPoojaRoom}
              onChange={(v) => update("needPoojaRoom", v)}
            />
          </Field>
          <Field label="Mosquito mesh on windows">
            <Toggle
              value={form.needMosquitoMesh}
              onChange={(v) => update("needMosquitoMesh", v)}
            />
          </Field>
          <Field label="Existing false ceiling">
            <Toggle
              value={form.existingFalseCeiling}
              onChange={(v) => update("existingFalseCeiling", v)}
            />
          </Field>
          <Field label="Existing modular kitchen">
            <Toggle
              value={form.existingModularKitchen}
              onChange={(v) => update("existingModularKitchen", v)}
            />
          </Field>
        </Section>

        <div className="mt-8 flex items-center gap-3">
          <button onClick={() => save(false)} className="btn">
            Save
          </button>
          <button onClick={() => save(true)} className="btn-primary">
            Save and continue →
          </button>
          {saved ? (
            <span className="text-xs text-success">Saved</span>
          ) : null}
        </div>
      </main>
    </div>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="card mb-4">
      <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-muted">
        {title}
      </h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
    </label>
  );
}

function Select({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (v: string) => void;
  options: string[];
}) {
  return (
    <select
      className="input"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      {options.map((o) => (
        <option key={o} value={o}>
          {o}
        </option>
      ))}
    </select>
  );
}

function Toggle({
  value,
  onChange,
}: {
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!value)}
      className={`relative inline-flex h-6 w-11 items-center rounded-full transition ${value ? "bg-accent" : "bg-panel2 border border-border"}`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-white transition ${value ? "translate-x-6" : "translate-x-1"}`}
      />
    </button>
  );
}
