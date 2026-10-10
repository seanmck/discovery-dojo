"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";

interface ReframeDialogProps {
  open: boolean;
  personaFirstName: string;
  /** Back to the interview without ending it. */
  onCancel: () => void;
  /** Ends the interview; an empty string means the PM skipped the reframe. */
  onSubmit: (reframe: string) => void;
}

/**
 * Feature-request interviews end with the PM stating the need behind the
 * customer's request. The scorer grades it as a depth layer.
 */
export function ReframeDialog({
  open,
  personaFirstName,
  onCancel,
  onSubmit,
}: ReframeDialogProps) {
  const [reframe, setReframe] = useState("");

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onCancel()}>
      <DialogContent>
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (reframe.trim()) onSubmit(reframe.trim());
          }}
        >
          <DialogHeader>
            <DialogTitle>What does {personaFirstName} actually need?</DialogTitle>
            <DialogDescription>
              In a sentence or two, describe the need behind their request. It&apos;s
              scored on whether it captures the real need, not on the solution
              you&apos;d build.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            autoFocus
            value={reframe}
            onChange={(e) => setReframe(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                e.currentTarget.form?.requestSubmit();
              }
            }}
            maxLength={2000}
            rows={4}
            placeholder={`${personaFirstName} needs…`}
            className="resize-none"
          />
          <DialogFooter className="gap-2 sm:justify-between">
            <Button type="button" variant="ghost" onClick={onCancel}>
              Back to interview
            </Button>
            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              <Button type="button" variant="outline" onClick={() => onSubmit("")}>
                Skip
              </Button>
              <Button type="submit" disabled={!reframe.trim()}>
                Submit &amp; get scorecard
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
