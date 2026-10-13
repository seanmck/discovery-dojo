import type { SpeechToTextProvider } from "../types";
import { StubSTTProvider } from "./stub";
import { DeepgramSTTProvider } from "./deepgram";

let singleton: SpeechToTextProvider | null = null;

export function getSTTProvider(provider?: string): SpeechToTextProvider {
  if (singleton) return singleton;

  const selected = provider || process.env.NEXT_PUBLIC_STT_PROVIDER;
  if (selected === "deepgram") {
    singleton = new DeepgramSTTProvider();
  } else {
    singleton = new StubSTTProvider();
  }

  return singleton;
}

