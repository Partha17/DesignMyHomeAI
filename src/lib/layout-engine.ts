import { CATALOG } from "./catalog";
import {
  type Aabb,
  aabbInsidePolygon,
  aabbOverlap,
  inwardNormal,
  placedAabb,
  polygonCentroid,
  segmentAngleDeg,
  segmentLength,
  segmentMidpoint,
  sortedWalls,
} from "./geometry";
import { newId } from "./db";
import type {
  CatalogItem,
  PlacedItem,
  Room,
  StylePack,
  StylePackItem,
} from "./types";

const CLEARANCE_MM = 200; // breathing room between items

function pickCatalogItem(
  spec: StylePackItem,
  budgetTier: string | undefined,
): CatalogItem | undefined {
  const candidates = CATALOG.filter((c) => c.category === spec.category);
  if (!candidates.length) return undefined;

  const scored = candidates
    .map((c) => {
      let score = 0;
      for (const tag of spec.styleTags ?? []) {
        if (c.styleTags.includes(tag)) score += 5;
      }
      if (spec.minWidthMm && c.widthMm >= spec.minWidthMm) score += 2;
      // Cheap budget bias if requested
      if (budgetTier === "under5L") score -= c.priceInr / 50000;
      return { c, score };
    })
    .sort((a, b) => b.score - a.score);

  return scored[0]?.c;
}

export type LayoutOptions = {
  budgetTier?: string;
  occupants?: number;
};

// Greedy, deterministic layout. Walks style-pack items in order,
// places each one against the preferred wall while respecting:
//   - no overlap with existing items (+ clearance)
//   - footprint must stay inside the room polygon
// Items that can't be placed are skipped (no crash, just omitted).
export function layoutRoom(
  room: Room,
  pack: StylePack,
  opts: LayoutOptions = {},
): PlacedItem[] {
  const placed: { item: PlacedItem; aabb: Aabb }[] = [];
  const walls = sortedWalls(room);
  const centroid = polygonCentroid(room.polygonMm);

  for (const spec of pack.items) {
    for (let q = 0; q < spec.qty; q++) {
      const cat = pickCatalogItem(spec, opts.budgetTier);
      if (!cat) continue;

      const wallOrder = chooseWallOrder(walls, spec.preferredWall);
      let placedOk: PlacedItem | null = null;

      for (const wall of wallOrder) {
        const wallLen = segmentLength(wall);
        if (wallLen < cat.widthMm + 100) continue;

        const wallAngle = segmentAngleDeg(wall);
        const itemAngle = (wallAngle + 360) % 360;
        const inward = inwardNormal(wall, centroid);

        // Slide the item along the wall in 100 mm steps, biased by quantity index
        const offsets: number[] = [];
        const margin = cat.widthMm / 2 + 50;
        for (let t = margin; t <= wallLen - margin; t += 200) {
          offsets.push(t);
        }
        // For multi-qty items, stagger so q=0 -> earliest offset, q=1 -> later, etc.
        if (q > 0) offsets.reverse();

        for (const offset of offsets) {
          const along = {
            x:
              wall.a.x + ((wall.b.x - wall.a.x) * offset) / wallLen,
            y:
              wall.a.y + ((wall.b.y - wall.a.y) * offset) / wallLen,
          };
          // Push centre inward by half-depth + 25mm so back is flush to wall
          const depthOffset = cat.depthMm / 2 + 25;
          const cx = along.x + inward.x * depthOffset;
          const cy = along.y + inward.y * depthOffset;
          const aabb = placedAabb(
            cx,
            cy,
            cat.widthMm,
            cat.depthMm,
            itemAngle,
          );
          if (!aabbInsidePolygon(aabb, room.polygonMm)) continue;
          if (
            placed.some((p) => aabbOverlap(p.aabb, aabb, CLEARANCE_MM))
          )
            continue;

          placedOk = {
            id: newId("pi"),
            catalogId: cat.id,
            roomId: room.id,
            positionMm: { x: cx, y: cy },
            rotationDeg: itemAngle,
            color: cat.defaultColor,
            locked: false,
          };
          placed.push({ item: placedOk, aabb });
          break;
        }
        if (placedOk) break;
      }

      // Loose-placement fallback for non-required items: try room centre
      if (!placedOk && !spec.required) {
        const aabb = placedAabb(
          centroid.x,
          centroid.y,
          cat.widthMm,
          cat.depthMm,
          0,
        );
        if (
          aabbInsidePolygon(aabb, room.polygonMm) &&
          !placed.some((p) => aabbOverlap(p.aabb, aabb, CLEARANCE_MM))
        ) {
          placed.push({
            item: {
              id: newId("pi"),
              catalogId: cat.id,
              roomId: room.id,
              positionMm: { x: centroid.x, y: centroid.y },
              rotationDeg: 0,
              color: cat.defaultColor,
              locked: false,
            },
            aabb,
          });
        }
      }
    }
  }

  return placed.map((p) => p.item);
}

function chooseWallOrder(
  walls: ReturnType<typeof sortedWalls>,
  pref: StylePackItem["preferredWall"],
): typeof walls {
  switch (pref) {
    case "longest":
      return walls;
    case "shortest":
      return [...walls].reverse();
    case "opposite_door":
      // No door data yet -> opposite to longest, i.e. second-longest, then rest
      return walls.length > 1 ? [walls[1], ...walls.slice(2), walls[0]] : walls;
    case "window":
    case "any":
    default:
      return walls;
  }
}

// Placement validation used by the 3D editor when a user drags an item.
export function isValidPlacement(
  candidate: PlacedItem,
  cat: CatalogItem,
  room: Room,
  others: { item: PlacedItem; cat: CatalogItem }[],
): boolean {
  const aabb = placedAabb(
    candidate.positionMm.x,
    candidate.positionMm.y,
    cat.widthMm,
    cat.depthMm,
    candidate.rotationDeg,
  );
  if (!aabbInsidePolygon(aabb, room.polygonMm)) return false;
  for (const o of others) {
    if (o.item.id === candidate.id) continue;
    const other = placedAabb(
      o.item.positionMm.x,
      o.item.positionMm.y,
      o.cat.widthMm,
      o.cat.depthMm,
      o.item.rotationDeg,
    );
    if (aabbOverlap(other, aabb, CLEARANCE_MM)) return false;
  }
  return true;
}

export function snapMm(value: number, step = 50): number {
  return Math.round(value / step) * step;
}

// Convenience: a default rectangular room when user hasn't traced one yet.
export function defaultRectRoom(
  widthMm: number,
  depthMm: number,
  type: Room["type"] = "living",
  name = "Living Room",
): Room {
  return {
    id: newId("rm"),
    type,
    name,
    polygonMm: [
      { x: 0, y: 0 },
      { x: widthMm, y: 0 },
      { x: widthMm, y: depthMm },
      { x: 0, y: depthMm },
    ],
    ceilingHeightMm: 3000,
  };
}

const placeholder = { layoutRoom, isValidPlacement };
export default placeholder;
