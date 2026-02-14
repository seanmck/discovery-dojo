import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Target, MessageSquare, BarChart3, Mic } from "lucide-react";

export default function HomePage() {
  return (
    <div className="flex flex-col">
      {/* Hero */}
      <section className="flex flex-col items-center justify-center px-4 py-24 text-center">
        <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10">
          <Target className="h-8 w-8 text-primary" />
        </div>
        <h1 className="mb-4 text-5xl font-bold tracking-tight">
          Discovery Dojo
        </h1>
        <p className="mb-8 max-w-2xl text-lg text-muted-foreground">
          A flight simulator for customer discovery interviews. Practice with
          AI-simulated customers, get scored on Teresa Torres&apos; Continuous
          Discovery framework, and sharpen your interviewing skills.
        </p>
        <div className="flex gap-4">
          <Link href="/register">
            <Button size="lg">Start Practicing</Button>
          </Link>
          <Link href="/login">
            <Button variant="outline" size="lg">
              Sign In
            </Button>
          </Link>
        </div>
      </section>

      {/* Features */}
      <section className="border-t bg-muted/30 px-4 py-20">
        <div className="container mx-auto grid max-w-5xl gap-8 md:grid-cols-3">
          <div className="flex flex-col items-center text-center">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
              <MessageSquare className="h-6 w-6 text-primary" />
            </div>
            <h3 className="mb-2 text-lg font-semibold">
              Realistic Interviews
            </h3>
            <p className="text-sm text-muted-foreground">
              AI personas with hidden needs, contradictions, and realistic
              communication styles. Three difficulty levels from friendly to
              tough.
            </p>
          </div>
          <div className="flex flex-col items-center text-center">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
              <BarChart3 className="h-6 w-6 text-primary" />
            </div>
            <h3 className="mb-2 text-lg font-semibold">Detailed Scorecards</h3>
            <p className="text-sm text-muted-foreground">
              Scored across 6 dimensions from Teresa Torres&apos; framework with
              specific evidence, coaching moments, and persona reveals.
            </p>
          </div>
          <div className="flex flex-col items-center text-center">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
              <Mic className="h-6 w-6 text-primary" />
            </div>
            <h3 className="mb-2 text-lg font-semibold">Voice & Text Modes</h3>
            <p className="text-sm text-muted-foreground">
              Practice via text chat or voice conversation. Track your progress
              over time with score trends and session history.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
