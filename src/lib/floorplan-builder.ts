import { newId } from "./db";
import type { ParsedFloorPlan, ParsedRoom } from "./parsers/types";
import type { Room } from "./types";
import { MM_PER_FOOT, MM_PER_INCH } from "./units";

function toMm(ft: number, inch: number): number {
  return Math.round(ft * MM_PER_FOOT + inch * MM_PER_INCH);
}

// Turn a ParsedFloorPlan (3x3 grid of rooms with dimensions) into Room
// rectangles in mm. Strategy:
//   - Group rooms by gridRow.
//   - For each row, decide column widths from the widest room in that column.
//   - Rooms shorter than the column width are anchored to the left of their cell.
//   - Rows are stacked top-to-bottom with each row height = max depth in row.
// This is intentionally simple: it produces non-overlapping rectangles that the
// user can nudge in the Konva editor. We don't try to match the source plan
// pixel-for-pixel.
export function buildRoomsFromParsed(parsed: ParsedFloorPlan): Room[] {
  const rooms: ParsedRoom[] = parsed.rooms;
  const rows: ParsedRoom[][] = [[], [], []];
  for (const r of rooms) rows[r.gridRow - 1].push(r);

  // Compute column widths per row (3 columns)
  const colWidthsByRow: number[][] = rows.map((row) => {
    const widths = [0, 0, 0];
    for (const r of row) {
      const w = toMm(r.widthFt, r.widthIn);
      widths[r.gridCol - 1] = Math.max(widths[r.gridCol - 1], w);
    }
    return widths;
  });

  // Use the max column width across all rows so rooms align vertically
  const colWidth = [0, 0, 0];
  for (const widths of colWidthsByRow) {
    for (let i = 0; i < 3; i++) {
      colWidth[i] = Math.max(colWidth[i], widths[i]);
    }
  }
  // Fall back: any zero-width column gets the median of the others
  const nonZero = colWidth.filter((w) => w > 0);
  const fallback = nonZero.length
    ? Math.round(nonZero.reduce((a, b) => a + b, 0) / nonZero.length)
    : 3000;
  for (let i = 0; i < 3; i++) if (colWidth[i] === 0) colWidth[i] = fallback;

  // Row heights = max depth in row
  const rowHeights = rows.map((row) =>
    row.length
      ? Math.max(...row.map((r) => toMm(r.depthFt, r.depthIn)))
      : 0,
  );

  // Cumulative offsets for top-left placement
  const colX = [0, colWidth[0], colWidth[0] + colWidth[1]];
  const rowY = [0, rowHeights[0], rowHeights[0] + rowHeights[1]];

  const out: Room[] = [];
  for (const r of rooms) {
    const w = toMm(r.widthFt, r.widthIn);
    const d = toMm(r.depthFt, r.depthIn);
    const x = colX[r.gridCol - 1];
    const y = rowY[r.gridRow - 1];
    out.push({
      id: newId("rm"),
      type: r.type,
      name: r.name,
      polygonMm: [
        { x, y },
        { x: x + w, y },
        { x: x + w, y: y + d },
        { x, y: y + d },
      ],
      ceilingHeightMm: 3000,
    });
  }
  return out;
}
