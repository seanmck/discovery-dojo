import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { getOpenAIClient } from "@/lib/openai/client";
import { isElevenLabsTTSEnabled } from "@/lib/elevenlabs/client";
import { synthesizeSpeech } from "@/lib/elevenlabs/tts";

const TTS_VOICES = ["alloy", "ash", "ballad", "coral", "echo", "fable", "nova", "onyx", "sage", "shimmer", "verse", "marin", "cedar"] as const;
const ELEVENLABS_VOICE_ID = /^[A-Za-z0-9]{8,64}$/;

const requestSchema = z.object({
  text: z.string().min(1).max(4096),
  // An OpenAI voice name or an ElevenLabs voice ID, depending on TTS_PROVIDER.
  voice: z.string().max(64).optional(),
  // Per-persona delivery direction, layered over the global base (TTS_INSTRUCTIONS).
  // OpenAI only — ElevenLabs takes delivery from the voice and the text itself.
  instructions: z.string().max(2000).optional(),
  // Text already spoken earlier in this reply, so ElevenLabs continues its delivery.
  previousText: z.string().max(2000).optional(),
});

type TTSRequest = z.infer<typeof requestSchema>;

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  return isElevenLabsTTSEnabled()
    ? synthesizeWithElevenLabs(parsed.data)
    : synthesizeWithOpenAI(parsed.data);
}

async function synthesizeWithElevenLabs(data: TTSRequest) {
  const voiceId = data.voice || process.env.ELEVENLABS_DEFAULT_VOICE_ID;
  if (!voiceId || !ELEVENLABS_VOICE_ID.test(voiceId)) {
    return NextResponse.json(
      { error: "Invalid or missing ElevenLabs voice" },
      { status: 400 }
    );
  }

  try {
    const response = await synthesizeSpeech({
      text: data.text,
      voiceId,
      previousText: data.previousText,
    });
    if (!response) {
      return NextResponse.json(
        { error: "ElevenLabs API key not configured" },
        { status: 503 }
      );
    }
    if (!response.ok) {
      console.error(
        `[TTS] ElevenLabs speech generation failed (${response.status}):`,
        await response.text().catch(() => "")
      );
      return NextResponse.json(
        { error: "Speech generation failed" },
        { status: 502 }
      );
    }
    return streamAudio(response.body);
  } catch (err) {
    console.error("[TTS] ElevenLabs speech generation failed:", err);
    return NextResponse.json(
      { error: "Speech generation failed" },
      { status: 502 }
    );
  }
}

async function synthesizeWithOpenAI(data: TTSRequest) {
  const voice = data.voice ?? "coral";
  if (!(TTS_VOICES as readonly string[]).includes(voice)) {
    return NextResponse.json({ error: "Invalid voice" }, { status: 400 });
  }

  const openai = getOpenAIClient();
  if (!openai) {
    return NextResponse.json(
      { error: "OpenAI API key not configured" },
      { status: 503 }
    );
  }

  // Model + delivery style are runtime-configurable (k8s ConfigMap) so the tone
  // can be retuned without a rebuild. gpt-4o-mini-tts honors `instructions`;
  // tts-1 / tts-1-hd ignore it (so we only send it when present).
  const model = process.env.TTS_MODEL || "gpt-4o-mini-tts";
  // Global base framing/pacing (ConfigMap) + this persona's disposition/emotion.
  const baseInstructions = process.env.TTS_INSTRUCTIONS?.trim();
  const personaInstructions = data.instructions?.trim();
  const instructions =
    [baseInstructions, personaInstructions].filter(Boolean).join("\n\n") ||
    undefined;

  try {
    const response = await openai.audio.speech.create({
      model,
      voice: voice as (typeof TTS_VOICES)[number],
      input: data.text,
      response_format: "mp3",
      ...(instructions ? { instructions } : {}),
    });
    return streamAudio(response.body as ReadableStream<Uint8Array> | null);
  } catch (err) {
    console.error("[TTS] OpenAI speech generation failed:", err);
    return NextResponse.json(
      { error: "Speech generation failed" },
      { status: 502 }
    );
  }
}

// Pipe the upstream body through a TransformStream so NextResponse gets a
// standard web ReadableStream. This avoids buffering the entire MP3 into
// memory before sending.
function streamAudio(source: ReadableStream<Uint8Array> | null) {
  if (!source) {
    return NextResponse.json(
      { error: "No audio returned by the TTS provider" },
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
}
