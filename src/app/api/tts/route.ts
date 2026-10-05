import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { getOpenAIClient } from "@/lib/openai/client";

const TTS_VOICES = ["alloy", "ash", "ballad", "coral", "echo", "fable", "nova", "onyx", "sage", "shimmer", "verse", "marin", "cedar"] as const;

const requestSchema = z.object({
  text: z.string().min(1).max(4096),
  voice: z.enum(TTS_VOICES).optional().default("coral"),
  // Per-persona delivery direction, layered over the global base (TTS_INSTRUCTIONS).
  instructions: z.string().max(2000).optional(),
});

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const openai = getOpenAIClient();
  if (!openai) {
    return NextResponse.json(
      { error: "OpenAI API key not configured" },
      { status: 503 }
    );
  }

  const body = await req.json();
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  // Model + delivery style are runtime-configurable (k8s ConfigMap) so the tone
  // can be retuned without a rebuild. gpt-4o-mini-tts honors `instructions`;
  // tts-1 / tts-1-hd ignore it (so we only send it when present).
  const model = process.env.TTS_MODEL || "gpt-4o-mini-tts";
  // Global base framing/pacing (ConfigMap) + this persona's disposition/emotion.
  const baseInstructions = process.env.TTS_INSTRUCTIONS?.trim();
  const personaInstructions = parsed.data.instructions?.trim();
  const instructions =
    [baseInstructions, personaInstructions].filter(Boolean).join("\n\n") ||
    undefined;

  try {
    const response = await openai.audio.speech.create({
      model,
      voice: parsed.data.voice,
      input: parsed.data.text,
      response_format: "mp3",
      ...(instructions ? { instructions } : {}),
    });

    // Pipe the OpenAI response body through a TransformStream so
    // NextResponse gets a standard web ReadableStream. This avoids
    // buffering the entire MP3 into memory before sending.
    const source = response.body as ReadableStream<Uint8Array> | null;
    if (!source) {
      return NextResponse.json(
        { error: "No response body from OpenAI" },
        { status: 502 }
      );
    }

    const { readable, writable } = new TransformStream<Uint8Array>();
    source.pipeTo(writable).catch(() => {});

    return new NextResponse(readable, {
      headers: {
        "Content-Type": "audio/mpeg",
      },
    });
  } catch (err) {
    console.error("[TTS] OpenAI speech generation failed:", err);
    return NextResponse.json(
      { error: "Speech generation failed" },
      { status: 502 }
    );
  }
}
