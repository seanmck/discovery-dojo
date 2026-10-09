import { prisma } from "@/lib/db";
import { generatePersonaPortrait } from "@/lib/openai/portrait";
import { isElevenLabsTTSEnabled } from "@/lib/elevenlabs/client";
import { selectElevenLabsVoice } from "@/lib/elevenlabs/voices";
import type { Mode, Persona } from "@/types/session";

/**
 * Voice sessions on ElevenLabs need a library voice matched to the persona.
 * Best effort: if the lookup fails, the session page retries on load.
 */
export async function withMatchedVoice(
  persona: Persona,
  mode: Mode,
): Promise<Persona> {
  if (mode === "TEXT" || !isElevenLabsTTSEnabled()) return persona;
  const elevenLabsVoiceId = await selectElevenLabsVoice(persona);
  return elevenLabsVoiceId ? { ...persona, elevenLabsVoiceId } : persona;
}

/** Generates the persona's portrait and saves it to the session when done. */
export function savePortraitInBackground(
  sessionId: string,
  persona: Persona,
): void {
  generatePersonaPortrait(persona)
    .then(async (portrait) => {
      if (portrait) {
        await prisma.interviewSession.update({
          where: { id: sessionId },
          data: {
            personaImage: portrait.imageBytes as Uint8Array<ArrayBuffer>,
            personaImageType: portrait.mimeType,
          },
        });
      }
    })
    .catch((err) => console.error("Background portrait generation failed:", err));
}
