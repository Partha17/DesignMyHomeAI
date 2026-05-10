---
name: DesignMyHomeAI initial plan
overview: Web app where Bangalore apartment owners upload a floor plan, answer a detailed questionnaire, and get AI-assisted, catalog-based 3D interior designs they can browse, recolor, swap furniture in, and rearrange — with millimeter-accurate dimensions and a dedicated modular-kitchen designer.
todos:
  - id: scaffold
    content: "Scaffold pnpm monorepo: Next.js 14 web app, shared UI/three-scene/floorplan/catalog-types/kitchen-designer packages, Tailwind + shadcn/ui, ESLint/Prettier/Vitest, base README"
    status: pending
  - id: supabase-setup
    content: "Initialize Supabase project: auth (email + Google), storage buckets (floor-plans, glb-models, renders), and migrations for profiles/projects/floor_plans/rooms tables with RLS"
    status: pending
  - id: auth-onboarding
    content: Build auth pages, project list dashboard, and 'Create new project' onboarding flow capturing apartment basics
    status: pending
  - id: floorplan-upload-parse
    content: Floor-plan upload (PDF/JPG/PNG/HEIC), client-side PDF rasterization, and 'parse-floor-plan' edge function wrapping the CV provider; persist parsed JSON
    status: pending
  - id: floorplan-review-editor
    content: "Konva-based 2D review editor: drag wall endpoints, rename rooms, set door swings, mark balcony/utility/pooja, scale-calibration tool, save corrected plan"
    status: pending
  - id: apartment-questionnaire
    content: Apartment-level questionnaire UI (carpet area, BHK, facing, vastu, ceiling, existing fixtures, budget, brand prefs, Bangalore-specific items) with zod validation and persistence
    status: pending
  - id: per-room-questionnaire
    content: Dynamic per-room questionnaires driven by room type (living/bedroom/kids/kitchen/bath/pooja/balcony) with conditional fields
    status: pending
  - id: catalog-schema-seed
    content: Define catalog_items, kitchen_modules, materials schemas; ingestion script for GLB + metadata; seed ~150 items across 3 styles
    status: pending
  - id: ai-design-generation
    content: "Edge function 'generate-design-variants': GPT-4o vision + JSON-mode call returning DesignSpec[]; rule-based layout engine with clearance/vastu/collision validation"
    status: pending
  - id: three-scene-viewer
    content: "React Three Fiber scene: walls/floor/ceiling extrusion from polygons, HDRI + sun-aligned lighting, GLB loader with Draco, instancing, camera controls"
    status: pending
  - id: furniture-interactions
    content: TransformControls with grid + wall snapping, live AABB collision check, swap-from-alternatives panel, undo/redo via change_history
    status: pending
  - id: color-material-customization
    content: PBR material slots per item, wall painting per surface, paint-code lookup (Asian Paints/Berger), wallpaper textures, real-time preview
    status: pending
  - id: kitchen-designer-module
    content: "Dedicated kitchen sub-app: synced 2D/3D, snap-grid module library, constraints engine (chimney/hob/sink/work-triangle), countertop materials, cost-per-rft estimate"
    status: pending
  - id: variants-compare-share
    content: Multiple design variants per project, side-by-side compare, like/select, shareable read-only links via signed URLs and RLS policy
    status: pending
  - id: export-bom-pdf
    content: High-res offscreen renders per room, generate-bom edge function, PDF export with floor plan + renders + BoM + total cost; kitchen carpenter cut-sheet PDF
    status: pending
isProject: false
---


## Goal

A web app where a Bangalore apartment owner can:

1. Upload a floor plan image/PDF.
2. Have AI auto-detect walls, doors, windows, rooms.
3. Confirm/correct the parsed plan and answer a deep, Bangalore-specific questionnaire.
4. Get multiple AI-curated 3D interior design variants per room.
5. Move, swap, recolor and resize furniture in real-time 3D.
6. Use a dedicated modular kitchen designer (cabinets, appliances, countertops).
7. Save, compare and share designs with accurate dimensions and a BoM (Bill of Materials).

## Tech Stack

