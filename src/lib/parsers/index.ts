import { anthropicParser } from "./anthropic";
import { geminiParser } from "./gemini";
import { openaiParser } from "./openai";
import type { FloorPlanParser, ParserProviderId } from "./types";

export * from "./types";

const REGISTRY: Record<ParserProviderId, FloorPlanParser> = {
  openai: openaiParser,
  anthropic: anthropicParser,
  gemini: geminiParser,
};

// Resolves which parser to use, in priority order:
//   1. Explicit FLOORPLAN_PARSER env var ("openai" | "anthropic" | "gemini")
//   2. First provider with a configured API key
export function getParser(): FloorPlanParser {
  const explicit = process.env.FLOORPLAN_PARSER as
    | ParserProviderId
    | undefined;
  if (explicit && REGISTRY[explicit]) return REGISTRY[explicit];

  if (process.env.OPENAI_API_KEY) return REGISTRY.openai;
  if (process.env.ANTHROPIC_API_KEY) return REGISTRY.anthropic;
  if (process.env.GOOGLE_API_KEY) return REGISTRY.gemini;

  throw new Error(
    "No floor-plan parser configured. Set FLOORPLAN_PARSER and one of OPENAI_API_KEY / ANTHROPIC_API_KEY / GOOGLE_API_KEY in .env.local",
  );
}

export function getParserById(id: ParserProviderId): FloorPlanParser {
  return REGISTRY[id];
}
