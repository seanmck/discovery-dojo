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
      model: "dall-e-3",
      prompt,
      n: 1,
      size: "1024x1024",
      quality: "standard",
    });

    const imageUrl = response.data?.[0]?.url;
    if (!imageUrl) {
      console.warn("DALL-E returned no image URL");
      return null;
    }

    // Download the image before the temporary URL expires
    const imageResponse = await fetch(imageUrl);
    if (!imageResponse.ok) {
      console.warn("Failed to download DALL-E image:", imageResponse.status);
      return null;
    }

    const arrayBuffer = await imageResponse.arrayBuffer();
    return {
      imageBytes: new Uint8Array(arrayBuffer),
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
    "Professional headshot portrait photo of a person.",
    `They are ${persona.age} years old, working as a ${persona.occupation} in the ${persona.industry} industry.`,
    `Their personality is ${traits}.`,
    `Their communication style is ${persona.communicationStyle}.`,
    "Natural lighting, neutral background, looking at the camera with a natural expression.",
    "Photorealistic, high quality, professional photography style.",
  ].join(" ");
}