- **Frontend**: Next.js 14 (App Router) + TypeScript + Tailwind + shadcn/ui
- **State**: Zustand (per-design store) + TanStack Query (server state)
- **3D engine**: `three.js` via `@react-three/fiber` + `@react-three/drei` (TransformControls, OrbitControls, Bvh, Environment)
- **2D floor-plan editor**: `react-konva` for review/correction overlay
- **Backend**: Supabase
  - Postgres (designs, rooms, furniture catalog, variants, sessions)
  - Auth (email + Google OAuth)
  - Storage (uploaded floor plans, GLB models, render thumbnails)
  - Edge Functions (AI orchestration, BoM generation)
- **AI**:
  - Floor-plan parsing: third-party CV API (CubiCasa or similar) wrapped behind an edge function — easily swappable to a self-hosted model later
  - Style/layout/color suggestions: OpenAI GPT-4o (vision + JSON-mode) for room understanding and recommendations
  - Mood-board generation: Replicate / Fal SDXL (optional, gated by feature flag)
- **3D assets**: `.glb` files in Supabase Storage, metadata (dimensions, materials, price, brand) in Postgres
- **Units & accuracy**: Internal unit = millimeters (integer); UI toggle ft/in vs metric. All catalog GLBs are pre-validated against their stated bounding box.

## High-level Architecture

```mermaid
flowchart LR
    User["User (browser)"] --> Web["Next.js Web App"]
    Web --> Supa[("Supabase Postgres + Auth + Storage")]
    Web --> Edge["Supabase Edge Functions"]
    Edge --> CV["Floor-plan CV API"]
    Edge --> LLM["OpenAI GPT-4o vision"]
    Edge --> ImgGen["SDXL mood boards"]
    Web --> R3F["React Three Fiber scene"]
    Supa --> R3F
```

## Data Model (Supabase / Postgres)

Key tables (all FKs cascade where appropriate, RLS scoped to `auth.uid()`):

- `profiles` — user profile, preferences, default unit system.
- `projects` — one per apartment; holds carpet area, BHK, address, vastu prefs, ceiling height.
- `floor_plans` — uploaded asset, parsed JSON (rooms[], walls[], doors[], windows[]), confidence scores.
- `rooms` — type (bedroom, kitchen, ...), polygon (mm), height, light direction.
- `room_questionnaires` — per-room answers (function, occupants, storage, style, budget).
- `design_variants` — N variants per project, each with style label, palette, total cost.
- `placed_items` — FK to `catalog_items`, transform (position_mm, rotation, scale), variant_id, locked flag.
- `catalog_items` — GLB url, bounding box, category (sofa/bed/cabinet/...), brand, color/material variants, price, source (IKEA Bangalore / Urban Ladder / local), dimensions.
- `kitchen_modules` — specialized catalog: base/wall/tall units, widths (300/450/600/900 mm…), shutter materials, hardware.
- `materials` — paints (Asian Paints/Berger codes), tiles, wood finishes, fabrics — with PBR texture maps in Storage.
- `change_history` — for undo/redo and "compare variants".

## Key Features

### 1. Floor-plan ingestion

- File upload: PDF (rasterize first page client-side via `pdfjs-dist`), JPG, PNG, HEIC.
- Edge function `parse-floor-plan` calls CV provider, returns rooms/walls/openings in mm.
- 2D Konva review canvas: user can drag wall endpoints, rename rooms, set door swing direction, mark balcony/utility/pooja room, set ceiling height per room.
- "Calibrate scale" tool: click two points and enter real distance, app re-scales the entire plan — guarantees accuracy when CV scale is off.

### 2. Apartment-level questionnaire (Bangalore-specific)

Asked once per project:

