import type { StylePack } from "./types";

export const STYLE_PACKS: StylePack[] = [
  {
    id: "living-modern",
    name: "Modern Living",
    roomType: "living",
    style: "modern",
    palette: ["#0e1116", "#5b6b7d", "#c2a17a", "#e6dfd2"],
    items: [
      {
        category: "sofa",
        required: true,
        qty: 1,
        preferredWall: "longest",
        styleTags: ["modern", "contemporary"],
      },
      {
        category: "tv_unit",
        required: true,
        qty: 1,
        preferredWall: "opposite_door",
        styleTags: ["modern", "contemporary"],
      },
      {
        category: "coffee_table",
        required: true,
        qty: 1,
        preferredWall: "any",
        styleTags: ["modern", "scandinavian"],
      },
      {
        category: "armchair",
        required: false,
        qty: 1,
        preferredWall: "any",
        styleTags: ["modern", "scandinavian"],
      },
      {
        category: "side_table",
        required: false,
        qty: 1,
        preferredWall: "any",
        styleTags: ["modern", "scandinavian"],
      },
      {
        category: "rug",
        required: false,
        qty: 1,
        preferredWall: "any",
        styleTags: ["modern", "boho"],
      },
    ],
  },
  {
    id: "bedroom-scandi",
    name: "Scandi Bedroom",
    roomType: "master_bedroom",
    style: "scandinavian",
    palette: ["#f5f1ea", "#d8c9b6", "#3a3a3a", "#b08a5c"],
    items: [
      {
        category: "bed",
        required: true,
        qty: 1,
        preferredWall: "longest",
        styleTags: ["scandinavian", "modern"],
      },
      {
        category: "wardrobe",
        required: true,
        qty: 1,
        preferredWall: "opposite_door",
        styleTags: ["modern", "contemporary"],
      },
      {
        category: "side_table",
        required: false,
        qty: 2,
        preferredWall: "any",
        styleTags: ["scandinavian", "modern"],
      },
      {
        category: "study_desk",
        required: false,
        qty: 1,
        preferredWall: "window",
        styleTags: ["scandinavian", "minimalist"],
      },
      {
        category: "office_chair",
        required: false,
        qty: 1,
        preferredWall: "any",
        styleTags: ["modern"],
      },
    ],
  },
  {
    id: "dining-modern",
    name: "Modern Dining",
    roomType: "dining",
    style: "modern",
    palette: ["#0e1116", "#b08a5c", "#e6dfd2"],
    items: [
      {
        category: "dining_table",
        required: true,
        qty: 1,
        preferredWall: "any",
        styleTags: ["modern"],
      },
      {
        category: "dining_chair",
        required: true,
        qty: 6,
        preferredWall: "any",
        styleTags: ["modern"],
      },
    ],
  },
];

export function findStylePack(id: string): StylePack | undefined {
  return STYLE_PACKS.find((p) => p.id === id);
}

export function stylePacksFor(
  roomType: string,
  style?: string,
): StylePack[] {
  return STYLE_PACKS.filter(
    (p) => p.roomType === roomType && (!style || p.style === style),
  );
}
