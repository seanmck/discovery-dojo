import type { SpeechToTextProvider } from "../types";
import { StubSTTProvider } from "./stub";

export function getSTTProvider(): SpeechToTextProvider {
  // Future: check env var for real provider
  // if (process.env.NEXT_PUBLIC_STT_PROVIDER === "deepgram") { ... }
  return new StubSTTProvider();
}
