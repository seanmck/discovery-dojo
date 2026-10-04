import type { TextToSpeechProvider } from "../types";
import { StubTTSProvider } from "./stub";
import { OpenAITTSProvider } from "./openai";

let singleton: TextToSpeechProvider | null = null;

// Provider + voice are resolved at runtime on the server (from the k8s
// ConfigMap) and passed down from the client component, rather than read from
// a build-time NEXT_PUBLIC_ var. This lets staging use OpenAI while production
// stays on the browser stub, all from a single immutable image. The first call
// per page load seeds the singleton; later arg-less calls (e.g. stop()) reuse it.
export function getTTSProvider(
  provider?: string,
  voice?: string,
): TextToSpeechProvider {
  if (singleton) return singleton;

  if (provider === "openai") {
    singleton = new OpenAITTSProvider(voice || "coral");
  } else {
    singleton = new StubTTSProvider();
  }

  return singleton;
}