- Carpet vs built-up vs super-built-up area
- BHK config (1/2/2.5/3/3.5/4+ BHK + study + servant room)
- Floor number, age of building, builder (optional)
- Ceiling height (default 10 ft / 3048 mm Bangalore norm)
- Apartment facing (N/E/S/W/NE/...) + Vastu importance (none/soft/strict)
- Pooja room required? Mandir wall direction.
- Existing fixtures to retain: false ceiling, POP cornices, modular kitchen, wardrobes, flooring (vitrified/marble/wooden/granite)
- Wall construction (RCC / AAC block / red brick) — affects what can be drilled/anchored
- Bathrooms: number, dry/wet separation, geyser (instant/storage)
- Balconies: number, covered/open, grill required (Bangalore monsoon)
- Utility area for washing machine + drying
- Mosquito-mesh on windows? (Bangalore-relevant)
- Number of occupants, ages, pets, work-from-home setups
- Storage priority (low/med/high)
- Budget tier in INR (≤5L / 5–10L / 10–20L / 20L+)
- Timeline (1 / 2 / 3+ months)
- Rental vs owned (drives modular vs permanent recommendations)
- Brand preferences (IKEA Bangalore, Urban Ladder, Pepperfry, HomeLane/Livspace style, local carpenter)
- Style: Modern / Contemporary / Minimalist / Scandinavian / Indian Contemporary / Traditional South Indian / Industrial / Boho / Mid-century

### 3. Per-room questionnaire (dynamic by room type)

Examples:

- **Living room**: TV size, sofa seating count, recliner needed, bar unit, study nook, swing (jhoola), open-to-dining.
- **Master bedroom**: bed size (queen/king/king-XL), wardrobe type (sliding/openable, walk-in), dresser, study, side-table count.
- **Kids room**: age, bunk vs single, study desk, play area, board.
- **Kitchen**: shape (L/U/parallel/island), platform stone (granite/quartz/composite), chimney size, hob (2/3/4 burner), built-in oven/microwave, dishwasher, fridge size & position, water purifier, tall pantry, breakfast counter.
- **Bathroom**: vanity width, mirror style, WC type (wall-hung/floor), shower partition, geyser placement.
- **Pooja**: standalone room vs unit, deity orientation, storage drawers.
- **Balcony**: planters, swing, washing area cover.

### 4. AI design generation

Edge function `generate-design-variants`:

- Input: parsed plan + questionnaire answers + per-room answers.
- LLM call (GPT-4o, JSON mode) returns structured `DesignSpec[]` (3 variants by default) — each with palette, style, and per-room item list referencing `catalog_items.id`.
- Rule-based layout engine then places items: clearance rules (≥600 mm walking path, sofa-to-TV 2.5–3 m), against-wall preferences, door-swing avoidance, vastu alignment if user opted in.
- Validation step: ensure no item overlaps and no item exceeds room polygon (mm-accurate AABB checks).

### 5. 3D viewer & editor (React Three Fiber)

- Walls/floor/ceiling generated as extruded meshes from room polygons.
- Realistic lighting: HDRI environment + sun aligned to apartment facing + per-room window light.
- Furniture loaded from GLB with Draco compression; instanced for repeated items.
- **Move/rotate**: `TransformControls` with snapping (50 mm grid + wall snap + edge alignment).
- **Collision**: live AABB check; invalid placements glow red and are reverted on drop.
- **Swap**: right-click an item -> "alternatives" panel filtered by category, dimensions, budget, style.
- **Color/material**: per-item material slots (sofa fabric, cabinet shutter, wall paint) — preview in real time via PBR material swap; shows brand + paint code.
- **Walls**: paint individual walls; wallpaper option with tileable textures.
- **Measure tool**: click two points to display distance in selected units; persistent dimension labels can be toggled.
- **Multiple variants**: side-by-side compare and "Like" votes; chosen variant becomes the editable base.

### 6. Modular Kitchen Designer (dedicated module)

Treated as a first-class sub-app because of accuracy requirements:

- Dedicated 2D top-down + 3D synced view.
- Module library snaps to 100 mm grid along the kitchen platform.
- Standard module widths: 300, 400, 450, 600, 800, 900, 1200 mm.
- Component types: base unit, wall unit, tall unit, corner carousel, drawer stack, sink unit, hob cutout, chimney bracket, breakfast counter, loft.
- Constraints engine: chimney directly above hob, sink near plumbing wall, fridge clearance, work-triangle distance shown live.
- Materials: shutter (laminate / acrylic / membrane / PU), carcass (BWP/BWR ply), countertop (granite / quartz / Corian) with thickness, handle profile.
- Auto-cost estimate per running foot using Bangalore market rates.
- Export: cabinet-by-cabinet cut sheet (PDF) for carpenter/factory.

