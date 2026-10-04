import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { SetupForm } from "@/components/session/SetupForm";

export default async function NewSessionPage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }

  // Mode feature flags are plain (non-NEXT_PUBLIC) runtime env vars so they can
  // be toggled per environment via the k8s ConfigMap without rebuilding the image.
  const audioEnabled = process.env.ENABLE_AUDIO_MODE === "true";
  const videoEnabled = process.env.ENABLE_VIDEO_MODE === "true";

  return (
    <div className="container mx-auto px-4 py-8">
      <SetupForm audioEnabled={audioEnabled} videoEnabled={videoEnabled} />
    </div>
  );
}
