import Link from "next/link";
import { Button } from "@/components/ui/button";
import { AppLogo } from "@/components/layout/AppLogo";
import { ArrowRight, MessageSquare, BarChart3, Mic } from "lucide-react";

export default function HomePage() {
  return (
    <div className="flex flex-col">
      {/* Hero */}
      <section className="relative flex flex-col items-center justify-center px-4 py-28 text-center overflow-hidden">
        {/* Background glow */}
        <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[500px] w-[700px] rounded-full bg-primary/8 blur-3xl" />

        <div
          className="relative mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/15 shadow-lg shadow-primary/10 animate-fade-in"
        >
          <AppLogo size={40} />
        </div>
        <h1
          className="relative mb-4 text-5xl font-bold tracking-tight animate-fade-in-up"
          style={{ animationDelay: "100ms" }}
        >
          Discovery Dojo
        </h1>
        <p
          className="relative mb-10 max-w-2xl text-lg text-muted-foreground animate-fade-in-up"
          style={{ animationDelay: "200ms" }}
        >
          A flight simulator for customer discovery interviews. Practice with
          AI-simulated customers, get scored on Teresa Torres&apos; Continuous
          Discovery framework, and sharpen your interviewing skills.
        </p>
        <div
          className="relative flex gap-4 animate-fade-in-up"
          style={{ animationDelay: "350ms" }}
        >
          <Link href="/register">
            <Button size="lg" className="transition-transform hover:scale-[1.02]">
              Start Practicing
            </Button>
          </Link>
          <Link href="/login">
            <Button variant="outline" size="lg" className="transition-transform hover:scale-[1.02]">
              Sign In
            </Button>
          </Link>
        </div>
        <Link
          href="/how-it-works"
          className="relative mt-6 inline-flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-primary animate-fade-in-up"
          style={{ animationDelay: "400ms" }}
        >
          See how it works
          <ArrowRight className="h-4 w-4" />
        </Link>
      </section>

      {/* Features */}
      <section className="border-t bg-muted/30 px-4 py-20">
        <div className="container mx-auto grid max-w-5xl gap-8 md:grid-cols-3">
          {[
            {
              icon: MessageSquare,
              title: "Realistic Interviews",
              description:
                "AI personas with hidden needs, contradictions, and realistic communication styles. Three difficulty levels from friendly to tough.",
              delay: "450ms",
            },
            {
              icon: BarChart3,
              title: "Detailed Scorecards",
              description:
                "Scored across 7 dimensions grounded in Teresa Torres\u2019 framework, with specific evidence, coaching moments, and persona reveals.",
              delay: "550ms",
            },
            {
              icon: Mic,
              title: "Voice & Text Modes",
              description:
                "Practice via text chat or voice conversation. Track your progress over time with score trends and session history.",
              delay: "650ms",
            },
          ].map((feature) => (
            <div
              key={feature.title}
              className="flex flex-col items-center text-center animate-fade-in-up"
              style={{ animationDelay: feature.delay }}
            >
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-xl bg-primary/15 shadow-sm">
                <feature.icon className="h-7 w-7 text-primary" />
              </div>
              <h3 className="mb-2 text-lg font-semibold">{feature.title}</h3>
              <p className="text-sm text-muted-foreground">
                {feature.description}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