### 7. Output & sharing

- Save unlimited variants per project.
- Generate high-res rendered images per room (offscreen canvas + tone mapping).
- Export PDF: floor plan + per-room renders + BoM + total cost.
- Share read-only link (Supabase signed URL + RLS policy).

## Project Structure

```
DesignMyHomeAI/
├── apps/
│   └── web/                    # Next.js app
│       ├── app/
│       │   ├── (auth)/
│       │   ├── (app)/projects/[id]/
│       │   │   ├── floorplan/
│       │   │   ├── questionnaire/
│       │   │   ├── design/
│       │   │   └── kitchen/
│       │   └── api/            # thin proxies to edge fns
│       └── components/
├── packages/
│   ├── ui/                     # shadcn-based shared UI
│   ├── three-scene/            # R3F room/furniture/lighting
│   ├── floorplan/              # Konva editor + geometry utils
│   ├── catalog-types/          # zod schemas shared FE/BE
│   └── kitchen-designer/       # specialized module
├── supabase/
│   ├── migrations/             # SQL
│   ├── seed/                   # catalog seed data
│   └── functions/
│       ├── parse-floor-plan/
│       ├── generate-design-variants/
│       ├── render-thumbnail/
│       └── generate-bom/
├── scripts/
│   └── ingest-catalog.ts       # imports GLBs + metadata
├── package.json (pnpm workspaces)
└── README.md
```

## MVP Path (No AI)

Recommended starting point. Ships the full product loop — upload → questionnaire → 3D design → move/recolor furniture → kitchen designer → export — with **zero AI dependencies**, **~$0 per-project variable cost**, and **~$45/mo fixed infra**. The long-term plan above remains the target; this section only describes what changes to land v1 fast.

### Substitutions vs. the long-term plan

- **Floor-plan parsing CV API → manual trace.**
  User uploads the floor-plan image as a background layer in the existing `react-konva` editor and traces walls/doors/windows on top. Wall thickness presets (115 mm / 230 mm), 50 mm snap grid, scale-calibration tool (already in the long-term plan). Optional "draw from scratch" mode for users without a plan image.
- **GPT-4o design-variant generation → curated style packs + rule-based layout engine.**
  The rule-based layout engine already exists in the long-term plan; the LLM was only choosing which catalog items to feed it. Replace it with hand-authored JSON style packs:

  ```json
  {
    "id": "bedroom-scandinavian",
    "roomType": "bedroom",
    "style": "scandinavian",
    "palette": ["#F5F1EA", "#D8C9B6", "#3A3A3A"],
    "items": [
      { "category": "bed", "size": "queen", "required": true, "wall": "longest" },
      { "category": "wardrobe", "type": "sliding", "required": true, "wall": "opposite_bed" },
      { "category": "side_table", "qty": 2, "required": false },
      { "category": "study_desk", "required": false, "wall": "window" }
    ]
  }
  ```

  Engine fits the template into the actual room polygon. User picks a style → 3 packs render → they customize.
- **SDXL mood boards → static curated mood-board images** shipped per style pack.
- **Server-side photoreal renders → client-side `three.js` canvas snapshot** (already non-AI in the long-term plan; nothing changes).

### What ships in the MVP

Everything that delivers the actual product value:

- Auth, project dashboard, onboarding
- Floor-plan upload + manual trace + scale calibration
- Apartment + per-room questionnaire (full Bangalore-specific set)
- Catalog data model, GLB ingestion script, ~250 seeded items (vs ~150 in long-term — bigger because no AI to fill gaps)
- ~36 hand-authored style packs (~6 styles × ~6 room types)
- React Three Fiber 3D scene with movable, snap-aligned, collision-checked furniture
- Color/material customization with PBR swaps and paint codes
- Dedicated modular kitchen designer (full module library, constraints engine)
- Variants compare, BoM, PDF export
- Millimeter-accurate dimensions throughout

