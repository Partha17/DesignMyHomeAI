import {
  type FloorPlanParser,
  type ParseInput,
  ParsedFloorPlan,
  SYSTEM_PROMPT,
} from "./types";

const ROOM_TYPES = [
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
];
const FACINGS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW", "unknown"];

// Gemini "responseSchema" uses an OpenAPI-flavoured subset.
const RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    apartmentLabel: { type: "STRING" },
    facing: { type: "STRING", enum: FACINGS },
    confidence: { type: "NUMBER" },
    notes: { type: "STRING" },
    rooms: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          name: { type: "STRING" },
          type: { type: "STRING", enum: ROOM_TYPES },
          widthFt: { type: "INTEGER" },
          widthIn: { type: "INTEGER" },
          depthFt: { type: "INTEGER" },
          depthIn: { type: "INTEGER" },
          gridRow: { type: "INTEGER" },
          gridCol: { type: "INTEGER" },
          notes: { type: "STRING" },
        },
        required: [
          "name",
          "type",
          "widthFt",
          "widthIn",
          "depthFt",
          "depthIn",
          "gridRow",
          "gridCol",
        ],
      },
    },
  },
  required: ["facing", "confidence", "rooms"],
};

export const geminiParser: FloorPlanParser = {
  id: "gemini",
  async parse({ imageBase64, mimeType }: ParseInput) {
    const apiKey = process.env.GOOGLE_API_KEY;
    if (!apiKey) throw new Error("GOOGLE_API_KEY is not set");
    const model = process.env.GEMINI_MODEL ?? "gemini-2.5-pro";

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: [
          {
            role: "user",
            parts: [
              {
                text: "Parse this floor plan. Return JSON matching the schema.",
              },
              {
                inlineData: { mimeType, data: imageBase64 },
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: "application/json",
          responseSchema: RESPONSE_SCHEMA,
        },
      }),
    });

    if (!res.ok) {
      const txt = await res.text();
      throw new Error(`Gemini ${res.status}: ${txt.slice(0, 500)}`);
    }
    const json = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const text =
      json.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    if (!text) throw new Error("Gemini returned no text");
    const parsed = JSON.parse(text);
    return ParsedFloorPlan.parse(parsed);
  },
};
