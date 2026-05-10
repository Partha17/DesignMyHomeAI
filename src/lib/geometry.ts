import type { Point2D, Room } from "./types";

export type Segment = { a: Point2D; b: Point2D };

export function distance(a: Point2D, b: Point2D): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function polygonArea(poly: Point2D[]): number {
  let s = 0;
  for (let i = 0; i < poly.length; i++) {
    const j = (i + 1) % poly.length;
    s += poly[i].x * poly[j].y - poly[j].x * poly[i].y;
  }
  return Math.abs(s) / 2;
}

export function polygonCentroid(poly: Point2D[]): Point2D {
  let cx = 0;
  let cy = 0;
  let a = 0;
  for (let i = 0; i < poly.length; i++) {
    const j = (i + 1) % poly.length;
    const cross = poly[i].x * poly[j].y - poly[j].x * poly[i].y;
    cx += (poly[i].x + poly[j].x) * cross;
    cy += (poly[i].y + poly[j].y) * cross;
    a += cross;
  }
  a *= 0.5;
  if (a === 0) {
    const sum = poly.reduce(
      (acc, p) => ({ x: acc.x + p.x, y: acc.y + p.y }),
      { x: 0, y: 0 },
    );
    return { x: sum.x / poly.length, y: sum.y / poly.length };
  }
  cx /= 6 * a;
  cy /= 6 * a;
  return { x: cx, y: cy };
}

export function polygonSegments(poly: Point2D[]): Segment[] {
  const out: Segment[] = [];
  for (let i = 0; i < poly.length; i++) {
    out.push({ a: poly[i], b: poly[(i + 1) % poly.length] });
  }
  return out;
}

export function segmentLength(s: Segment): number {
  return distance(s.a, s.b);
}

export function pointInPolygon(p: Point2D, poly: Point2D[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect =
      yi > p.y !== yj > p.y &&
      p.x < ((xj - xi) * (p.y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

// Axis-aligned room bounding box (mm)
export function roomAabb(room: Room) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of room.polygonMm) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return { minX, minY, maxX, maxY, w: maxX - minX, h: maxY - minY };
}

// Sort polygon segments by length descending. "Longest wall" rules use this.
export function sortedWalls(room: Room): Segment[] {
  return polygonSegments(room.polygonMm).sort(
    (a, b) => segmentLength(b) - segmentLength(a),
  );
}

export function segmentMidpoint(s: Segment): Point2D {
  return { x: (s.a.x + s.b.x) / 2, y: (s.a.y + s.b.y) / 2 };
}

export function segmentAngleDeg(s: Segment): number {
  return (Math.atan2(s.b.y - s.a.y, s.b.x - s.a.x) * 180) / Math.PI;
}

// Inward normal pointing into polygon centroid from a wall segment.
export function inwardNormal(s: Segment, centroid: Point2D): Point2D {
  const dx = s.b.x - s.a.x;
  const dy = s.b.y - s.a.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const mid = segmentMidpoint(s);
  const toCentroid = { x: centroid.x - mid.x, y: centroid.y - mid.y };
  const dot = nx * toCentroid.x + ny * toCentroid.y;
  const sign = dot >= 0 ? 1 : -1;
  return { x: nx * sign, y: ny * sign };
}

export type Aabb = {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
};

export function aabbOverlap(a: Aabb, b: Aabb, paddingMm = 0): boolean {
  return !(
    a.maxX + paddingMm <= b.minX ||
    b.maxX + paddingMm <= a.minX ||
    a.maxY + paddingMm <= b.minY ||
    b.maxY + paddingMm <= a.minY
  );
}

// Rotate a footprint (w x d) by deg around its centre and return AABB at (cx, cy).
export function placedAabb(
  cx: number,
  cy: number,
  w: number,
  d: number,
  rotationDeg: number,
): Aabb {
  const rad = (rotationDeg * Math.PI) / 180;
  const cos = Math.abs(Math.cos(rad));
  const sin = Math.abs(Math.sin(rad));
  const ew = (w * cos + d * sin) / 2;
  const eh = (w * sin + d * cos) / 2;
  return { minX: cx - ew, minY: cy - eh, maxX: cx + ew, maxY: cy + eh };
}

export function aabbInsidePolygon(aabb: Aabb, poly: Point2D[]): boolean {
  const corners: Point2D[] = [
    { x: aabb.minX, y: aabb.minY },
    { x: aabb.maxX, y: aabb.minY },
    { x: aabb.maxX, y: aabb.maxY },
    { x: aabb.minX, y: aabb.maxY },
  ];
  return corners.every((c) => pointInPolygon(c, poly));
}
