import { z } from "zod";
import { RoomType } from "@/lib/types";

// What the LLM returns: room labels + printed dimensions + 3x3 grid hint.
// Geometry (polygons in mm) is built deterministically from this.
export const ParsedRoom = z.object({
  name: z.string(),
  type: RoomType,
  widthFt: z.number().int().nonnegative(),
  widthIn: z.number().int().min(0).max(11).default(0),
  depthFt: z.number().int().nonnegative(),
  depthIn: z.number().int().min(0).max(11).default(0),
  gridRow: z.number().int().min(1).max(3),
  gridCol: z.number().int().min(1).max(3),
  notes: z.string().optional(),
});
export type ParsedRoom = z.infer<typeof ParsedRoom>;

export const ParsedFloorPlan = z.object({
  rooms: z.array(ParsedRoom).min(1),
  facing: z
    .enum(["N", "NE", "E", "SE", "S", "SW", "W", "NW", "unknown"])
    .default("unknown"),
  apartmentLabel: z.string().optional(),
  confidence: z.number().min(0).max(1).default(0.7),
  notes: z.string().optional(),
});
export type ParsedFloorPlan = z.infer<typeof ParsedFloorPlan>;

export type ParserProviderId = "openai" | "anthropic" | "gemini";

export type ParseInput = {
  imageBase64: string;
  mimeType: string;
};

export interface FloorPlanParser {
  id: ParserProviderId;
  parse(input: ParseInput): Promise<ParsedFloorPlan>;
}

// Prompt shared by every provider so quality stays comparable.
export const SYSTEM_PROMPT = `You analyze Indian apartment floor plan images and extract every room.

Indian / Bangalore floor plans almost always print:
- A short label inside each room ("BEDROOM-02", "M.BEDROOM-01", "LIVING/DINING", "KITCHEN", "TOILET", "BALCONY", "UTILITY", "POOJA").
- The room's interior dimensions in feet and inches as "10'0\\" X 14'6\\"" (width x depth).
- A compass arrow or "EAST ENTRY" / "NORTH" annotation somewhere on the page.

Read the labels and dimensions exactly as printed. Do not invent rooms.

Map labels to types:
- "M.BEDROOM" / "MASTER BEDROOM" -> master_bedroom
- "BEDROOM" -> bedroom
- "KIDS" -> kids_room
- "LIVING" or "DRAWING" or "HALL" -> living
- "DINING" -> dining (use "living" only if living/dining is one combined room)
- "KITCHEN" -> kitchen
- "TOILET" / "BATH" / "WC" / "POWDER" -> bathroom
- "BALCONY" / "DECK" -> balcony
- "UTILITY" / "WASH" -> utility
- "POOJA" / "PRAYER" -> pooja
- "STUDY" -> study
- "FOYER" / "ENTRANCE" -> foyer
- everything else -> other

For each room ALSO classify it into a 3x3 grid (gridRow 1=top..3=bottom, gridCol 1=left..3=right) based on its visible position on the plan. This is a hint, not a guarantee — the user reviews and adjusts.

Always include EVERY visible room (yes, all toilets, the balcony, the utility, etc.).
Dimensions: parse "10'0\\" X 14'6\\"" as widthFt=10, widthIn=0, depthFt=14, depthIn=6.
Set facing based on any compass / "EAST ENTRY" annotation, or "unknown".`;