### What's deferred to v2 (the long-term plan)

- `parse-floor-plan` edge function + CubiCasa-class CV provider
- `generate-design-variants` edge function with GPT-4o vision
- "Refine this room" LLM calls
- SDXL mood-board generation
- Server-side photoreal renders on a GPU node

All deferred items are introduced as **non-blocking enhancements behind feature flags** so the MVP architecture doesn't need to change to absorb them. Suggested re-introduction order:

1. "Auto-detect from photo" button alongside manual tracing (CV provider).
2. "Design this for me" button using GPT-4o-mini ($0.15/1M in) to pick a style pack + tweak palette — cheapest possible AI usage, ~$0.02/project.
3. Mood-board generation as a paid premium feature.
4. Server-side renders only when client-side quality becomes a bottleneck.

### Revised todos for the MVP

These supersede the long-term todo list **only for the MVP milestone**; long-term todos remain valid for v2.

1. Scaffold pnpm monorepo (unchanged from long-term `scaffold`).
2. Supabase setup — same as long-term `supabase-setup`, minus the `parse-floor-plan` storage bucket assumptions.
3. Auth + onboarding (unchanged).
4. **Floor-plan manual trace editor** (replaces `floorplan-upload-parse` + `floorplan-review-editor`): single Konva editor that handles upload, image-as-background, tracing, scale calibration, and "draw from scratch".
5. Apartment questionnaire (unchanged).
6. Per-room questionnaire (unchanged).
7. Catalog schema + ingestion + **~250-item seed** (expanded from long-term `catalog-schema-seed`).
8. **Style-pack authoring** — JSON schema, ~36 packs, validation script.
9. **Rule-based layout engine** (extracted from long-term `ai-design-generation`, no LLM call).
10. Three-scene viewer (unchanged from long-term `three-scene-viewer`).
11. Furniture interactions (unchanged from long-term `furniture-interactions`).
12. Color/material customization (unchanged).
13. Kitchen designer module (unchanged).
14. Variants compare + share (unchanged).
15. Export BoM + PDF (unchanged).

### MVP cost summary

- **Variable AI cost: $0/project.**
- **Fixed infra: ~$45/mo** (Supabase Pro $25 + Vercel Pro $20).
- **Egress at 1,000 projects/mo: ~$0** (within Supabase 250 GB included).
- **Total at 1,000 projects/mo: ~$45/mo, ~$0.045/project.**
  Compare to ~$1,250/mo / ~$1.25/project for the AI-enabled long-term plan at the same volume.

### Migration path to the long-term plan

Because the MVP keeps the same data model, catalog format, and rule-based layout engine, adding the AI pieces later is purely additive:

- The CV provider populates the same `floor_plans.parsed_json` shape that the manual tracer already produces.
- The LLM design generator emits the same `DesignSpec` JSON that the rule-based layout engine already consumes.
- No schema migrations, no breaking UI changes — AI features show up as optional buttons.

## Phased Delivery

The todos below are sized so each one is independently demoable.

## Operating Cost Estimates

All figures are 2026 list prices in USD; assume INR conversion ~₹85/USD. Numbers are realistic mid-range estimates — actual cost depends heavily on traffic, caching, and vendor negotiation.

### Per-project AI cost (one full design generation)

A "project" = one apartment × ~6 rooms × 3 design variants.

- **Floor-plan parsing (CV API)** — CubiCasa-class API: ~$0.50–$2.00 per plan. Self-hosted alternative (RoomFormer / CubiCasa5K weights on a $0.40/hr GPU): ~$0.02–$0.05 per plan after fixed infra.
- **GPT-4o vision + JSON design spec** — input ~5K tokens (questionnaire + parsed plan + catalog summary) at $2.50/1M = $0.013; output ~3K tokens at $10/1M = $0.030; vision image ~$0.01. Per variant ≈ **$0.05**, ×3 variants ≈ **$0.15**.
- **Per-room "refine this room" calls** (when user tweaks): ~$0.02 each, budget 5/project = **$0.10**.
- **Optional SDXL mood-board renders** (Replicate / Fal): ~$0.005–$0.01 per 1024² image; 6 images = **$0.03–$0.06**.
- **Server-side photoreal renders for export** (headless three.js on Cloud Run / Fly GPU): ~$0.003 per image × 6 rooms = **$0.02**. Skipped entirely if client-side canvas snapshot is acceptable.

