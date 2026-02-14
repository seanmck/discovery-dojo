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
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Avatar,
  AvatarFallback,
  AvatarGroup,
} from "@/components/ui/avatar";
import {
  ArrowLeft,
  Copy,
  Crown,
  Medal,
  TrendingUp,
  TrendingDown,
  Minus,
  Users,
  Trophy,
  Target,
} from "lucide-react";

// ── Mock data ────────────────────────────────────────────────────────────────

const TEAM = {
  name: "Product Discovery Squad",
  joinCode: "SQUAD-7X2K",
  memberCount: 6,
};

const DIMENSIONS = [
  { key: "storyBasedQuestions", label: "Story-Based Questions" },
  { key: "resistingSolutioning", label: "Resisting Solutioning" },
  { key: "followingEmotionalCues", label: "Following Emotional Cues" },
  { key: "uncoveringLatentNeeds", label: "Uncovering Latent Needs" },
  { key: "questionNeutrality", label: "Question Neutrality" },
  { key: "listeningAndBuilding", label: "Listening & Building" },
] as const;

type DimensionKey = (typeof DIMENSIONS)[number]["key"];

interface Member {
  name: string;
  initials: string;
  overall: number;
  sessions: number;
  trend: "up" | "down" | "flat";
  isYou?: boolean;
  scores: Record<DimensionKey, number>;
}

const MEMBERS: Member[] = [
  {
    name: "Priya Sharma",
    initials: "PS",
    overall: 4.2,
    sessions: 14,
    trend: "up",
    scores: {
      storyBasedQuestions: 4.5,
      resistingSolutioning: 4.0,
      followingEmotionalCues: 4.8,
      uncoveringLatentNeeds: 3.9,
      questionNeutrality: 4.1,
      listeningAndBuilding: 3.9,
    },
  },
  {
    name: "You",
    initials: "ME",
    overall: 3.8,
    sessions: 9,
    trend: "up",
    isYou: true,
    scores: {
      storyBasedQuestions: 4.2,
      resistingSolutioning: 3.1,
      followingEmotionalCues: 4.0,
      uncoveringLatentNeeds: 3.6,
      questionNeutrality: 4.3,
      listeningAndBuilding: 3.6,
    },
  },
  {
    name: "Marco Chen",
    initials: "MC",
    overall: 3.6,
    sessions: 11,
    trend: "down",
    scores: {
      storyBasedQuestions: 3.4,
      resistingSolutioning: 4.2,
      followingEmotionalCues: 3.0,
      uncoveringLatentNeeds: 3.8,
      questionNeutrality: 3.6,
      listeningAndBuilding: 3.6,
    },
  },
  {
    name: "Aisha Johnson",
    initials: "AJ",
    overall: 3.4,
    sessions: 7,
    trend: "up",
    scores: {
      storyBasedQuestions: 3.2,
      resistingSolutioning: 3.8,
      followingEmotionalCues: 3.6,
      uncoveringLatentNeeds: 3.0,
      questionNeutrality: 3.4,
      listeningAndBuilding: 3.4,
    },
  },
  {
    name: "Tom Keller",
    initials: "TK",
    overall: 3.1,
    sessions: 5,
    trend: "flat",
    scores: {
      storyBasedQuestions: 2.8,
      resistingSolutioning: 3.4,
      followingEmotionalCues: 3.0,
      uncoveringLatentNeeds: 3.2,
      questionNeutrality: 3.2,
      listeningAndBuilding: 3.0,
    },
  },
  {
    name: "Lily Okafor",
    initials: "LO",
    overall: 2.7,
    sessions: 3,
    trend: "up",
    scores: {
      storyBasedQuestions: 2.4,
      resistingSolutioning: 2.8,
      followingEmotionalCues: 3.0,
      uncoveringLatentNeeds: 2.6,
      questionNeutrality: 2.8,
      listeningAndBuilding: 2.6,
    },
  },
];

const TEAM_AVG: Record<DimensionKey, number> = {
  storyBasedQuestions: 3.4,
  resistingSolutioning: 3.6,
  followingEmotionalCues: 3.6,
  uncoveringLatentNeeds: 3.4,
  questionNeutrality: 3.6,
  listeningAndBuilding: 3.4,
};

// ── Helpers ──────────────────────────────────────────────────────────────────

const scoreColor = (score: number) => {
  const r = Math.round(score);
  if (r >= 5) return "text-emerald-600";
  if (r >= 4) return "text-green-500";
  if (r >= 3) return "text-yellow-500";
  if (r >= 2) return "text-orange-500";
  return "text-red-500";
};

const rankIcon = (rank: number) => {
  if (rank === 1) return <Crown className="h-4 w-4 text-amber-500" />;
  if (rank === 2) return <Medal className="h-4 w-4 text-gray-400" />;
  if (rank === 3) return <Medal className="h-4 w-4 text-amber-700" />;
  return (
    <span className="flex h-4 w-4 items-center justify-center text-xs text-muted-foreground">
      {rank}
    </span>
  );
};

