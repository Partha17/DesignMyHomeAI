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

// Anthropic enforces JSON via a tool definition with strict input schema.
const TOOL = {
  name: "return_parsed_floor_plan",
  description:
    "Return the parsed floor plan with every visible room and the apartment facing.",
  input_schema: {
    type: "object",
    additionalProperties: false,
    required: ["apartmentLabel", "facing", "confidence", "rooms"],
    properties: {
      apartmentLabel: { type: "string" },
      facing: { type: "string", enum: FACINGS },
      confidence: { type: "number", minimum: 0, maximum: 1 },
      notes: { type: "string" },
      rooms: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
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
          properties: {
            name: { type: "string" },
            type: { type: "string", enum: ROOM_TYPES },
            widthFt: { type: "integer", minimum: 0 },
            widthIn: { type: "integer", minimum: 0, maximum: 11 },
            depthFt: { type: "integer", minimum: 0 },
            depthIn: { type: "integer", minimum: 0, maximum: 11 },
            gridRow: { type: "integer", minimum: 1, maximum: 3 },
            gridCol: { type: "integer", minimum: 1, maximum: 3 },
            notes: { type: "string" },
          },
        },
      },
    },
  },
};

export const anthropicParser: FloorPlanParser = {
  id: "anthropic",
  async parse({ imageBase64, mimeType }: ParseInput) {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) throw new Error("ANTHROPIC_API_KEY is not set");
    const model = process.env.ANTHROPIC_MODEL ?? "claude-sonnet-4-5";

    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model,
        max_tokens: 4096,
        temperature: 0.1,
        system: SYSTEM_PROMPT,
        tools: [TOOL],
        tool_choice: { type: "tool", name: TOOL.name },
        messages: [
          {
            role: "user",
            content: [
              {
                type: "image",
                source: {
                  type: "base64",
                  media_type: mimeType,
                  data: imageBase64,
                },
              },
              {
                type: "text",
                text: "Parse this floor plan and call return_parsed_floor_plan.",
              },
            ],
          },
        ],
      }),
    });

    if (!res.ok) {
      const txt = await res.text();
      throw new Error(`Anthropic ${res.status}: ${txt.slice(0, 500)}`);
    }
    const json = (await res.json()) as {
      content?: { type?: string; input?: unknown }[];
    };
    const toolUse = json.content?.find((c) => c?.type === "tool_use");
    if (!toolUse?.input) throw new Error("Anthropic returned no tool_use");
    return ParsedFloorPlan.parse(toolUse.input);
  },
};
