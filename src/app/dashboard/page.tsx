import { redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { SessionList } from "@/components/dashboard/SessionList";
import { ScoreTrend } from "@/components/dashboard/ScoreTrend";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import type { Scenario } from "@/types/session";
import type { EscalationBrief } from "@/types/escalation";

export default async function DashboardPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  const sessions = await prisma.interviewSession.findMany({
    where: { userId: session.user.id },
    include: {
      scorecard: {
        select: { overallScore: true },
      },
      _count: {
        select: { messages: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const sessionData = sessions.map((s) => ({
    id: s.id,
    scenario: s.scenario as Scenario,
    // Escalations are listed by their incident rather than the seed.
    title:
      s.scenario === "ESCALATION"
        ? ((s.brief as unknown as EscalationBrief | null)?.title ?? s.contextSeed)
        : s.contextSeed,
    contextSeed: s.contextSeed,
    difficulty: s.difficulty,
    mode: s.mode,
    status: s.status,
    overallScore: s.scorecard?.overallScore ?? null,
    messageCount: s._count.messages,
    startedAt: s.startedAt?.toISOString() ?? null,
    endedAt: s.endedAt?.toISOString() ?? null,
    createdAt: s.createdAt.toISOString(),
  }));

  // Build score trend data from completed sessions (oldest first)
  const scoreTrendData = sessions
    .filter((s) => s.scorecard)
    .reverse()
    .map((s) => ({
      date: s.createdAt.toLocaleDateString(),
      score: s.scorecard!.overallScore,
      scenario: s.scenario as Scenario,
    }));

  return (
    <div className="container mx-auto max-w-4xl px-4 py-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-3xl font-bold">Dashboard</h1>
        <Link href="/session/new">
          <Button>
            <Plus className="mr-2 h-4 w-4" />
            New Session
          </Button>
        </Link>
      </div>

      <div className="space-y-6">
        <ScoreTrend data={scoreTrendData} />
        <div>
          <h2 className="mb-3 text-lg font-semibold">Session History</h2>
          <SessionList sessions={sessionData} />
        </div>
      </div>
    </div>
  );
}
