import { NextResponse } from "next/server";
import { z } from "zod";
import { getParser, getParserById } from "@/lib/parsers";

export const runtime = "nodejs";
export const maxDuration = 60;

const RequestBody = z.object({
  imageDataUrl: z.string().min(1),
  provider: z.enum(["openai", "anthropic", "gemini"]).optional(),
});

function splitDataUrl(dataUrl: string): {
  mimeType: string;
  base64: string;
} {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) throw new Error("imageDataUrl must be a base64 data URL");
  return { mimeType: match[1], base64: match[2] };
}

export async function POST(req: Request) {
  try {
    const body = RequestBody.parse(await req.json());
    const { mimeType, base64 } = splitDataUrl(body.imageDataUrl);
    const parser = body.provider
      ? getParserById(body.provider)
      : getParser();

    const parsed = await parser.parse({
      imageBase64: base64,
      mimeType,
    });

    return NextResponse.json({
      provider: parser.id,
      parsed,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown error";
    const isConfig =
      msg.includes("not set") ||
      msg.includes("No floor-plan parser configured");
    return NextResponse.json({ error: msg }, { status: isConfig ? 503 : 400 });
  }
}
