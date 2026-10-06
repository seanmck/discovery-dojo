"use client";

import { useEffect } from "react";
import { useSession } from "next-auth/react";
import { identifyUser } from "@/lib/analytics/umami";

// The tracker loads afterInteractive, so retry briefly until window.umami exists.
export function AnalyticsIdentity() {
  const { data: session } = useSession();
  const userId = session?.user?.id;

  useEffect(() => {
    if (!userId) return;
    let attempts = 0;
    const interval = setInterval(() => {
      attempts += 1;
      if (window.umami || attempts > 20) {
        clearInterval(interval);
        identifyUser(userId);
      }
    }, 500);
    return () => clearInterval(interval);
  }, [userId]);

  return null;
}
