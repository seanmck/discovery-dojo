import type { TextToSpeechProvider } from "../types";
import { StubTTSProvider } from "./stub";

export function getTTSProvider(): TextToSpeechProvider {
  // Future: check env var for real provider
  // if (process.env.NEXT_PUBLIC_TTS_PROVIDER === "elevenlabs") { ... }
  return new StubTTSProvider();
}
