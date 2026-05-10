# DesignMyHomeAI

Web app where Bangalore apartment owners trace their floor plan, answer a
short Bangalore-specific questionnaire, and explore catalog-based 3D
interior designs they can rearrange and recolor.

The full plan (long-term + MVP) lives in [PLAN.md](./PLAN.md).

## MVP scope (this repo)

- Project dashboard with browser-local persistence (IndexedDB via Dexie)
- Bangalore-specific apartment questionnaire (BHK, facing, vastu, ceiling,
  budget tier, ownership, mosquito mesh, etc.)
- 2D floor-plan trace editor (Konva): upload background image, click to
  draw room polygons, scale calibration tool, snap-to-grid (50 mm)
- Catalog of ~12 seed items with realistic mm dimensions
- 3 hand-authored style packs (Modern Living, Scandi Bedroom, Modern
  Dining)
- Rule-based layout engine: longest-wall placement, clearance gaps,
  collision check, footprint kept inside the room polygon
- React Three Fiber 3D viewer with extruded walls, lighting, and movable,
  snap-aligned, collision-checked furniture; recolor + rotate + delete +
  add per item
- Live Bill of Materials (per design)

Everything runs locally — no Supabase, no AI calls, no external services.
Per the plan, AI features (CV floor-plan parsing, GPT-4o design
generation, mood boards) are deferred to v2 as additive feature flags.

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000.

Data is stored in your browser's IndexedDB. Clearing site data resets
everything.

## Optional: AI auto-detect rooms from a floor-plan image

The floor-plan editor has an "Auto-detect rooms (AI)" button that reads
labels and printed dimensions from your uploaded image and turns them into
rectangle rooms (which you can then nudge in the editor).

It's provider-agnostic — set ONE of:

```bash
cp .env.example .env.local
# then edit .env.local and set, e.g.:
# OPENAI_API_KEY=sk-...
# (or ANTHROPIC_API_KEY=... / GOOGLE_API_KEY=...)
```

Approx cost per detected plan: ~$0.02 (Gemini) to ~$0.06 (Claude). The key
stays server-side — the browser only calls our `/api/parse-floor-plan`
endpoint.

## Layout

```
src/
  app/
    page.tsx                       # project list / create
    projects/[id]/                 # one apartment
      page.tsx                     # overview + steps
      questionnaire/page.tsx       # apartment questionnaire
      floorplan/page.tsx           # 2D trace editor (Konva)
      design/page.tsx              # 3D viewer + sidebar
  components/
    site-header.tsx
    floorplan-editor.tsx
    design-workspace.tsx
    scene3d.tsx                    # React Three Fiber scene
  lib/
    types.ts                       # zod schemas, mm units
    db.ts                          # Dexie tables
    catalog.ts                     # seed catalog
    style-packs.ts                 # hand-authored packs
    layout-engine.ts               # rule-based placement
    geometry.ts                    # polygon / aabb helpers
    units.ts                       # mm <-> ft/m conversions
    store.ts                       # zustand UI store
```

## Units

Internal source-of-truth is **integer millimeters** for all geometry. UI
displays meters or feet/inches based on the header toggle. The 3D scene
converts mm to scene meters at render time.
