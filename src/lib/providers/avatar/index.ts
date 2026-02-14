import type { AvatarProvider } from "../types";
import { StubAvatarProvider } from "./stub";
import { LiveAvatarProvider } from "./liveavatar";

export function getAvatarProvider(): AvatarProvider {
  const provider = process.env.NEXT_PUBLIC_AVATAR_PROVIDER;
  console.log("[AvatarFactory] NEXT_PUBLIC_AVATAR_PROVIDER =", provider);

  if (provider === "liveavatar" || provider === "heygen") {
    return new LiveAvatarProvider();
  }

  return new StubAvatarProvider();
}
