import { z } from "zod";

export const Point2D = z.object({ x: z.number(), y: z.number() });
export type Point2D = z.infer<typeof Point2D>;

export const RoomType = z.enum([
  "living",
  "dining",
  "kitchen",
  "master_bedroom",
  "bedroom",
  "kids_room",
  "bathroom",
  "balcony",
  "utility",
  "pooja",
  "study",
  "foyer",
  "other",
]);
export type RoomType = z.infer<typeof RoomType>;

export const ROOM_TYPE_LABELS: Record<RoomType, string> = {
  living: "Living Room",
  dining: "Dining",
  kitchen: "Kitchen",
  master_bedroom: "Master Bedroom",
  bedroom: "Bedroom",
  kids_room: "Kids Room",
  bathroom: "Bathroom",
  balcony: "Balcony",
  utility: "Utility",
  pooja: "Pooja",
  study: "Study",
  foyer: "Foyer",
  other: "Other",
};

export const Wall = z.object({
  id: z.string(),
  a: Point2D,
  b: Point2D,
  thicknessMm: z.number().positive().default(115),
});
export type Wall = z.infer<typeof Wall>;

export const Opening = z.object({
  id: z.string(),
  wallId: z.string(),
  kind: z.enum(["door", "window"]),
  positionMm: z.number(),
  widthMm: z.number().positive(),
  heightMm: z.number().positive().default(2100),
  sillMm: z.number().nonnegative().default(0),
});
export type Opening = z.infer<typeof Opening>;

export const Room = z.object({
  id: z.string(),
  type: RoomType,
  name: z.string(),
  polygonMm: z.array(Point2D).min(3),
  ceilingHeightMm: z.number().positive().default(3000),
});
export type Room = z.infer<typeof Room>;

export const FloorPlan = z.object({
  id: z.string(),
  imageDataUrl: z.string().optional(),
  scaleMmPerPx: z.number().positive().default(20),
  walls: z.array(Wall).default([]),
  openings: z.array(Opening).default([]),
  rooms: z.array(Room).default([]),
  updatedAt: z.number(),
});
export type FloorPlan = z.infer<typeof FloorPlan>;

export const ApartmentQuestionnaire = z
  .object({
    bhk: z.enum(["1", "1.5", "2", "2.5", "3", "3.5", "4", "4+"]),
    carpetAreaSqft: z.number().positive(),
    builtUpAreaSqft: z.number().positive().optional(),
    facing: z.enum(["N", "NE", "E", "SE", "S", "SW", "W", "NW"]),
    vastuPreference: z.enum(["none", "soft", "strict"]).default("soft"),
    floorNumber: z.number().int().nonnegative().optional(),
    ceilingHeightMm: z.number().positive().default(3000),
    occupants: z.number().int().positive().default(2),
    hasPets: z.boolean().default(false),
    workFromHome: z.boolean().default(true),
    storagePriority: z.enum(["low", "medium", "high"]).default("medium"),
    budgetTier: z.enum(["under5L", "5to10L", "10to20L", "20Lplus"]),
    timeline: z.enum(["1mo", "2mo", "3moPlus"]).default("2mo"),
    ownership: z.enum(["owned", "rented"]).default("owned"),
    style: z.enum([
      "modern",
      "contemporary",
      "minimalist",
      "scandinavian",
      "indian_contemporary",
      "traditional_south_indian",
      "industrial",
      "boho",
      "midcentury",
    ]),
    brandPrefs: z.array(z.string()).default([]),
    needPoojaRoom: z.boolean().default(false),
    needMosquitoMesh: z.boolean().default(true),
    existingFalseCeiling: z.boolean().default(false),
    existingModularKitchen: z.boolean().default(false),
    wallConstruction: z
      .enum(["RCC", "AAC", "red_brick", "unknown"])
      .default("AAC"),
  })
  .partial({
    builtUpAreaSqft: true,
    floorNumber: true,
  });
export type ApartmentQuestionnaire = z.infer<typeof ApartmentQuestionnaire>;

export const CatalogItemCategory = z.enum([
  "sofa",
  "armchair",
  "coffee_table",
  "side_table",
  "tv_unit",
  "dining_table",
  "dining_chair",
  "bed",
  "wardrobe",
  "study_desk",
  "office_chair",
  "bookshelf",
  "rug",
  "lamp",
  "planter",
  "kitchen_base",
  "kitchen_wall",
  "kitchen_tall",
  "fridge",
  "hob",
  "chimney",
  "other",
]);
export type CatalogItemCategory = z.infer<typeof CatalogItemCategory>;

export const CatalogItem = z.object({
  id: z.string(),
  name: z.string(),
  category: CatalogItemCategory,
  brand: z.string().optional(),
  styleTags: z.array(z.string()).default([]),
  widthMm: z.number().positive(),
  depthMm: z.number().positive(),
  heightMm: z.number().positive(),
  priceInr: z.number().nonnegative().default(0),
  defaultColor: z.string().default("#9aa3b2"),
  colorOptions: z.array(z.string()).default([]),
  glbUrl: z.string().optional(),
  description: z.string().optional(),
});
export type CatalogItem = z.infer<typeof CatalogItem>;

export const PlacedItem = z.object({
  id: z.string(),
  catalogId: z.string(),
  roomId: z.string(),
  positionMm: z.object({ x: z.number(), y: z.number() }),
  rotationDeg: z.number().default(0),
  color: z.string().optional(),
  locked: z.boolean().default(false),
});
export type PlacedItem = z.infer<typeof PlacedItem>;

export const StylePackItem = z.object({
  category: CatalogItemCategory,
  required: z.boolean().default(false),
  qty: z.number().int().positive().default(1),
  preferredWall: z
    .enum(["longest", "opposite_door", "any", "window", "shortest"])
    .default("any"),
  minWidthMm: z.number().positive().optional(),
  styleTags: z.array(z.string()).default([]),
});
export type StylePackItem = z.infer<typeof StylePackItem>;

export const StylePack = z.object({
  id: z.string(),
  name: z.string(),
  roomType: RoomType,
  style: z.string(),
  palette: z.array(z.string()).min(2),
  items: z.array(StylePackItem).min(1),
});
export type StylePack = z.infer<typeof StylePack>;

export const DesignVariant = z.object({
  id: z.string(),
  projectId: z.string(),
  name: z.string(),
  stylePackId: z.string(),
  placedItems: z.array(PlacedItem).default([]),
  createdAt: z.number(),
});
export type DesignVariant = z.infer<typeof DesignVariant>;

export const Project = z.object({
  id: z.string(),
  name: z.string(),
  city: z.string().default("Bangalore"),
  createdAt: z.number(),
  updatedAt: z.number(),
  floorPlanId: z.string().optional(),
  questionnaire: ApartmentQuestionnaire.optional(),
});
export type Project = z.infer<typeof Project>;
