"use client";

import { useRef, useEffect } from "react";
import { User } from "lucide-react";

interface AvatarViewProps {
  isSpeaking: boolean;
  imageUrl: string | null;
  name: string;
  /** When set, renders a live video stream instead of a static image. */
  mediaStream?: MediaStream | null;
}

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

export function AvatarView({ isSpeaking, imageUrl, name, mediaStream }: AvatarViewProps) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (videoRef.current && mediaStream) {
      videoRef.current.srcObject = mediaStream;
    }
  }, [mediaStream]);

  const hasVideo = !!mediaStream;

  return (
    <div className="flex flex-col items-center gap-3">
      <div
        className={`relative flex items-center justify-center overflow-hidden ${
          hasVideo ? "h-48 w-48 rounded-xl" : "h-24 w-24 rounded-full"
        } bg-muted ${isSpeaking ? "ring-4 ring-primary/50 ring-offset-2" : ""}`}
      >
        {hasVideo ? (
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted={false}
            className="h-full w-full object-cover"
          />
        ) : imageUrl ? (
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
        {isSpeaking && !hasVideo && (
          <span className="absolute inset-0 animate-ping rounded-full bg-primary/20" />
        )}
      </div>
      <span className="text-xs text-muted-foreground">
        {isSpeaking ? "Speaking..." : name || "Customer"}
      </span>
    </div>
  );
}
