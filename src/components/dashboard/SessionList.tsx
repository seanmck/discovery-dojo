"use client";

import Link from "next/link";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { MessageSquare, Calendar, ArrowRight } from "lucide-react";
import type { Scenario } from "@/types/session";

interface SessionSummary {
  id: string;
  scenario: Scenario;
  /** What to call the session: the seed, or an escalation's incident title. */
  title: string;
  contextSeed: string;
  difficulty: string;
  mode: string;
  status: string;
  overallScore: number | null;
  messageCount: number;
  startedAt: string | null;
  endedAt: string | null;
  createdAt: string;
}

interface SessionListProps {
  sessions: SessionSummary[];
}

const scoreColor = (score: number) => {
  if (score >= 4) return "text-emerald-600";
  if (score >= 3) return "text-yellow-600";
  return "text-orange-500";
};

const scoreDot = (score: number) => {
  if (score >= 4) return "bg-emerald-500";
  if (score >= 3) return "bg-amber-500";
  return "bg-orange-500";
};

export function SessionList({ sessions }: SessionListProps) {
  if (sessions.length === 0) {
    return (
      <Card className="animate-fade-in">
        <CardContent className="flex flex-col items-center justify-center py-12">
          <MessageSquare className="mb-4 h-12 w-12 text-muted-foreground/40" />
          <p className="text-lg font-medium">No sessions yet</p>
          <p className="text-sm text-muted-foreground">
            Start your first practice interview to see it here.
          </p>
          <Link
            href="/session/new"
            className="mt-4 text-sm font-medium text-primary hover:underline"
          >
            Start a session
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      {sessions.map((session, index) => (
        <Link
          key={session.id}
          href={
            session.status === "COMPLETED"
              ? `/session/${session.id}/debrief`
              : `/session/${session.id}`
          }
        >
          <Card
            className="transition-all hover:bg-muted/50 hover:-translate-y-0.5 hover:shadow-sm animate-fade-in-up"
            style={{ animationDelay: `${index * 75}ms` }}
          >
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Badge
                    variant={
                      session.status === "COMPLETED" ? "default" : "secondary"
                    }
                  >
                    {session.status === "COMPLETED"
                      ? "Completed"
                      : session.status === "SETUP"
                        ? "Briefing"
                        : "Active"}
                  </Badge>
                  {session.scenario === "ESCALATION" && (
                    <Badge
                      variant="outline"
                      className="border-orange-300 bg-orange-50 text-orange-800"
                    >
                      Escalation
                    </Badge>
                  )}
                  {session.scenario === "FEATURE_REQUEST" && (
                    <Badge
                      variant="outline"
                      className="border-sky-300 bg-sky-50 text-sky-800"
                    >
                      Feature request
                    </Badge>
                  )}
                  <Badge variant="outline">{session.difficulty}</Badge>
                  <Badge variant="outline">{session.mode}</Badge>
                </div>
                <div className="flex items-center gap-2">
                  {session.overallScore !== null && (
                    <div className="flex items-center gap-1.5">
                      <div className={`h-2 w-2 rounded-full ${scoreDot(session.overallScore)}`} />
                      <span
                        className={`text-xl font-bold ${scoreColor(session.overallScore)}`}
                      >
                        {session.overallScore.toFixed(1)}
                      </span>
                    </div>
                  )}
                  <ArrowRight className="h-4 w-4 text-muted-foreground" />
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <CardTitle className="mb-1 text-sm line-clamp-1">
                {session.title}
              </CardTitle>
              <CardDescription className="flex items-center gap-4 text-xs">
                <span className="flex items-center gap-1">
                  <Calendar className="h-3 w-3" />
                  {new Date(session.createdAt).toLocaleDateString()}
                </span>
                <span className="flex items-center gap-1">
                  <MessageSquare className="h-3 w-3" />
                  {session.messageCount} messages
                </span>
              </CardDescription>
            </CardContent>
          </Card>
        </Link>
      ))}
    </div>
  );
}
