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
] as const;

const FACINGS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW", "unknown"] as const;

// JSON schema mirrored from ParsedFloorPlan zod schema. OpenAI Structured
// Outputs requires every property in `required` and `additionalProperties: false`.
const JSON_SCHEMA = {
  name: "ParsedFloorPlan",
  strict: true,
  schema: {
    type: "object",
    additionalProperties: false,
    properties: {
      apartmentLabel: { type: ["string", "null"] },
      facing: { type: "string", enum: FACINGS as readonly string[] },
      confidence: { type: "number", minimum: 0, maximum: 1 },
      notes: { type: ["string", "null"] },
      rooms: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          properties: {
            name: { type: "string" },
            type: { type: "string", enum: ROOM_TYPES as readonly string[] },
            widthFt: { type: "integer", minimum: 0 },
            widthIn: { type: "integer", minimum: 0, maximum: 11 },
            depthFt: { type: "integer", minimum: 0 },
            depthIn: { type: "integer", minimum: 0, maximum: 11 },
            gridRow: { type: "integer", minimum: 1, maximum: 3 },
            gridCol: { type: "integer", minimum: 1, maximum: 3 },
            notes: { type: ["string", "null"] },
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
            "notes",
          ],
        },
      },
    },
    required: ["apartmentLabel", "facing", "confidence", "notes", "rooms"],
  },
} as const;

export const openaiParser: FloorPlanParser = {
  id: "openai",
  async parse({ imageBase64, mimeType }: ParseInput) {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) throw new Error("OPENAI_API_KEY is not set");
    const model = process.env.OPENAI_MODEL ?? "gpt-4o-2024-08-06";

    const dataUrl = `data:${mimeType};base64,${imageBase64}`;

    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        response_format: {
          type: "json_schema",
          json_schema: JSON_SCHEMA,
        },
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          {
            role: "user",
            content: [
              {
                type: "text",
                text: "Parse this floor plan and return the JSON.",
              },
              { type: "image_url", image_url: { url: dataUrl } },
            ],
          },
        ],
        temperature: 0.1,
      }),
    });

    if (!res.ok) {
      const txt = await res.text();
      throw new Error(`OpenAI ${res.status}: ${txt.slice(0, 500)}`);
    }
    const json = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const content = json.choices?.[0]?.message?.content;
    if (!content) throw new Error("OpenAI returned no content");
    const parsed = JSON.parse(content);
    return ParsedFloorPlan.parse(parsed);
  },
};
