import type { AvatarProvider } from "../types";
import { StubAvatarProvider } from "./stub";
import { HeyGenAvatarProvider } from "./heygen";

export function getAvatarProvider(): AvatarProvider {
  if (process.env.NEXT_PUBLIC_AVATAR_PROVIDER === "heygen") {
    return new HeyGenAvatarProvider();
  }

  return new StubAvatarProvider();
}
