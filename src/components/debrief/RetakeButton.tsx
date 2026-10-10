"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RotateCcw } from "lucide-react";
import { trackEvent } from "@/lib/analytics/umami";
import { Button } from "@/components/ui/button";

/** Takes the same escalation call again: same incident, brief and customer. */
export function RetakeButton({ sessionId }: { sessionId: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function retake() {
    setPending(true);
    setFailed(false);
    try {
      const res = await fetch(`/api/sessions/${sessionId}/retake`, { method: "POST" });
      if (!res.ok) throw new Error();
      const { id } = await res.json();
      trackEvent("escalation_retaken");
      router.push(`/session/${id}`);
    } catch {
      setFailed(true);
      setPending(false);
    }
  }

  return (
    <Button size="sm" onClick={retake} disabled={pending}>
      <RotateCcw className="mr-2 h-4 w-4" />
      {failed ? "Couldn't start. Try again" : pending ? "Starting…" : "Take this call again"}
    </Button>
  );
}
