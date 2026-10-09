import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { streamConversationResponse } from "@/lib/claude/client";
import { buildConversationSystemPrompt } from "@/lib/claude/conversation-prompt";
import {
  isElevenLabsStreamingEnabled,
  SpeechStream,
} from "@/lib/elevenlabs/speech-stream";
import type { VoiceStreamEvent } from "@/lib/voice-stream";
import type { Persona, Difficulty } from "@/types/session";
import { z } from "zod";

const messageSchema = z.object({
  content: z.string().trim().min(1, "Message cannot be empty"),
});

type StreamEvent =
  | { type: "user"; message: SerializedMessage }
  | { type: "assistant_start"; message: SerializedMessage }
  | { type: "assistant_delta"; id: string; delta: string }
  | { type: "assistant_done"; message: SerializedMessage }
  // Voice for audio interviews, streamed alongside the text (see SpeechStream).
  | VoiceStreamEvent
  | { type: "error"; error: string };

interface SerializedMessage {
  id: string;
  role: "USER" | "ASSISTANT";
  content: string;
  timestamp: string;
}

function serializeMessage(message: {
  id: string;
  role: string;
  content: string;
  timestamp: Date;
}): SerializedMessage {
  return {
    id: message.id,
    role: message.role as "USER" | "ASSISTANT",
    content: message.content,
    timestamp: message.timestamp.toISOString(),
  };
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const parsed = messageSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid input", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const interviewSession = await prisma.interviewSession.findUnique({
    where: { id, userId: session.user.id },
    include: { messages: { orderBy: { timestamp: "asc" } } },
  });

  if (!interviewSession) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  if (interviewSession.status !== "ACTIVE") {
    return NextResponse.json(
      { error: "Session is not active" },
      { status: 400 },
    );
  }

  const userMessage = await prisma.message.create({
    data: {
      sessionId: id,
      role: "USER",
      content: parsed.data.content,
    },
  });

  const assistantMessage = await prisma.message.create({
    data: {
      sessionId: id,
      role: "ASSISTANT",
      content: "",
    },
  });

  const persona = interviewSession.persona as unknown as Persona;
  const difficulty = interviewSession.difficulty as Difficulty;
  const conversationHistory = [
    ...interviewSession.messages.map((message) => ({
      role:
        message.role === "USER"
          ? ("user" as const)
          : ("assistant" as const),
      content: message.content,
    })),
    { role: "user" as const, content: parsed.data.content },
  ];

  const encoder = new TextEncoder();
  const encodeEvent = (event: StreamEvent) =>
    encoder.encode(`${JSON.stringify(event)}\n`);

  const responseStream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let responseText = "";
      let streamClosed = false;

      const close = () => {
        if (streamClosed) return;
        streamClosed = true;
        controller.close();
      };

      const enqueue = (event: StreamEvent) => {
        if (!streamClosed) controller.enqueue(encodeEvent(event));
      };

      enqueue({ type: "user", message: serializeMessage(userMessage) });
      enqueue({
        type: "assistant_start",
        message: serializeMessage(assistantMessage),
      });

      const id = assistantMessage.id;
      // Video interviews are voiced by the avatar, and text ones aren't voiced.
      const speech =
        interviewSession.mode === "AUDIO" &&
        persona.elevenLabsVoiceId &&
        isElevenLabsStreamingEnabled()
          ? new SpeechStream(persona.elevenLabsVoiceId, (chunk) =>
              enqueue({ type: "assistant_audio", id, ...chunk }),
            )
          : null;
      const closeSpeech = () => speech?.close();
      request.signal.addEventListener("abort", closeSpeech);
      if (speech) enqueue({ type: "assistant_audio_start", id });

      try {
        const claudeStream = streamConversationResponse(
          buildConversationSystemPrompt(persona, difficulty),
          conversationHistory,
          request.signal,
        );

        claudeStream.on("text", (delta) => {
          responseText += delta;
          speech?.sendText(delta);
          enqueue({
            type: "assistant_delta",
            id,
            delta,
          });
        });

        await claudeStream.done();

        const savedMessage = await prisma.message.update({
          where: { id },
          data: { content: responseText.trim() },
        });

        enqueue({
          type: "assistant_done",
          message: serializeMessage(savedMessage),
        });

        if (speech) {
          // Audio trails the text slightly; keep the response open until the
          // last of it arrives. A voice failure falls back to client-side TTS.
          try {
            await speech.finish();
            enqueue({ type: "assistant_audio_done", id });
          } catch (speechError) {
            if (!request.signal.aborted) {
              console.error("Speech stream failed:", speechError);
              enqueue({ type: "assistant_audio_error", id });
            }
          }
        }
      } catch (error) {
        if (responseText.trim()) {
          await prisma.message.update({
            where: { id: assistantMessage.id },
            data: { content: responseText.trim() },
          });
        } else {
          await prisma.message.delete({
            where: { id: assistantMessage.id },
          });
        }

        if (!request.signal.aborted) {
          console.error("Message stream error:", error);
          enqueue({ type: "error", error: "Failed to process message" });
        }
      } finally {
        request.signal.removeEventListener("abort", closeSpeech);
        closeSpeech();
        close();
      }
    },
  });

  return new Response(responseStream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
