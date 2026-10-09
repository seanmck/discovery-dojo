"use client";

import { useState } from "react";
import type { EscalationBrief } from "@/types/escalation";
import {
  BriefItems,
  RcaFindings,
  SectionLabel,
  Timeline,
  type BriefVariant,
} from "./BriefContent";

const TAB = {
  page: {
    list: "bg-muted",
    on: "bg-background text-foreground shadow-sm",
    off: "text-muted-foreground hover:text-foreground",
    muted: "text-muted-foreground",
  },
  call: {
    list: "bg-(--vc-panel-soft)",
    on: "bg-(--vc-panel-input) text-(--vc-panel-fg) shadow-sm",
    off: "text-(--vc-panel-muted) hover:text-(--vc-panel-fg)",
    muted: "text-(--vc-panel-muted)",
  },
} as const;

/** The brief and RCA, read-only, for reference during the call. */
export function BriefPanel({
  brief,
  variant = "page",
}: {
  brief: EscalationBrief;
  variant?: BriefVariant;
}) {
  const [tab, setTab] = useState<"brief" | "rca">("brief");
  const tone = TAB[variant];

  return (
    <div className="flex flex-col gap-4">
      <div
        role="tablist"
        aria-label="Brief sections"
        className={`flex self-start rounded-lg p-[3px] ${tone.list}`}
      >
        {(["brief", "rca"] as const).map((value) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={tab === value}
            onClick={() => setTab(value)}
            className={`cursor-pointer rounded-md px-3 py-1 text-[13px] font-medium transition-colors ${
              tab === value ? tone.on : tone.off
            }`}
          >
            {value === "brief" ? "Brief" : "RCA"}
          </button>
        ))}
      </div>

      {tab === "brief" ? (
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-1.5">
            <SectionLabel className="text-emerald-700 dark:text-emerald-400">
              You can
            </SectionLabel>
            <BriefItems items={brief.canOffer} variant={variant} />
          </div>
          <div className="flex flex-col gap-1.5">
            <SectionLabel className="text-red-700 dark:text-red-400">Don&apos;t</SectionLabel>
            <BriefItems items={brief.dont} variant={variant} />
          </div>
          <div className="flex flex-col gap-1.5">
            <SectionLabel className={tone.muted}>Timeline</SectionLabel>
            <Timeline brief={brief} variant={variant} />
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <p className={`text-xs ${tone.muted}`}>
            Explain what&apos;s shareable. Say plainly what&apos;s unconfirmed.
            Neither share nor deny what&apos;s internal.
          </p>
          <RcaFindings rca={brief.rca} variant={variant} />
        </div>
      )}
    </div>
  );
}
