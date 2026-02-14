import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { SetupForm } from "@/components/session/SetupForm";

export default async function NewSessionPage() {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <SetupForm />
    </div>
  );
}
