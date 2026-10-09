import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { SetupForm } from "@/components/session/SetupForm";

interface Props {
  searchParams: Promise<{ scenario?: string; seed?: string }>;
}

export default async function NewSessionPage({ searchParams }: Props) {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }

  // Mode feature flags are plain (non-NEXT_PUBLIC) runtime env vars so they can
  // be toggled per environment via the k8s ConfigMap without rebuilding the image.
  const audioEnabled = process.env.ENABLE_AUDIO_MODE === "true";
  const videoEnabled = process.env.ENABLE_VIDEO_MODE === "true";

  // Prefilled when editing an escalation's description from its brief.
  const { scenario, seed } = await searchParams;

  return (
    <div className="container mx-auto px-4 py-8">
      <SetupForm
        audioEnabled={audioEnabled}
        videoEnabled={videoEnabled}
        initialScenario={scenario === "ESCALATION" ? "ESCALATION" : "DISCOVERY"}
        initialSeed={seed?.slice(0, 2000) ?? ""}
      />
    </div>
  );
}