const trendIcon = (trend: "up" | "down" | "flat") => {
  if (trend === "up")
    return <TrendingUp className="h-3.5 w-3.5 text-emerald-500" />;
  if (trend === "down")
    return <TrendingDown className="h-3.5 w-3.5 text-red-400" />;
  return <Minus className="h-3.5 w-3.5 text-muted-foreground" />;
};

// ── Page ─────────────────────────────────────────────────────────────────────

export default function TeamMockupPage() {
  const you = MEMBERS.find((m) => m.isYou)!;
  const yourRank = MEMBERS.indexOf(you) + 1;

  return (
    <div className="container mx-auto max-w-4xl px-4 py-8">
      {/* Nav */}
      <div className="mb-6">
        <Link href="/dashboard">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Dashboard
          </Button>
        </Link>
      </div>

      {/* ── Team Header ────────────────────────────────────────────── */}
      <Card className="mb-8">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                <Users className="h-5 w-5 text-primary" />
              </div>
              <div>
                <CardTitle className="text-xl">{TEAM.name}</CardTitle>
                <CardDescription>
                  {TEAM.memberCount} members
                </CardDescription>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="font-mono text-xs">
                {TEAM.joinCode}
              </Badge>
              <Button variant="ghost" size="icon-sm">
                <Copy className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-6">
            <AvatarGroup>
              {MEMBERS.map((m) => (
                <Avatar key={m.initials} size="sm">
                  <AvatarFallback
                    className={
                      m.isYou
                        ? "bg-primary text-primary-foreground text-xs font-semibold"
                        : "text-xs"
                    }
                  >
                    {m.initials}
                  </AvatarFallback>
                </Avatar>
              ))}
            </AvatarGroup>
            <Separator orientation="vertical" className="h-6" />
            <div className="flex gap-6 text-sm">
              <div>
                <span className="text-muted-foreground">Team Avg</span>
                <span className={`ml-2 font-bold ${scoreColor(3.5)}`}>3.5</span>
              </div>
              <div>
                <span className="text-muted-foreground">Total Sessions</span>
                <span className="ml-2 font-bold">
                  {MEMBERS.reduce((sum, m) => sum + m.sessions, 0)}
                </span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ── Your Position Summary ──────────────────────────────────── */}
      <div className="mb-8 grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="text-center pb-2">
            <CardTitle className="text-xs font-medium uppercase text-muted-foreground">
              Your Rank
            </CardTitle>
            <div className="flex items-center justify-center gap-2">
              <Trophy className="h-5 w-5 text-amber-500" />
              <span className="text-4xl font-bold">
                #{yourRank}
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              of {MEMBERS.length} members
            </p>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="text-center pb-2">
            <CardTitle className="text-xs font-medium uppercase text-muted-foreground">
              Your Score
            </CardTitle>
            <div className={`text-4xl font-bold ${scoreColor(you.overall)}`}>
              {you.overall.toFixed(1)}
            </div>
            <div className="flex items-center justify-center gap-1 text-xs text-muted-foreground">
              {trendIcon(you.trend)}
              <span>trending up</span>
            </div>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="text-center pb-2">
            <CardTitle className="text-xs font-medium uppercase text-muted-foreground">
              Top Skill
            </CardTitle>
            <div className="flex items-center justify-center gap-2">
              <Target className="h-5 w-5 text-emerald-500" />
              <span className="text-lg font-bold">4.3</span>
            </div>
            <p className="text-xs text-muted-foreground">
              Question Neutrality
            </p>
          </CardHeader>
        </Card>
      </div>

      {/* ── Tabbed Content ─────────────────────────────────────────── */}
      <Tabs defaultValue="leaderboard">
        <TabsList className="mb-6 w-full sm:w-auto">
          <TabsTrigger value="leaderboard">Leaderboard</TabsTrigger>
          <TabsTrigger value="dimensions">Dimensions</TabsTrigger>
          <TabsTrigger value="insights">Insights</TabsTrigger>
        </TabsList>

        {/* ── Leaderboard Tab ──────────────────────────────────────── */}
        <TabsContent value="leaderboard">
          <div className="space-y-3">
            {MEMBERS.map((member, i) => {
              const rank = i + 1;
              return (
                <Card
                  key={member.initials}
                  className={
                    member.isYou
                      ? "border-primary/30 bg-primary/[0.03]"
                      : ""
                  }
                >
                  <CardContent className="py-0">
                    <div className="flex items-center gap-4">
                      {/* Rank */}
                      <div className="flex w-6 justify-center">
                        {rankIcon(rank)}
                      </div>

                      {/* Avatar + Name */}
                      <Avatar>
                        <AvatarFallback
                          className={
                            member.isYou
                              ? "bg-primary text-primary-foreground text-xs font-semibold"
                              : "text-xs font-semibold"
                          }
                        >
                          {member.initials}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium">
                            {member.name}
                          </span>
                          {member.isYou && (
                            <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                              you
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {member.sessions} sessions
                        </p>
                      </div>

                      {/* Trend */}
                      <div className="flex items-center gap-1">
                        {trendIcon(member.trend)}
                      </div>

                      {/* Score */}
                      <div className="text-right">
                        <span
                          className={`text-lg font-bold ${scoreColor(member.overall)}`}
                        >
                          {member.overall.toFixed(1)}
                        </span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </TabsContent>

        {/* ── Dimensions Tab ───────────────────────────────────────── */}
        <TabsContent value="dimensions">
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              How your scores compare to the team average across all 6 discovery
              dimensions.
            </p>
            <div className="grid gap-4 md:grid-cols-2">
              {DIMENSIONS.map(({ key, label }) => {
                const yourScore = you.scores[key];
                const teamAvg = TEAM_AVG[key];
                const diff = yourScore - teamAvg;
                const diffLabel =
                  diff > 0
                    ? `+${diff.toFixed(1)} above avg`
                    : diff < 0
                      ? `${diff.toFixed(1)} below avg`
                      : "at average";
                const diffColor =
                  diff > 0
                    ? "text-emerald-600"
                    : diff < 0
                      ? "text-orange-500"
                      : "text-muted-foreground";

                return (
                  <Card key={key}>
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-base">{label}</CardTitle>
                        <span className={`text-xs font-medium ${diffColor}`}>
                          {diffLabel}
                        </span>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {/* Your score */}
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-sm">
                          <span className="font-medium">You</span>
                          <span className={`font-bold ${scoreColor(yourScore)}`}>
                            {yourScore.toFixed(1)}
                          </span>
                        </div>
                        <Progress
                          value={(yourScore / 5) * 100}
                          className="h-2"
                        />
                      </div>
                      {/* Team avg */}
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-muted-foreground">
                            Team Avg
                          </span>
                          <span className="text-sm text-muted-foreground">
                            {teamAvg.toFixed(1)}
                          </span>
                        </div>
                        <div className="relative h-2 w-full overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full bg-muted-foreground/30 transition-all"
                            style={{ width: `${(teamAvg / 5) * 100}%` }}
                          />
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        </TabsContent>

        {/* ── Insights Tab ─────────────────────────────────────────── */}
        <TabsContent value="insights">
          <div className="space-y-4">
            {/* Strengths vs Team */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Your Strengths vs Team
                </CardTitle>
                <CardDescription>
                  Dimensions where you outperform the team average
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {DIMENSIONS.filter(
                  ({ key }) => you.scores[key] > TEAM_AVG[key]
                ).map(({ key, label }) => {
                  const diff = you.scores[key] - TEAM_AVG[key];
                  return (
                    <div key={key} className="flex items-center gap-3">
                      <TrendingUp className="h-4 w-4 text-emerald-500 shrink-0" />
                      <div className="flex-1">
                        <span className="text-sm font-medium">{label}</span>
                      </div>
                      <Badge
                        variant="outline"
                        className="text-emerald-600 border-emerald-200"
                      >
                        +{diff.toFixed(1)} above avg
                      </Badge>
                    </div>
                  );
                })}
              </CardContent>
            </Card>

            {/* Growth Areas */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Growth Opportunities</CardTitle>
                <CardDescription>
                  Dimensions where you could improve relative to your team
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {DIMENSIONS.filter(
                  ({ key }) => you.scores[key] < TEAM_AVG[key]
                ).map(({ key, label }) => {
                  const diff = TEAM_AVG[key] - you.scores[key];
                  return (
                    <div key={key} className="flex items-center gap-3">
                      <Target className="h-4 w-4 text-orange-400 shrink-0" />
                      <div className="flex-1">
                        <span className="text-sm font-medium">{label}</span>
                      </div>
                      <Badge
                        variant="outline"
                        className="text-orange-500 border-orange-200"
                      >
                        {diff.toFixed(1)} below avg
                      </Badge>
                    </div>
                  );
                })}
              </CardContent>
            </Card>

            {/* Team Best Practices */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Team Best Practices
                </CardTitle>
                <CardDescription>
                  Top performers in each dimension — learn from your peers
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {DIMENSIONS.map(({ key, label }) => {
                  const best = [...MEMBERS].sort(
                    (a, b) => b.scores[key] - a.scores[key]
                  )[0];
                  return (
                    <div
                      key={key}
                      className="flex items-center justify-between"
                    >
                      <span className="text-sm text-muted-foreground">
                        {label}
                      </span>
                      <div className="flex items-center gap-2">
                        <Avatar size="sm">
                          <AvatarFallback className="text-[10px]">
                            {best.initials}
                          </AvatarFallback>
                        </Avatar>
                        <span className="text-sm font-medium">
                          {best.name}
                        </span>
                        <span
                          className={`text-sm font-bold ${scoreColor(best.scores[key])}`}
                        >
                          {best.scores[key].toFixed(1)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