**Total AI cost per fully-designed project: ~$0.80–$2.50** (CV API dominates). Repeat edits within the same project: ~$0.10–$0.20.

### Infrastructure (monthly fixed + variable)

- **Supabase Pro**: $25/mo base — includes 8 GB DB, 100 GB storage, 250 GB egress.
- **Vercel Pro** (Next.js hosting): $20/mo per seat (Hobby is $0 but commercial use requires Pro).
- **Domain**: ~$15/yr.
- **OpenAI / Replicate**: pay-as-you-go, see above.
- **CV provider**: usually $0/mo + per-call, or $99–$299/mo for volume tier.
- **CDN egress for GLBs**: Supabase Storage egress at ~$0.09/GB beyond included 250 GB. Average user session loads ~30 MB of compressed GLBs + textures.

### Scaling tiers (illustrative monthly totals)

- **MVP / pilot — 100 projects/mo**:
  - AI: 100 × $1.50 = **$150**
  - Infra fixed: **$45** (Supabase + Vercel)
  - Egress: ~3 GB → **$0** (within free tier)
  - **~$200/mo total, ~$2.00/project**
- **Growth — 1,000 projects/mo, 5,000 active sessions**:
  - AI: 1,000 × $1.20 (cache + cheaper CV tier) = **$1,200**
  - Infra fixed: **$45**
  - Egress: ~150 GB → still within Supabase 250 GB → **$0**
  - **~$1,250/mo total, ~$1.25/project**
- **Scale — 10,000 projects/mo, 50,000 sessions**:
  - AI: 10,000 × $0.80 (negotiated CV pricing + heavy caching + self-hosted parser) = **$8,000**
  - Infra fixed: ~$200 (Supabase Team tier or self-hosted Postgres)
  - Egress: ~1.5 TB → ~$110 over included
  - Self-hosted GPU node for renders/parser: ~$300/mo
  - **~$8,600/mo total, ~$0.86/project**

### Cost-optimization levers

- **Cache aggressively**: hash (questionnaire + parsed-plan + catalog-version); identical hashes reuse design specs — eliminates 60–80% of LLM calls in steady state.
- **Tiered model routing**: GPT-4o-mini ($0.15/1M in, $0.60/1M out) for "refine one room"; full GPT-4o only for initial 3-variant generation. Cuts ongoing AI cost ~70%.
- **Self-host the floor-plan parser** once volume justifies it — biggest single saving (a $200/mo GPU replaces $2,000+ of API calls at 1K projects/mo).
- **Pre-compress GLBs with Draco + KTX2 textures** — 5–10× smaller, directly cuts egress.
- **Free tier in product**: 1 project + 1 design generation free; charge for additional variants, kitchen designer, and PDF/BoM export. Even ₹499 (~$6) for a full design covers ~3× cost.

### Bottom line

A ballpark unit economics target: **build cost ≈ $1–$2 per finished project**, sell at **₹499–₹1,999** (~$6–$24) → comfortable 80%+ gross margin once caching and self-hosted CV are in place.

## Risks & Mitigations

- **Floor-plan parsing accuracy** — mitigate with mandatory user review/correction step + scale calibration tool.
- **Dimension drift across the pipeline** — store everything in integer millimeters; add unit tests for geometry utils.
- **3D performance on mid-range laptops** — Draco-compress GLBs, instance repeated meshes, lazy-load per room, fall back to "lite" lighting.
- **Catalog cold-start** — seed with ~150 hand-picked items spanning 3 styles × 5 categories; expand later.
- **AI cost** — cache LLM design specs per (questionnaire-hash, room-hash); generate only on changes.
- **Vastu correctness** — keep rules in a versioned JSON config reviewed by a domain expert.
