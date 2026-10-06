"use client";

import { useEffect, useRef } from "react";

interface EndCallOverlayProps {
  state: "confirm" | "ending";
  onCancel: () => void;
  onConfirm: () => void;
}

export function EndCallOverlay({
  state,
  onCancel,
  onConfirm,
}: EndCallOverlayProps) {
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (state === "confirm") cancelRef.current?.focus();
  }, [state]);

  return (
    <div className="absolute inset-0 z-10 flex items-center justify-center bg-[rgba(6,12,14,.55)] p-4 backdrop-blur-xs animate-fade-in">
      <div
        role={state === "confirm" ? "alertdialog" : "status"}
        aria-modal={state === "confirm" || undefined}
        aria-labelledby="end-call-title"
        className="box-border flex w-full max-w-[400px] flex-col gap-3 rounded-2xl bg-(--vc-panel) p-6 text-(--vc-panel-fg) shadow-[0_20px_60px_rgba(0,0,0,.3)] animate-scale-in"
      >
        {state === "confirm" ? (
          <>
            <div id="end-call-title" className="text-[19px] font-semibold">
              End the interview?
            </div>
            <div className="text-sm leading-normal text-(--vc-panel-muted)">
              You&apos;ll get a scorecard across 6 dimensions. This session
              can&apos;t be resumed.
            </div>
            <div className="mt-2 flex justify-end gap-2">
              <button
                ref={cancelRef}
                type="button"
                onClick={onCancel}
                className="h-10 cursor-pointer rounded-lg border border-(--vc-panel-border) bg-transparent px-4 text-sm font-medium hover:bg-(--vc-panel-soft) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--vc-panel-accent)"
              >
                Keep going
              </button>
              <button
                type="button"
                onClick={onConfirm}
                className="h-10 cursor-pointer rounded-lg bg-(--vc-danger) px-4 text-sm font-semibold text-white hover:brightness-108 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--vc-danger)"
              >
                End &amp; get scorecard
              </button>
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center gap-3 py-3 text-center">
            <div className="box-border size-11 animate-spin rounded-full border-4 border-(--vc-panel-soft) border-t-(--vc-panel-accent)" />
            <div id="end-call-title" className="text-[17px] font-semibold">
              Analyzing your interview...
            </div>
            <div className="text-sm text-(--vc-panel-muted)">
              Scoring across 6 dimensions — this may take a moment
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
