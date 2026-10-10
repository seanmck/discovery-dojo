"use client";

import { X } from "lucide-react";
import { BriefPanel } from "@/components/escalation/BriefPanel";
import type { EscalationBrief } from "@/types/escalation";
import { drawerPosition, type CallLayout } from "./call-state";

interface BriefDrawerProps {
  open: boolean;
  layout: CallLayout;
  brief: EscalationBrief;
  onClose: () => void;
}

/** The incident brief and RCA, alongside the call. */
export function BriefDrawer({ open, layout, brief, onClose }: BriefDrawerProps) {
  return (
    <aside
      aria-label="Brief"
      className="absolute z-[4] flex flex-col overflow-hidden bg-(--vc-panel) text-(--vc-panel-fg) shadow-[0_10px_40px_rgba(0,0,0,.25)] transition-[transform,visibility] duration-[320ms] ease-[cubic-bezier(.2,.8,.2,1)]"
      style={{ ...drawerPosition(layout, open), visibility: open ? "visible" : "hidden" }}
    >
      <div className="flex flex-none items-center justify-between border-b border-(--vc-panel-border) py-3.5 pr-4 pl-5">
        <span className="min-w-0 truncate text-[15px] font-semibold">
          {brief.title}
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close brief (B)"
          title="Close (B)"
          className="flex size-8 flex-none cursor-pointer items-center justify-center rounded-lg text-(--vc-panel-muted) hover:bg-(--vc-panel-soft) focus-visible:outline-2 focus-visible:outline-(--vc-panel-accent)"
        >
          <X className="size-[18px]" />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
        <BriefPanel brief={brief} variant="call" />
      </div>
    </aside>
  );
}
