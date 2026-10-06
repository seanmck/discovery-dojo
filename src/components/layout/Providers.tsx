"use client";

import { SessionProvider } from "next-auth/react";
import { AnalyticsIdentity } from "@/components/analytics/AnalyticsIdentity";
import { TooltipProvider } from "@/components/ui/tooltip";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <AnalyticsIdentity />
      <TooltipProvider>{children}</TooltipProvider>
    </SessionProvider>
  );
}
