"use client";

import { useEffect, useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db, newId } from "@/lib/db";
import { CATALOG, findCatalogItem } from "@/lib/catalog";
import { STYLE_PACKS, stylePacksFor } from "@/lib/style-packs";
import {
  defaultRectRoom,
  isValidPlacement,
  layoutRoom,
  snapMm,
} from "@/lib/layout-engine";
import type { CatalogItem, PlacedItem, Room } from "@/lib/types";
import { ROOM_TYPE_LABELS } from "@/lib/types";
import { polygonArea } from "@/lib/geometry";
import { formatArea, formatMm } from "@/lib/units";
import { useUi } from "@/lib/store";
import { Scene3D } from "@/components/scene3d";
import type {
  DesignVariant,
  FloorPlan,
  Project,
} from "@/lib/types";

export function DesignWorkspace({ projectId }: { projectId: string }) {
  const project = useLiveQuery(
    () => db().projects.get(projectId) as Promise<Project | undefined>,
    [projectId],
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
  const variants = useLiveQuery(
    () =>
      db()
        .designVariants.where("projectId")
        .equals(projectId)
        .toArray() as Promise<DesignVariant[]>,
    [projectId],
    [] as DesignVariant[],
  );
  const variant: DesignVariant | undefined = useMemo(
    () =>
      [...variants].sort((a, b) => b.createdAt - a.createdAt)[0],
    [variants],
  );

  const unit = useUi((s) => s.unit);
  const selectedItemId = useUi((s) => s.selectedItemId);
  const setSelectedItemId = useUi((s) => s.setSelectedItemId);

  // If no rooms in floor plan, fall back to a 4 x 5 m demo room so the
  // page is still useful before tracing.
  const rooms: Room[] = useMemo(() => {
    if (floorPlan?.rooms.length) return floorPlan.rooms;
    return [
      defaultRectRoom(4000, 5000, "living", "Demo Living Room"),
      defaultRectRoom(3500, 4000, "master_bedroom", "Demo Bedroom"),
    ];
  }, [floorPlan?.rooms]);

  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  useEffect(() => {
    if (!activeRoomId && rooms[0]) setActiveRoomId(rooms[0].id);
  }, [rooms, activeRoomId]);
  const activeRoom = rooms.find((r) => r.id === activeRoomId) ?? rooms[0];

  const stylePacks = activeRoom ? stylePacksFor(activeRoom.type) : [];
  const [activeStylePackId, setActiveStylePackId] = useState<string>("");
  useEffect(() => {
    if (stylePacks[0] && !stylePacks.find((p) => p.id === activeStylePackId))
      setActiveStylePackId(stylePacks[0].id);
  }, [stylePacks, activeStylePackId]);

  // Local working copy of placed items (room id -> items[])
  const [placed, setPlaced] = useState<Record<string, PlacedItem[]>>({});

  // Hydrate from saved variant once
  useEffect(() => {
    if (!variant) return;
    const map: Record<string, PlacedItem[]> = {};
    for (const it of variant.placedItems) {
      (map[it.roomId] ||= []).push(it);
    }
    setPlaced(map);
  }, [variant?.id]);

  async function persist(next: Record<string, PlacedItem[]>) {
    if (!project) return;
    const all = Object.values(next).flat();
    const v = variant ?? {
      id: newId("dv"),
      projectId,
      name: "Variant 1",
      stylePackId: activeStylePackId,
      placedItems: all,
      createdAt: Date.now(),
    };
    await db().designVariants.put({
      ...v,
      placedItems: all,
      stylePackId: activeStylePackId || v.stylePackId,
    });
    await db().projects.put({ ...project, updatedAt: Date.now() });
  }

  function autoLayout() {
    if (!activeRoom || !activeStylePackId) return;
    const pack = STYLE_PACKS.find((p) => p.id === activeStylePackId);
    if (!pack) return;
    const items = layoutRoom(activeRoom, pack, {
      budgetTier: project?.questionnaire?.budgetTier,
      occupants: project?.questionnaire?.occupants,
    });
    const next = { ...placed, [activeRoom.id]: items };
    setPlaced(next);
    persist(next);
  }

  function clearRoom() {
    if (!activeRoom) return;
    const next = { ...placed, [activeRoom.id]: [] };
    setPlaced(next);
    persist(next);
  }

  function addItem(catalogId: string) {
    if (!activeRoom) return;
    const cat = findCatalogItem(catalogId);
    if (!cat) return;
    const item: PlacedItem = {
      id: newId("pi"),
      catalogId,
      roomId: activeRoom.id,
      positionMm: { x: 1000, y: 1000 },
      rotationDeg: 0,
      color: cat.defaultColor,
      locked: false,
    };
    const next = {
      ...placed,
      [activeRoom.id]: [...(placed[activeRoom.id] ?? []), item],
    };
    setPlaced(next);
    persist(next);
    setSelectedItemId(item.id);
  }

  function moveItem(id: string, x: number, y: number) {
    if (!activeRoom) return;
    const list = placed[activeRoom.id] ?? [];
    const target = list.find((i) => i.id === id);
    if (!target) return;
    const cat = findCatalogItem(target.catalogId);
    if (!cat) return;
    const candidate: PlacedItem = {
      ...target,
      positionMm: { x: snapMm(x), y: snapMm(y) },
    };
    const others = list
      .filter((i) => i.id !== id)
      .map((i) => ({ item: i, cat: findCatalogItem(i.catalogId)! }))
      .filter((o) => o.cat);
    if (!isValidPlacement(candidate, cat, activeRoom, others)) return;
    const next = {
      ...placed,
      [activeRoom.id]: list.map((i) => (i.id === id ? candidate : i)),
    };
    setPlaced(next);
  }

  function commit() {
    persist(placed);
  }

  function rotateSelected() {
    if (!selectedItemId || !activeRoom) return;
    const list = placed[activeRoom.id] ?? [];
    const target = list.find((i) => i.id === selectedItemId);
    if (!target) return;
    const next = {
      ...placed,
      [activeRoom.id]: list.map((i) =>
        i.id === selectedItemId
          ? { ...i, rotationDeg: (i.rotationDeg + 90) % 360 }
          : i,
      ),
    };
    setPlaced(next);
    persist(next);
  }

  function deleteSelected() {
    if (!selectedItemId || !activeRoom) return;
    const next = {
      ...placed,
      [activeRoom.id]: (placed[activeRoom.id] ?? []).filter(
        (i) => i.id !== selectedItemId,
      ),
    };
    setPlaced(next);
    persist(next);
    setSelectedItemId(null);
  }

  function recolorSelected(color: string) {
    if (!selectedItemId || !activeRoom) return;
    const next = {
      ...placed,
      [activeRoom.id]: (placed[activeRoom.id] ?? []).map((i) =>
        i.id === selectedItemId ? { ...i, color } : i,
      ),
    };
    setPlaced(next);
    persist(next);
  }

  if (!project) return <div className="p-6 text-muted">Loading…</div>;

  const items = activeRoom ? placed[activeRoom.id] ?? [] : [];
  const selectedItem = items.find((i) => i.id === selectedItemId) ?? null;
  const selectedCat = selectedItem
    ? findCatalogItem(selectedItem.catalogId)
    : null;

  return (
    <div className="flex flex-1 overflow-hidden">
      <aside className="flex w-72 shrink-0 flex-col gap-3 border-r border-border bg-panel/50 p-3 overflow-y-auto">
        <SidebarSection title="Rooms">
          <ul className="space-y-1 text-xs">
            {rooms.map((r) => (
              <li key={r.id}>
                <button
                  onClick={() => {
                    setActiveRoomId(r.id);
                    setSelectedItemId(null);
                  }}
                  className={`flex w-full items-center justify-between rounded-md border px-2 py-1.5 text-left ${
                    activeRoom?.id === r.id
                      ? "border-accent bg-panel2"
                      : "border-border bg-panel hover:bg-panel2"
                  }`}
                >
                  <div>
                    <div className="font-medium text-text">{r.name}</div>
                    <div className="text-muted">
                      {ROOM_TYPE_LABELS[r.type]} ·{" "}
                      {formatArea(polygonArea(r.polygonMm), unit)}
                    </div>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </SidebarSection>

        <SidebarSection title="Style pack">
          <select
            className="input"
            value={activeStylePackId}
            onChange={(e) => setActiveStylePackId(e.target.value)}
          >
            {stylePacks.length ? (
              stylePacks.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))
            ) : (
              <option value="">No packs for this room type yet</option>
            )}
          </select>
          <div className="mt-2 flex gap-2">
            <button
              onClick={autoLayout}
              disabled={!activeStylePackId}
              className="btn-primary flex-1 text-xs"
            >
              Auto-layout
            </button>
            <button onClick={clearRoom} className="btn flex-1 text-xs">
              Clear
            </button>
          </div>
          <div className="mt-2 text-[11px] text-muted">
            Auto-layout uses the rule-based engine: longest-wall placement,
            clearance gaps, no overlaps, items kept inside the room polygon.
          </div>
        </SidebarSection>

        <SidebarSection title="Add a single item">
          <select
            className="input"
            onChange={(e) => {
              if (e.target.value) addItem(e.target.value);
              e.currentTarget.value = "";
            }}
            defaultValue=""
          >
            <option value="" disabled>
              Choose from catalog…
            </option>
            {CATALOG.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} · {formatMm(c.widthMm, unit)}
              </option>
            ))}
          </select>
        </SidebarSection>

        {selectedItem && selectedCat ? (
          <SidebarSection title="Selected item">
            <div className="text-xs">
              <div className="font-medium text-text">{selectedCat.name}</div>
              <div className="text-muted">
                {selectedCat.brand ? `${selectedCat.brand} · ` : ""}
                {formatMm(selectedCat.widthMm, unit)} ×{" "}
                {formatMm(selectedCat.depthMm, unit)} ×{" "}
                {formatMm(selectedCat.heightMm, unit)}
              </div>
              <div className="mt-1 text-muted">
                ₹{selectedCat.priceInr.toLocaleString("en-IN")}
              </div>
              <div className="mt-3 label">Color</div>
              <div className="flex flex-wrap gap-1">
                {(selectedCat.colorOptions.length
                  ? selectedCat.colorOptions
                  : [selectedCat.defaultColor]
                ).map((c) => (
                  <button
                    key={c}
                    onClick={() => recolorSelected(c)}
                    className={`h-6 w-6 rounded border-2 ${
                      selectedItem.color === c
                        ? "border-accent"
                        : "border-border"
                    }`}
                    style={{ background: c }}
                    title={c}
                  />
                ))}
              </div>
              <div className="mt-3 flex gap-2">
                <button onClick={rotateSelected} className="btn flex-1">
                  Rotate 90°
                </button>
                <button onClick={deleteSelected} className="btn flex-1 text-danger">
                  Delete
                </button>
              </div>
            </div>
          </SidebarSection>
        ) : (
          <SidebarSection title="Tip">
            <div className="text-xs text-muted">
              Click any item in the 3D scene to select it. Drag to move
              (snaps to 50 mm grid, blocked if it overlaps something or
              exits the room).
            </div>
          </SidebarSection>
        )}

        <SidebarSection title="Bill of Materials">
          <BomList placed={placed} />
        </SidebarSection>
      </aside>

      {/* 3D viewport */}
      <div className="relative flex-1 bg-[#0e1116]">
        {activeRoom ? (
          <Scene3D
            room={activeRoom}
            items={items
              .map((i) => ({ item: i, cat: findCatalogItem(i.catalogId) }))
              .filter((x): x is { item: PlacedItem; cat: CatalogItem } =>
                Boolean(x.cat),
              )}
            selectedId={selectedItemId}
            onSelect={(id) => setSelectedItemId(id)}
            onMove={(id, x, y) => moveItem(id, x, y)}
            onMoveEnd={() => commit()}
          />
        ) : null}
      </div>
    </div>
  );
}

function SidebarSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-md border border-border bg-panel p-3">
      <div className="label">{title}</div>
      {children}
    </div>
  );
}

function BomList({
  placed,
}: {
  placed: Record<string, PlacedItem[]>;
}) {
  const all = Object.values(placed).flat();
  const counts = new Map<string, { cat: CatalogItem; qty: number }>();
  for (const i of all) {
    const cat = findCatalogItem(i.catalogId);
    if (!cat) continue;
    const cur = counts.get(cat.id);
    counts.set(cat.id, { cat, qty: (cur?.qty ?? 0) + 1 });
  }
  const list = [...counts.values()];
  const total = list.reduce((s, x) => s + x.cat.priceInr * x.qty, 0);
  if (!list.length) {
    return (
      <div className="text-[11px] text-muted">No items placed yet.</div>
    );
  }
  return (
    <div className="text-xs">
      <ul className="space-y-1">
        {list.map(({ cat, qty }) => (
          <li
            key={cat.id}
            className="flex items-center justify-between border-b border-border/60 py-1"
          >
            <div>
              <div className="text-text">{cat.name}</div>
              <div className="text-muted">
                ×{qty} · ₹{cat.priceInr.toLocaleString("en-IN")} ea
              </div>
            </div>
            <div className="font-medium">
              ₹{(cat.priceInr * qty).toLocaleString("en-IN")}
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-2 flex items-center justify-between border-t border-border pt-2 font-medium">
        <span>Total</span>
        <span>₹{total.toLocaleString("en-IN")}</span>
      </div>
    </div>
  );
}
