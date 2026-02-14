"use client";

import { User } from "lucide-react";

interface AvatarViewProps {
  isSpeaking: boolean;
  imageUrl: string | null;
  name: string;
}

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

export function AvatarView({ isSpeaking, imageUrl, name }: AvatarViewProps) {
  return (
    <div className="flex flex-col items-center gap-3">
      <div
        className={`relative flex h-24 w-24 items-center justify-center rounded-full bg-muted overflow-hidden ${
          isSpeaking ? "ring-4 ring-primary/50 ring-offset-2" : ""
        }`}
      >
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={name}
            className="h-full w-full object-cover"
          />
        ) : name ? (
          <span className="text-2xl font-semibold text-muted-foreground">
            {getInitials(name)}
          </span>
        ) : (
          <User className="h-12 w-12 text-muted-foreground" />
        )}
        {isSpeaking && (
          <span className="absolute inset-0 animate-ping rounded-full bg-primary/20" />
        )}
      </div>
      <span className="text-xs text-muted-foreground">
        {isSpeaking ? "Speaking..." : name || "Customer"}
      </span>
    </div>
  );
}
