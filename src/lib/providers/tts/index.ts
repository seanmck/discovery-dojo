import type { TextToSpeechProvider } from "../types";
import { StubTTSProvider } from "./stub";
import { OpenAITTSProvider } from "./openai";

let singleton: TextToSpeechProvider | null = null;

export function getTTSProvider(): TextToSpeechProvider {
  if (singleton) return singleton;

  if (process.env.NEXT_PUBLIC_TTS_PROVIDER === "openai") {
    singleton = new OpenAITTSProvider(
      process.env.NEXT_PUBLIC_TTS_VOICE || "coral"
    );
  } else {
    singleton = new StubTTSProvider();
  }

  return singleton;
}
