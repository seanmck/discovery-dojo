import type { TextToSpeechProvider } from "../types";
import { StubTTSProvider } from "./stub";
import { ServerTTSProvider } from "./server";

let singleton: TextToSpeechProvider | null = null;

// Provider + voice are resolved at runtime on the server (from the k8s
// ConfigMap) and passed down from the client component, rather than read from
// a build-time NEXT_PUBLIC_ var. This lets staging use a server-backed voice
// (OpenAI or ElevenLabs, both via /api/tts) while production stays on the
// browser stub, all from a single immutable image. The first call
// per page load seeds the singleton; later arg-less calls (e.g. stop()) reuse it.
export function getTTSProvider(
  provider?: string,
  voice?: string,
): TextToSpeechProvider {
  if (singleton) return singleton;

  if (provider === "openai" || provider === "elevenlabs") {
    singleton = new ServerTTSProvider(voice);
  } else {
    singleton = new StubTTSProvider();
  }

  return singleton;
}
