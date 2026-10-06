import { getOpenAIClient } from "./client";
import type { Persona } from "@/types/session";

interface PortraitResult {
  imageBytes: Uint8Array;
  mimeType: string;
}

export async function generatePersonaPortrait(
  persona: Persona
): Promise<PortraitResult | null> {
  const openai = getOpenAIClient();
  if (!openai) {
    return null;
  }

  try {
    const prompt = buildPortraitPrompt(persona);

    const response = await openai.images.generate({
      model: "gpt-image-1-mini",
      prompt,
      size: "1024x1024",
      quality: "low",
      output_format: "png",
    });

    const b64 = response.data?.[0]?.b64_json;
    if (!b64) {
      console.warn("Portrait generation returned no image data");
      return null;
    }

    const imageBytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    return {
      imageBytes,
      mimeType: "image/png",
    };
  } catch (error) {
    console.error("Portrait generation failed:", error);
    return null;
  }
}

function buildPortraitPrompt(persona: Persona): string {
  const traits = persona.personality.slice(0, 3).join(", ");

  return [
    `Professional headshot portrait photo of a person whose name is ${persona.name}.`,
    `They are ${persona.age} years old, working as a ${persona.occupation} in the ${persona.industry} industry.`,
    persona.upbringing ? `Background: ${persona.upbringing}` : "",
    `Their personality is ${traits}.`,
    `Their communication style is ${persona.communicationStyle}.`,
    "Natural lighting, neutral background, looking at the camera with a natural expression.",
    "Photorealistic, high quality, professional photography style.",
    "Do not render any text, names, labels, captions, or watermarks anywhere in the image.",
  ]
    .filter(Boolean)
    .join(" ");
}
