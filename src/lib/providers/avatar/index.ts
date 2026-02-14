import type { AvatarProvider } from "../types";
import { StubAvatarProvider } from "./stub";

export function getAvatarProvider(): AvatarProvider {
  // Future: check env var for real provider
  // if (process.env.NEXT_PUBLIC_AVATAR_PROVIDER === "heygen") { ... }
  return new StubAvatarProvider();
}
